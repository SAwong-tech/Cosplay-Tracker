// Daily Colour Con / 出角 / 整毛 reminders, plus a signed-in test push.
// Deploy with verify_jwt disabled (see supabase/config.toml). The handler
// accepts the project secret key for the cron job, or a user JWT for
// { "action": "test" } and { "action": "vapid-public-key" }.
// Never put the secret key, service_role key, or VAPID private key in the app.

import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.119.2'
import webpush from 'npm:web-push@3.6.7'
import { hkDate } from '../../../src/lib/dates.ts'
import { appearanceFromDb, checklistFromDb, lensFromDb, reminderPrefsFromDb, type DbRow } from '../../../src/lib/mappers.ts'
import { bundlePush, collectReminders, type PushNote } from '../../../src/lib/reminders.ts'
import type { ReminderPrefs } from '../../../src/types.ts'

const HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: HEADERS })
  if (req.method !== 'POST' && req.method !== 'GET') return json({ error: '不支援這個方法。' }, 405)

  const admin = adminClient()
  if (!admin) return json({ error: 'Edge Function 缺少 SUPABASE_URL 或 secret key。' }, 500)

  const body = req.method === 'GET' ? {} : await readJson(req)
  const action = typeof body.action === 'string' ? body.action : req.method === 'GET' ? 'vapid-public-key' : 'run'

  if (action === 'vapid-public-key') {
    const userId = await userIdFrom(req)
    if (!userId && !isSecret(req)) return json({ error: '請先登入。' }, 401)
    return json({ vapidPublicKey: Deno.env.get('VAPID_PUBLIC_KEY')?.trim() ?? '' })
  }

  if (!configureVapid()) return json({ error: '尚未設定 VAPID_PUBLIC_KEY、VAPID_PRIVATE_KEY 和 VAPID_SUBJECT。' }, 503)

  if (action === 'test') {
    const userId = await userIdFrom(req)
    if (!userId) return json({ error: '請先登入再傳送測試通知。' }, 401)
    const delivered = await deliver(admin, userId, [
      {
        title: 'Cosplay Control Studio',
        body: '這是背景推送測試。之後的提醒會在主畫面送達。',
        url: '/Cosplay-Tracker/?open=settings',
        dedupeKeys: [],
      },
    ], false)
    return json({ ok: true, delivered })
  }

  if (action !== 'run') return json({ error: '不認識這個動作。' }, 400)
  if (!isSecret(req)) return json({ error: '每日提醒只接受專案 secret key。' }, 401)

  try {
    const result = await runDaily(admin)
    console.log(`send-reminders users=${result.users} sent=${result.sent} removed=${result.removed}`)
    return json({ ok: true, ...result })
  } catch (error) {
    console.error('send-reminders failed', error instanceof Error ? error.message : 'unknown')
    return json({ error: '每日提醒未能完成。' }, 500)
  }
})

