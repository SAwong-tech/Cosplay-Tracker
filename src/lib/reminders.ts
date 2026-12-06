import type { Character, ChecklistItem, Lens, ReminderPrefs, TabId } from '../types'
import { countdownLabel, dayOfMonth, diffDays, expiryState, formatDisplayDate, formatDisplayMonth, hkDate, lensExpiry } from './dates'
import { characterLabel, isWigTask, planDate } from './domain'

export const APP_BASE = '/Cosplay-Tracker/'

export type ReminderKind = 'lens_expiry' | 'appearance' | 'wig' | 'lens_check'
export type ReminderTone = 'gold' | 'red' | 'mint' | 'veil'

export interface StudioReminder {
  dedupeKey: string
  kind: ReminderKind
  tone: ReminderTone
  title: string
  body: string
  url: string
  tab: TabId
  lensId?: string
  focus?: 'wig' | 'appearance'
}

export interface PushNote {
  title: string
  body: string
  url: string
  dedupeKeys: string[]
}

export interface ReminderSnapshot {
  today: string
  lenses: Lens[]
  characters: Pick<Character, 'id' | 'name' | 'version' | 'planYear' | 'expectedMonth' | 'planDay'>[]
  checklistItems: ChecklistItem[]
  prefs: ReminderPrefs
}

const CHECK_DAYS = 14

export function lensCheckAnchor(lens: Pick<Lens, 'lastCheckedOn' | 'createdAt'>, today: string): string {
  if (lens.lastCheckedOn) return lens.lastCheckedOn
  if (!lens.createdAt) return today
  const created = hkDate(new Date(lens.createdAt))
  return created || today
}

export function lensCheckDue(lens: Lens, today: string): boolean {
  if (lens.condition === 'dried' || lens.condition === 'retired') return false
  return diffDays(lensCheckAnchor(lens, today), today) >= CHECK_DAYS
}

export function nextLensCheck(lens: Lens, today: string): string {
  const anchor = lensCheckAnchor(lens, today)
  return addSafe(anchor, CHECK_DAYS)
}

function addSafe(isoDate: string, days: number): string {
  const start = Date.parse(`${isoDate}T00:00:00Z`)
  if (Number.isNaN(start)) return ''
  return new Date(start + days * 86_400_000).toISOString().slice(0, 10)
}

function link(query: string): string {
  return `${APP_BASE}?${query}`
}

function skipsExpiry(lens: Lens): boolean {
  return lens.condition === 'dried' || lens.condition === 'retired'
}

export function collectReminders(snapshot: ReminderSnapshot, mode: 'app' | 'push'): StudioReminder[] {
  const { prefs } = snapshot
  const reminders: StudioReminder[] = []
  if (prefs.lensExpiry) reminders.push(...lensExpiryReminders(snapshot, mode))
  if (prefs.appearance) reminders.push(...appearanceReminders(snapshot, mode))
  if (prefs.wig) reminders.push(...wigReminders(snapshot, mode))
  if (prefs.lensCheck) reminders.push(...lensCheckReminders(snapshot, mode))
  return reminders.sort((left, right) => rank(left) - rank(right) || left.title.localeCompare(right.title, 'zh-Hant'))
}

function rank(reminder: StudioReminder): number {
  if (reminder.tone === 'red') return 0
  if (reminder.kind === 'lens_check') return 1
  if (reminder.kind === 'appearance') return 2
  if (reminder.tone === 'gold') return 3
  return 4
}

function lensExpiryReminders(snapshot: ReminderSnapshot, mode: 'app' | 'push'): StudioReminder[] {
  const reminders: StudioReminder[] = []
  for (const lens of snapshot.lenses) {
    if (skipsExpiry(lens)) continue
    const expiry = lensExpiry(lens)
    const state = expiryState(expiry, snapshot.today)
    if (state !== 'soon' && state !== 'expired') continue
    const phase = state === 'expired' ? 'expired' : 'soon'
    const when = expiry ? formatDisplayDate(expiry) : ''
    reminders.push({
      dedupeKey: `lens-${phase}:${lens.id}:${expiry ?? 'none'}`,
      kind: 'lens_expiry',
      tone: state === 'expired' ? 'red' : 'gold',
      title: state === 'expired' ? 'Colour Con 已過期' : 'Colour Con 即將到期',
      body:
        state === 'expired'
          ? `${lens.colour} 已於 ${when} 過期，請不要再佩戴。`
          : `${lens.colour} 將於 ${when} 到期（${countdownLabel(expiry, snapshot.today)}）。`,
      url: link(`open=gear&lens=${encodeURIComponent(lens.id)}`),
      tab: 'gear',
      lensId: lens.id,
    })
  }
  void mode
  return reminders
}