async function runDaily(admin: SupabaseClient): Promise<{ users: number; sent: number; removed: number }> {
  const today = hkDate()
  const [subscriptions, lenses, appearances, checklistItems, settings, logs] = await Promise.all([
    selectAll(admin, 'push_subscriptions'),
    selectAll(admin, 'lenses'),
    selectAll(admin, 'appearances'),
    selectAll(admin, 'checklist_items'),
    selectAll(admin, 'reminder_settings'),
    selectAll(admin, 'notification_log'),
  ])
  const subsByUser = group(subscriptions)
  const lensesByUser = group(lenses)
  const appearancesByUser = group(appearances)
  const tasksByUser = group(checklistItems)
  const prefsByUser = new Map<string, ReminderPrefs>()
  settings.forEach((row) => {
    const userId = text(row, 'user_id')
    if (userId) prefsByUser.set(userId, reminderPrefsFromDb(row))
  })
  const seenByUser = new Map<string, Set<string>>()
  logs.forEach((row) => {
    const userId = text(row, 'user_id')
    const key = text(row, 'dedupe_key')
    if (!userId || !key) return
    const set = seenByUser.get(userId) ?? new Set<string>()
    set.add(key)
    seenByUser.set(userId, set)
  })

  let sent = 0
  let removed = 0
  for (const [userId, rows] of subsByUser) {
    const reminders = collectReminders(
      {
        today,
        lenses: (lensesByUser.get(userId) ?? []).map((row) => lensFromDb(row)).filter((row) => row.id && row.colour),
        appearances: (appearancesByUser.get(userId) ?? []).map((row) => appearanceFromDb(row)).filter((row) => row.id && row.title),
        checklistItems: (tasksByUser.get(userId) ?? []).map((row) => checklistFromDb(row)).filter((row) => row.id && row.label),
        prefs: prefsByUser.get(userId) ?? { lensExpiry: true, appearance: true, wig: true, lensCheck: true },
      },
      'push',
    )
    const seen = seenByUser.get(userId) ?? new Set<string>()
    const pending = reminders.filter((item) => !seen.has(item.dedupeKey)).slice(0, 24)
    const notes = bundlePush(pending)
    const deliveredKeys = await deliver(admin, userId, notes, true, rows)
    sent += deliveredKeys.sent
    removed += deliveredKeys.removed
    if (deliveredKeys.keys.length > 0) {
      const { error } = await admin.from('notification_log').upsert(
        deliveredKeys.keys.map((key) => ({
          user_id: userId,
          dedupe_key: key,
          kind: kindOf(key),
          sent_on: today,
        })),
        { onConflict: 'user_id,dedupe_key' },
      )
      if (error) throw error
    }
  }
  return { users: subsByUser.size, sent, removed }
}

async function deliver(
  admin: SupabaseClient,
  userId: string,
  notes: PushNote[],
  record: boolean,
  knownRows?: DbRow[],
): Promise<{ sent: number; removed: number; keys: string[] }> {
  const rows = knownRows ?? (await selectForUser(admin, userId))
  let sent = 0
  let removed = 0
  const keys: string[] = []
  for (const note of notes) {
    let delivered = false
    for (const row of rows) {
      const endpoint = text(row, 'endpoint')
      const p256dh = text(row, 'p256dh')
      const auth = text(row, 'auth')
      const id = text(row, 'id')
      if (!endpoint || !p256dh || !auth || !isSafeEndpoint(endpoint)) {
        if (id) {
          await admin.from('push_subscriptions').delete().eq('id', id).eq('user_id', userId)
          removed += 1
        }
        continue
      }
      try {
        await webpush.sendNotification(
          { endpoint, keys: { p256dh, auth } },
          JSON.stringify({ title: note.title, body: note.body, url: note.url }),
          { TTL: 60 * 60 * 36, urgency: 'normal' },
        )
        delivered = true
        sent += 1
      } catch (error) {
        const status = statusOf(error)
        if ((status === 404 || status === 410) && id) {
          await admin.from('push_subscriptions').delete().eq('id', id).eq('user_id', userId)
          removed += 1
        } else {
          console.error(`push failed status=${status}`)
        }
      }
    }
    if (delivered && record) keys.push(...note.dedupeKeys)
  }
  return { sent, removed, keys }
}

function kindOf(key: string): string {
  if (key.startsWith('lens-soon') || key.startsWith('lens-expired')) return 'lens_expiry'
  if (key.startsWith('appearance')) return 'appearance'
  if (key.startsWith('wig')) return 'wig'
  return 'lens_check'
}

async function selectForUser(admin: SupabaseClient, userId: string): Promise<DbRow[]> {
  const { data, error } = await admin.from('push_subscriptions').select('*').eq('user_id', userId).limit(20)
  if (error) throw error
  return (data ?? []) as DbRow[]
}

async function selectAll(admin: SupabaseClient, table: string): Promise<DbRow[]> {
  const { data, error } = await admin.from(table).select('*').limit(5000)
  if (error) throw error
  return (data ?? []) as DbRow[]
}

function group(rows: DbRow[]): Map<string, DbRow[]> {
  const map = new Map<string, DbRow[]>()
  rows.forEach((row) => {
    const userId = text(row, 'user_id')
    if (!userId) return
    const list = map.get(userId) ?? []
    list.push(row)
    map.set(userId, list)
  })
  return map
}

function text(row: DbRow, key: string): string {
  const value = row[key]
  return typeof value === 'string' ? value : ''
}

function configureVapid(): boolean {
  const subject = Deno.env.get('VAPID_SUBJECT')?.trim() ?? ''
  const publicKey = Deno.env.get('VAPID_PUBLIC_KEY')?.trim() ?? ''
  const privateKey = Deno.env.get('VAPID_PRIVATE_KEY')?.trim() ?? ''
  if (!subject || !publicKey || !privateKey) return false
  webpush.setVapidDetails(subject, publicKey, privateKey)
  return true
}

function adminClient(): SupabaseClient | null {
  const url = Deno.env.get('SUPABASE_URL')?.trim() ?? ''
  const key = adminKey()
  if (!url || !key) return null
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
}

function adminKey(): string {
  const legacy = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')?.trim() ?? ''
  if (legacy) return legacy
  return secretKeys()[0] ?? ''
}

function secretKeys(): string[] {
  return unique([
    ...namedKeys(Deno.env.get('SUPABASE_SECRET_KEYS')),
    ...namedKeys(Deno.env.get('SUPABASE_SECRET_KEY')),
    ...namedKeys(Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')),
  ]).filter((key) => !publicKeys().includes(key))
}

function publicKeys(): string[] {
  return unique([
    ...namedKeys(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS')),
    ...namedKeys(Deno.env.get('SUPABASE_PUBLISHABLE_KEY')),
    ...namedKeys(Deno.env.get('SUPABASE_ANON_KEY')),
  ])
}

function namedKeys(raw: string | undefined): string[] {
  const trimmed = raw?.trim() ?? ''
  if (!trimmed) return []
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed) as unknown
      if (Array.isArray(parsed)) return parsed.filter((item): item is string => typeof item === 'string')
      if (parsed && typeof parsed === 'object') {
        return Object.values(parsed).filter((item): item is string => typeof item === 'string')
      }
    } catch {
      return [trimmed]
    }
  }
  return [trimmed]
}

function unique(values: string[]): string[] {
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))]
}

function isSecret(req: Request): boolean {
  const secrets = new Set(secretKeys())
  return presented(req).some((key) => secrets.has(key))
}

function presented(req: Request): string[] {
  const apiKey = req.headers.get('apikey')?.trim() ?? ''
  const authorization = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '').trim()
  return [apiKey, authorization].filter(Boolean)
}

async function userIdFrom(req: Request): Promise<string | null> {
  const authorization = req.headers.get('Authorization') ?? ''
  const token = authorization.replace(/^Bearer\s+/i, '').trim()
  if (!token || secretKeys().includes(token)) return null
  const url = Deno.env.get('SUPABASE_URL')?.trim() ?? ''
  const anon = publicKeys()[0]
  if (!url || !anon) return null
  const client = createClient(url, anon, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  })
  const { data, error } = await client.auth.getUser(token)
  if (error || !data.user) return null
  return data.user.id
}

function isSafeEndpoint(endpoint: string): boolean {
  try {
    const url = new URL(endpoint)
    if (url.protocol !== 'https:') return false
    const host = url.hostname.toLowerCase()
    if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) return false
    if (host === '127.0.0.1' || host === '0.0.0.0' || host === '::1') return false
    if (/^(10|127)\.\d+\.\d+\.\d+$/.test(host) || /^192\.168\.\d+\.\d+$/.test(host)) return false
    if (/^172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+$/.test(host)) return false
    return true
  } catch {
    return false
  }
}

function statusOf(error: unknown): number {
  if (typeof error === 'object' && error !== null && 'statusCode' in error && typeof error.statusCode === 'number') {
    return error.statusCode
  }
  return 0
}

async function readJson(req: Request): Promise<Record<string, unknown>> {
  const text = await req.text()
  if (!text || text.length > 4000) return {}
  try {
    const parsed = JSON.parse(text) as unknown
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed as Record<string, unknown>
  } catch {
    return {}
  }
  return {}
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: HEADERS })
}