function appearanceReminders(snapshot: ReminderSnapshot, mode: 'app' | 'push'): StudioReminder[] {
  const reminders: StudioReminder[] = []
  for (const character of snapshot.characters) {
    const eventDate = planDate(character)
    if (!eventDate) continue
    const days = diffDays(snapshot.today, eventDate)
    const name = characterLabel(character)
    const when = formatDisplayDate(eventDate)
    if (mode === 'app' && days >= 0 && days <= 7) {
      const title = days === 0 ? '今日出角' : days === 1 ? '明日出角' : `出角還有 ${days} 日`
      reminders.push({
        dedupeKey: `appearance-app:${character.id}:${eventDate}`,
        kind: 'appearance',
        tone: days <= 1 ? 'gold' : 'veil',
        title,
        body: `${name} · ${when}`,
        url: link('open=dashboard&focus=appearance'),
        tab: 'dashboard',
        focus: 'appearance',
      })
    }
    if (mode === 'push' && days >= 2 && days <= 7) {
      reminders.push({
        dedupeKey: `appearance-week:${character.id}:${eventDate}`,
        kind: 'appearance',
        tone: 'veil',
        title: days === 7 ? '出角還有 7 日' : '即將出角',
        body: `${name} 還有 ${days} 日（${when}）`,
        url: link('open=dashboard&focus=appearance'),
        tab: 'dashboard',
        focus: 'appearance',
      })
    }
    if (mode === 'push' && days === 1) {
      reminders.push({
        dedupeKey: `appearance-day:${character.id}:${eventDate}`,
        kind: 'appearance',
        tone: 'gold',
        title: '明日出角',
        body: `${name} · ${when}`,
        url: link('open=dashboard&focus=appearance'),
        tab: 'dashboard',
        focus: 'appearance',
      })
    }
  }
  return reminders
}

function wigReminders(snapshot: ReminderSnapshot, mode: 'app' | 'push'): StudioReminder[] {
  const month = snapshot.today.slice(0, 7)
  const pending = snapshot.checklistItems.filter(
    (item) => isWigTask(item) && !item.done && item.scheduleMonth === month,
  )
  if (pending.length === 0) return []
  const names = pending.slice(0, 3).map((item) => item.label)
  const suffix = pending.length > 3 ? '…' : ''
  const body = `${formatDisplayMonth(month)} 還有 ${pending.length} 項整毛未完成：${names.join('、')}${suffix}。`
  const day = dayOfMonth(snapshot.today)
  const base = {
    kind: 'wig' as const,
    tone: 'mint' as const,
    body,
    url: link('open=gear&focus=wig'),
    tab: 'gear' as const,
    focus: 'wig' as const,
  }
  if (mode === 'app') {
    return [{ ...base, dedupeKey: `wig-open:${month}`, title: '本月整毛未完成' }]
  }
  const reminders: StudioReminder[] = []
  if (day >= 1 && day <= 3) {
    reminders.push({ ...base, dedupeKey: `wig-start:${month}`, title: '本月整毛未完成' })
  }
  if (day >= 15 && day <= 17) {
    reminders.push({ ...base, dedupeKey: `wig-mid:${month}`, title: '月中整毛提醒' })
  }
  return reminders
}

function lensCheckReminders(snapshot: ReminderSnapshot, mode: 'app' | 'push'): StudioReminder[] {
  void mode
  const reminders: StudioReminder[] = []
  for (const lens of snapshot.lenses) {
    if (!lensCheckDue(lens, snapshot.today)) continue
    const anchor = lensCheckAnchor(lens, snapshot.today)
    reminders.push({
      dedupeKey: `lens-check:${lens.id}:${anchor}`,
      kind: 'lens_check',
      tone: 'gold',
      title: '檢查 Colour Con',
      body: `${lens.colour} 已超過兩星期未檢查。請打開盒子，確認護理液是否足夠、鏡片有沒有乾涸。`,
      url: link(`open=gear&lens=${encodeURIComponent(lens.id)}`),
      tab: 'gear',
      lensId: lens.id,
    })
  }
  return reminders
}

export function bundlePush(reminders: StudioReminder[]): PushNote[] {
  const checks = reminders.filter((item) => item.kind === 'lens_check')
  const rest = reminders.filter((item) => item.kind !== 'lens_check')
  const notes: PushNote[] = rest.map((item) => ({
    title: item.title,
    body: item.body,
    url: item.url,
    dedupeKeys: [item.dedupeKey],
  }))
  if (checks.length === 0) return notes
  if (checks.length <= 3) {
    checks.forEach((item) => {
      notes.push({ title: item.title, body: item.body, url: item.url, dedupeKeys: [item.dedupeKey] })
    })
    return notes
  }
  notes.push({
    title: '檢查 Colour Con',
    body: `有 ${checks.length} 對美瞳已超過兩星期未檢查。請確認護理液是否足夠，鏡片有沒有乾涸。`,
    url: link('open=gear'),
    dedupeKeys: checks.map((item) => item.dedupeKey),
  })
  return notes
}
