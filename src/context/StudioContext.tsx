import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { createClient } from '@supabase/supabase-js'
import type {
  AppData,
  Appearance,
  AppearanceDraft,
  AssetDraft,
  Character,
  CharacterDraft,
  CharacterPhoto,
  CharacterPhotoDraft,
  ChecklistDraft,
  ChecklistItem,
  ConnectionSettings,
  Goal,
  IgAsset,
  IgPost,
  Lens,
  LensDraft,
  LensPhoto,
  LensPhotoDraft,
  PostDraft,
  ReminderPrefs,
} from '../types'
import { mergeData, parseBackup, readReminderPrefs, serializeBackup } from '../lib/backup'
import { CHARACTER_BUCKET, LENS_BUCKET, STORAGE_BUCKET } from '../lib/constants'
import { diffDays, hkDate, normalizeDriveUrl, normalizePlanDay, normalizeScheduleMonth, SCHEDULE_MONTH_ERROR } from '../lib/dates'
import {
  countRecords,
  deleteInData,
  emptyData,
  isPlanYear,
  planMonth,
  upsertInData,
  type DataKey,
} from '../lib/domain'
import { describeError, isMissingRelation } from '../lib/errors'
import { createId, nowIso } from '../lib/id'
import { blobToDataUrl, compressImage } from '../lib/image'
import { loadLocal, loadReminderPrefs, loadVapidPublicKey, resolveInitialSettings, saveLocal, saveReminderPrefs as persistReminderPrefs, saveSettings, saveVapidPublicKey } from '../lib/local'
import { DB_TABLE, reminderPrefsFromDb, reminderPrefsToDb, type DbRow } from '../lib/mappers'
import { isIos, isStandalone, looksLikeVapidPublicKey, urlBase64ToUint8Array } from '../lib/push'
import {
  alignGoalIds,
  applyRemoteChange,
  clearRemote,
  fetchAll,
  pushAll,
  rowFromDb,
  rowToDb,
  subscribeChanges,
  type RemoteChange,
} from '../lib/remote'

interface StudioContextValue {
  ready: boolean
  mode: 'local' | 'remote'
  email: string | null
  data: AppData
  syncError: string | null
  realtimeNotice: string | null
  localBackupCount: number
  clearSyncError: () => void
  saveConnection: (settings: ConnectionSettings) => void
  settings: ConnectionSettings
  signIn: (email: string, password: string) => Promise<void>
  signUp: (email: string, password: string) => Promise<string>
  signOut: () => Promise<void>
  uploadLocalToCloud: () => Promise<void>
  saveCharacter: (draft: CharacterDraft, existingId?: string) => Promise<void>
  deleteCharacter: (id: string) => Promise<void>
  saveChecklistItem: (draft: ChecklistDraft, existing?: ChecklistItem) => Promise<void>
  deleteChecklistItem: (id: string) => Promise<void>
  savePost: (draft: PostDraft, existing?: IgPost) => Promise<void>
  deletePost: (id: string) => Promise<void>
  saveAsset: (draft: AssetDraft) => Promise<void>
  deleteAsset: (id: string) => Promise<void>
  saveLens: (draft: LensDraft, existing?: Lens) => Promise<void>
  deleteLens: (id: string) => Promise<void>
  saveLensPhoto: (draft: LensPhotoDraft) => Promise<void>
  deleteLensPhoto: (id: string) => Promise<void>
  saveCharacterPhoto: (draft: CharacterPhotoDraft) => Promise<void>
  deleteCharacterPhoto: (id: string) => Promise<void>
  saveAppearance: (draft: AppearanceDraft, existing?: Appearance) => Promise<void>
  deleteAppearance: (id: string) => Promise<void>
  saveGoal: (year: number, igTarget: number) => Promise<void>
  importData: (raw: string, how: 'merge' | 'replace') => Promise<void>
  exportJson: () => string
  resolveAssetUrl: (asset: IgAsset) => Promise<string>
  resolveStoredUrl: (source: { url: string; storagePath: string }, bucket: string) => Promise<string>
  reminderPrefs: ReminderPrefs
  saveReminderPrefs: (prefs: ReminderPrefs) => Promise<void>
  vapidPublicKey: string
  saveVapidKey: (value: string) => void
  refreshVapidKey: () => Promise<string>
  enableBackgroundPush: () => Promise<string>
  disableBackgroundPush: () => Promise<string>
  sendTestNotification: () => Promise<string>
}

const StudioContext = createContext<StudioContextValue | null>(null)

export function StudioProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<ConnectionSettings>(() => resolveInitialSettings())
  const [data, setData] = useState<AppData>(emptyData)
  const [ready, setReady] = useState(false)
  const [session, setSession] = useState<Session | null>(null)
  const [syncError, setSyncError] = useState<string | null>(null)
  const [realtimeNotice, setRealtimeNotice] = useState<string | null>(null)
  const [localBackupCount, setLocalBackupCount] = useState(0)
  const [reminderPrefs, setReminderPrefs] = useState<ReminderPrefs>(() => loadReminderPrefs())
  const [vapidPublicKey, setVapidPublicKey] = useState(() => loadVapidPublicKey() || import.meta.env.VITE_VAPID_PUBLIC_KEY?.trim() || '')
  const dataRef = useRef(data)
  const prefsRef = useRef(reminderPrefs)
  prefsRef.current = reminderPrefs
  const sessionRef = useRef<Session | null>(null)
  const clientRef = useRef<SupabaseClient | null>(null)
  const modeRef = useRef<'local' | 'remote'>('local')
  const suppressRef = useRef(false)
  const queueRef = useRef(Promise.resolve())

  const mode: 'local' | 'remote' = settings.url.trim() && settings.anonKey.trim() ? 'remote' : 'local'
  modeRef.current = mode
  sessionRef.current = session

  function remember(next: AppData) {
    dataRef.current = next
    setData(next)
    if (modeRef.current === 'local') saveLocal(next)
  }

  function enqueue<T>(task: () => Promise<T>): Promise<T> {
    const run = queueRef.current.then(task, task)
    queueRef.current = run.then(
      () => undefined,
      () => undefined,
    )
    return run
  }

  useEffect(() => {
    let cancelled = false
    let unsubscribeAuth = () => {}
    let unsubscribeChannel = () => {}
    setReady(false)
    setSyncError(null)
    setRealtimeNotice(null)
    setLocalBackupCount(countRecords(readLocalQuietly()))

    if (mode === 'local') {
      clientRef.current = null
      setSession(null)
      const loaded = loadLocal()
      dataRef.current = loaded
      setData(loaded)
      setReady(true)
      return () => {
        cancelled = true
      }
    }

    const client = createClient(settings.url.trim(), settings.anonKey.trim(), {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: 'pkce',
      },
    })
    clientRef.current = client

    const { data: authData } = client.auth.onAuthStateChange((event, nextSession) => {
      if (cancelled) return
      setSession(nextSession)
      sessionRef.current = nextSession
      if (!nextSession) {
        unsubscribeChannel()
        unsubscribeChannel = () => {}
        dataRef.current = emptyData()
        setData(emptyData())
        setReady(true)
        return
      }
      if (event === 'TOKEN_REFRESHED') return
      window.setTimeout(() => {
        if (cancelled) return
        void loadRemote()
      }, 0)
    })
    unsubscribeAuth = () => {
      authData.subscription.unsubscribe()
    }

    async function loadRemote() {
      try {
        const loaded = await fetchAll(client)
        if (cancelled) return
        dataRef.current = loaded
        setData(loaded)
        await loadReminderRow(client, sessionRef.current?.user.id ?? '')
        unsubscribeChannel()
        const userId = sessionRef.current?.user.id
        if (userId) {
          unsubscribeChannel = subscribeChanges(
            client,
            userId,
            (table, change) => {
              if (suppressRef.current || cancelled) return
              if (table === 'reminder_settings' && change.eventType !== 'DELETE') {
                const next = reminderPrefsFromDb(change.new)
                prefsRef.current = next
                setReminderPrefs(next)
                persistReminderPrefs(next)
                return
              }
              setData((current) => {
                const next = applyRemoteChange(current, table, change as RemoteChange)
                dataRef.current = next
                return next
              })
            },
            (notice) => {
              if (!cancelled) setRealtimeNotice(notice)
            },
          )
        }
        setSyncError(null)
      } catch (error) {
        if (!cancelled) setSyncError(describeError(error))
      } finally {
        if (!cancelled) setReady(true)
      }
    }

    return () => {
      cancelled = true
      unsubscribeAuth()
      unsubscribeChannel()
    }
  }, [mode, settings.url, settings.anonKey])

  async function commit(key: DataKey, operation: 'upsert' | 'delete', row: { id: string }) {
    await enqueue(async () => {
      const previous = dataRef.current
      const next = operation === 'delete' ? deleteInData(previous, key, row.id) : upsertInData(previous, key, row)
      try {
        remember(next)
      } catch (error) {
        dataRef.current = previous
        setData(previous)
        const message = describeError(error)
        setSyncError(message)
        throw new Error(message)
      }
      if (modeRef.current === 'local') return
      const client = clientRef.current
      const userId = sessionRef.current?.user.id
      if (!client || !userId) {
        remember(previous)
        const message = '請先在設定登入，資料才會寫入雲端。'
        setSyncError(message)
        throw new Error(message)
      }
      try {
        if (operation === 'delete') {
          await removeStoredFiles(client, previous, key, row.id)
          const { error } = await client.from(DB_TABLE[key]).delete().eq('id', row.id)
          if (error) throw error
          return
        }
        const { data: saved, error } = await client
          .from(DB_TABLE[key])
          .upsert(rowToDb(key, row, userId))
          .select()
          .single()
        if (error) throw error
        const mapped = rowFromDb(key, saved as DbRow)
        const merged = upsertInData(dataRef.current, key, mapped)
        dataRef.current = merged
        setData(merged)
      } catch (error) {
        remember(previous)
        const message = describeError(error)
        setSyncError(message)
        throw new Error(message)
      }
    })
  }

  async function saveCharacter(draft: CharacterDraft, existingId?: string) {
    const name = draft.name.trim()
    if (!name) throw new Error('請填寫角色名稱。')
    const planYear = draft.planYear.trim()
    if (planYear && !isPlanYear(planYear)) throw new Error('年份要係 2000 至 2100，或者揀待定。')
    const month = planMonth(draft.expectedMonth)
    const expectedMonth = planYear && month ? `${planYear}-${month}` : planYear ? '' : draft.expectedMonth
    const planDay = normalizePlanDay(draft.planDay, planYear, expectedMonth)
    const driveUrl = normalizeDriveUrl(draft.driveUrl)
    const existing = existingId ? dataRef.current.characters.find((item) => item.id === existingId) : undefined
    const now = nowIso()
    const row: Character = {
      id: existing?.id ?? createId(),
      name,
      series: draft.series.trim(),
      version: draft.version.trim(),
      gender: draft.gender,
      status: draft.status,
      expectedMonth,
      planYear,
      planDay,
      driveUrl,
      venue: draft.venue.trim(),
      isCollab: draft.isCollab,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    }
    await commit('characters', 'upsert', row)
  }

  async function saveChecklistItem(draft: ChecklistDraft, existing?: ChecklistItem) {
    const label = draft.label.trim()
    if (!label) throw new Error('請填寫項目名稱。')
    if (draft.listType === 'shopping' && !draft.characterId) throw new Error('購物項目需要連着一個角色。')
    if (draft.listType === 'publish' && !draft.characterId) throw new Error('出片項目需要連着一個角色。')
    if (draft.listType === 'shopping' && !['costume', 'wig', 'shoes', 'socks', 'props'].includes(draft.category)) {
      throw new Error('購物分類需要是服裝、假髮、鞋、襪或道具。')
    }
    if (draft.listType === 'handmade' && !['craft', 'wig'].includes(draft.category)) {
      throw new Error('手作分類需要是手作或整毛。')
    }
    let scheduleMonth = ''
    if (draft.listType === 'handmade') {
      try {
        scheduleMonth = normalizeScheduleMonth(draft.scheduleMonth) ?? ''
      } catch (error) {
        const message = error instanceof Error && error.message ? error.message : SCHEDULE_MONTH_ERROR
        setSyncError(message)
        throw new Error(message)
      }
    }
    const now = nowIso()
    const siblings = dataRef.current.checklistItems.filter(
      (item) => item.characterId === draft.characterId && item.listType === draft.listType,
    )
    const sortOrder = existing?.sortOrder ?? siblings.reduce((max, item) => Math.max(max, item.sortOrder), 0) + 1
    const row: ChecklistItem = {
      id: existing?.id ?? createId(),
      characterId: draft.characterId,
      listType: draft.listType,
      category: draft.listType === 'publish' ? 'look' : draft.category,
      label,
      done: draft.done,
      scheduleMonth,
      priority: draft.listType === 'publish' ? 2 : draft.priority <= 1 ? 1 : draft.priority >= 3 ? 3 : 2,
      sortOrder,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    }
    await commit('checklistItems', 'upsert', row)
    setSyncError((current) => (current === SCHEDULE_MONTH_ERROR ? null : current))
  }

  async function savePost(draft: PostDraft, existing?: IgPost) {
    const title = draft.title.trim()
    if (!title) throw new Error('請填寫 post 標題。')
    const now = nowIso()
    let publishedOn = draft.publishedOn
    if (draft.status === 'published' && !publishedOn) publishedOn = hkDate()
    const row: IgPost = {
      id: existing?.id ?? createId(),
      characterId: draft.characterId?.trim() || null,
      title,
      status: draft.status,
      contentTypes: draft.contentTypes,
      caption: existing?.caption ?? draft.caption,
      publishedOn,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    }
    await commit('igPosts', 'upsert', row)
  }

  async function saveAsset(draft: AssetDraft) {
    let url = draft.url.trim()
    let storagePath = ''
    const id = createId()
    const now = nowIso()
    if (url && !isSafeUrl(url)) throw new Error('圖片網址需要是 http 或 https 連結。')
    if (draft.file) {
      const blob = await compressImage(draft.file)
      if (modeRef.current === 'local') {
        url = await blobToDataUrl(blob)
      } else {
        const client = clientRef.current
        const userId = sessionRef.current?.user.id
        if (!client || !userId) throw new Error('請先在設定登入，再上傳圖片。')
        storagePath = `${userId}/${id}.jpg`
        const { error } = await client.storage.from(STORAGE_BUCKET).upload(storagePath, blob, {
          contentType: 'image/jpeg',
          upsert: false,
        })
        if (error) throw new Error(describeError(error))
        url = ''
      }
    }
    if (!url && !storagePath) throw new Error('請貼上圖片網址或選擇圖片。')
    const row: IgAsset = {
      id,
      characterId: draft.characterId,
      igPostId: draft.igPostId,
      label: draft.label.trim(),
      url,
      storagePath,
      createdAt: now,
      updatedAt: now,
    }
    try {
      await commit('igAssets', 'upsert', row)
    } catch (error) {
      if (storagePath && clientRef.current) {
        await clientRef.current.storage.from(STORAGE_BUCKET).remove([storagePath])
      }
      throw error
    }
  }

  async function saveLens(draft: LensDraft, existing?: Lens) {
    const colour = draft.colour.trim()
    if (!colour) throw new Error('請填寫美瞳顏色。')
    if (!Number.isFinite(draft.cycleDays) || draft.cycleDays < 1 || draft.cycleDays > 3650) {
      throw new Error('佩戴週期請介乎 1 至 3650 日。')
    }
    const now = nowIso()
    const checked = draft.lastCheckedOn.trim()
    if (checked && diffDays(hkDate(), checked) > 1) throw new Error('檢查日期不能晚於今天。')
    const row: Lens = {
      id: existing?.id ?? createId(),
      colour,
      cycleDays: Math.round(draft.cycleDays),
      openedOn: draft.openedOn,
      notes: draft.notes.trim(),
      condition: draft.condition,
      lastCheckedOn: checked,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    }
    await commit('lenses', 'upsert', row)
  }

  async function saveLensPhoto(draft: LensPhotoDraft) {
    const lens = dataRef.current.lenses.find((item) => item.id === draft.lensId)
    if (!lens) throw new Error('找不到這對美瞳。')
    let url = draft.url.trim()
    let storagePath = ''
    const id = createId()
    const now = nowIso()
    if (url && !isSafeUrl(url)) throw new Error('圖片網址需要是 http 或 https 連結。')
    if (draft.file) {
      const blob = await compressImage(draft.file)
      if (modeRef.current === 'local') {
        url = await blobToDataUrl(blob)
      } else {
        const client = clientRef.current
        const userId = sessionRef.current?.user.id
        if (!client || !userId) throw new Error('請先在設定登入，再上傳圖片。')
        storagePath = `${userId}/${id}.jpg`
        const { error } = await client.storage.from(LENS_BUCKET).upload(storagePath, blob, {
          contentType: 'image/jpeg',
          upsert: false,
        })
        if (error) throw new Error(describeError(error))
        url = ''
      }
    }
    if (!url && !storagePath) throw new Error('請貼上圖片網址或選擇圖片。')
    const row: LensPhoto = {
      id,
      lensId: lens.id,
      label: draft.label.trim(),
      url,
      storagePath,
      createdAt: now,
      updatedAt: now,
    }
    try {
      await commit('lensPhotos', 'upsert', row)
    } catch (error) {
      if (storagePath && clientRef.current) {
        await clientRef.current.storage.from(LENS_BUCKET).remove([storagePath])
      }
      throw error
    }
  }

  async function saveCharacterPhoto(draft: CharacterPhotoDraft) {
    const character = dataRef.current.characters.find((item) => item.id === draft.characterId)
    if (!character) throw new Error('找不到這個角色。')
    let url = draft.url.trim()
    let storagePath = ''
    const id = createId()
    const now = nowIso()
    if (url && !isSafeUrl(url)) throw new Error('圖片網址需要是 http 或 https 連結。')
    if (draft.file) {
      const blob = await compressImage(draft.file)
      if (modeRef.current === 'local') {
        url = await blobToDataUrl(blob)
      } else {
        const client = clientRef.current
        const userId = sessionRef.current?.user.id
        if (!client || !userId) throw new Error('請先在設定登入，再上傳圖片。')
        storagePath = `${userId}/${id}.jpg`
        const { error } = await client.storage.from(CHARACTER_BUCKET).upload(storagePath, blob, {
          contentType: 'image/jpeg',
          upsert: false,
        })
        if (error) throw new Error(describeError(error))
        url = ''
      }
    }
    if (!url && !storagePath) throw new Error('請選擇圖片。')
    const row: CharacterPhoto = {
      id,
      characterId: character.id,
      label: draft.label.trim(),
      url,
      storagePath,
      createdAt: now,
      updatedAt: now,
    }
    try {
      await commit('characterPhotos', 'upsert', row)
    } catch (error) {
      if (storagePath && clientRef.current) {
        await clientRef.current.storage.from(CHARACTER_BUCKET).remove([storagePath])
      }
      throw error
    }
  }

  async function saveAppearance(draft: AppearanceDraft, existing?: Appearance) {
    const title = draft.title.trim()
    if (!title) throw new Error('請填寫出角名稱。')
    if (!draft.eventDate) throw new Error('請選擇出角日期。')
    const now = nowIso()
    const row: Appearance = {
      id: existing?.id ?? createId(),
      characterId: draft.characterId,
      title,
      eventDate: draft.eventDate,
      venue: draft.venue.trim(),
      notes: draft.notes.trim(),
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    }
    await commit('appearances', 'upsert', row)
  }

  async function saveGoal(year: number, igTarget: number) {
    if (!Number.isInteger(year) || year < 2000 || year > 2100) throw new Error('年份請介乎 2000 至 2100。')
    if (!Number.isInteger(igTarget) || igTarget < 1 || igTarget > 999) throw new Error('目標篇數請介乎 1 至 999。')
    const existing = dataRef.current.goals.find((goal) => goal.year === year)
    const now = nowIso()
    let id = existing?.id ?? createId()
    if (modeRef.current === 'remote' && clientRef.current && sessionRef.current) {
      const aligned = await alignGoalIds(clientRef.current, sessionRef.current.user.id, [
        {
          id,
          year,
          igTarget,
          createdAt: existing?.createdAt ?? now,
          updatedAt: now,
        },
      ])
      id = aligned[0]?.id ?? id
    }
    const row: Goal = {
      id,
      year,
      igTarget,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    }
    await commit('goals', 'upsert', row)
  }

  async function importRecords(incoming: AppData, how: 'merge' | 'replace') {
    await enqueue(async () => {
      if (modeRef.current === 'local') {
        remember(how === 'replace' ? incoming : mergeData(dataRef.current, incoming))
        return
      }
      const client = clientRef.current
      const userId = sessionRef.current?.user.id
      if (!client || !userId) throw new Error('請先在設定登入，再匯入雲端。')
      suppressRef.current = true
      try {
        if (how === 'replace') await clearRemote(client, userId)
        const base = how === 'replace' ? emptyData() : await fetchAll(client)
        const next = how === 'replace' ? incoming : mergeData(base, incoming)
        await pushAll(client, userId, next)
        const fresh = await fetchAll(client)
        dataRef.current = fresh
        setData(fresh)
        setSyncError(null)
      } catch (error) {
        const message = describeError(error)
        setSyncError(message)
        throw new Error(message)
      } finally {
        suppressRef.current = false
      }
    })
  }

  async function loadReminderRow(client: SupabaseClient, userId: string) {
    if (!userId) return
    const { data: row, error } = await client.from('reminder_settings').select('*').maybeSingle()
    if (error) {
      if (isMissingRelation(error)) return
      throw error
    }
    if (row) {
      const next = reminderPrefsFromDb(row as DbRow)
      prefsRef.current = next
      setReminderPrefs(next)
      persistReminderPrefs(next)
      return
    }
    const { error: upsertError } = await client.from('reminder_settings').upsert(reminderPrefsToDb(prefsRef.current, userId))
    if (upsertError && !isMissingRelation(upsertError)) throw upsertError
  }

  async function saveReminderPrefs(next: ReminderPrefs) {
    prefsRef.current = next
    setReminderPrefs(next)
    persistReminderPrefs(next)
    if (modeRef.current !== 'remote') return
    const client = clientRef.current
    const userId = sessionRef.current?.user.id
    if (!client || !userId) return
    const { error } = await client.from('reminder_settings').upsert(reminderPrefsToDb(next, userId))
    if (error) throw new Error(describeError(error))
  }

  async function refreshVapidKey(): Promise<string> {
    const client = clientRef.current
    const fallback = loadVapidPublicKey() || import.meta.env.VITE_VAPID_PUBLIC_KEY?.trim() || ''
    if (!client || !sessionRef.current) {
      setVapidPublicKey(fallback)
      return fallback
    }
    const { data, error } = await client.functions.invoke('send-reminders', { body: { action: 'vapid-public-key' } })
    const remote = typeof data?.vapidPublicKey === 'string' ? data.vapidPublicKey.trim() : ''
    if (!error && looksLikeVapidPublicKey(remote)) {
      setVapidPublicKey(remote)
      return remote
    }
    setVapidPublicKey(fallback)
    return fallback
  }

  async function enableBackgroundPush(): Promise<string> {
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
      throw new Error('這部瀏覽器未支援 Web Push。請用 iPhone 或 iPad 的主畫面 App。')
    }
    if (isIos() && !isStandalone()) {
      throw new Error('請先用 Safari 的「分享」→「加入主畫面」，再從主畫面開啟這個 App，然後才允許通知。')
    }
    if (modeRef.current !== 'remote' || !clientRef.current || !sessionRef.current) {
      throw new Error('背景推送需要雲端連線：已儲存 Supabase URL 與 anon key，並且已登入。')
    }
    const permission = await Notification.requestPermission()
    if (permission !== 'granted') throw new Error('未允許通知。可到系統設定 → 通知 → Cosplay Studio 重新開啟。')
    const publicKey = await refreshVapidKey()
    if (!looksLikeVapidPublicKey(publicKey)) {
      throw new Error('尚未取得 VAPID 公開金鑰。請先部署 send-reminders，或在設定貼上公開金鑰。')
    }
    const registration = await navigator.serviceWorker.ready
    const existing = await registration.pushManager.getSubscription()
    const subscription =
      existing ??
      (await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      }))
    const json = subscription.toJSON()
    const endpoint = subscription.endpoint
    const p256dh = json.keys?.p256dh ?? ''
    const auth = json.keys?.auth ?? ''
    if (!endpoint || !p256dh || !auth) throw new Error('這部裝置未能建立推送訂閱。')
    const userId = sessionRef.current.user.id
    const { error } = await clientRef.current.from('push_subscriptions').upsert(
      {
        user_id: userId,
        endpoint,
        p256dh,
        auth,
        user_agent: navigator.userAgent.slice(0, 300),
      },
      { onConflict: 'user_id,endpoint' },
    )
    if (error) throw new Error(describeError(error))
    return '已登記這部裝置的背景推送。'
  }

  async function disableBackgroundPush(): Promise<string> {
    if ('serviceWorker' in navigator) {
      const registration = await navigator.serviceWorker.ready
      const subscription = await registration.pushManager.getSubscription()
      if (subscription) {
        const endpoint = subscription.endpoint
        await subscription.unsubscribe()
        const client = clientRef.current
        const userId = sessionRef.current?.user.id
        if (client && userId) {
          await client.from('push_subscriptions').delete().eq('user_id', userId).eq('endpoint', endpoint)
        }
      }
    }
    return '已關閉這部裝置的背景推送。打開 App 時的提醒仍然會顯示。'
  }

  async function sendTestNotification(): Promise<string> {
    if (!('Notification' in window)) throw new Error('這部瀏覽器未支援通知。')
    if (isIos() && !isStandalone()) {
      throw new Error('請先加入主畫面，再從主畫面開啟，然後允許通知。Safari 分頁不能接收通知。')
    }
    const permission = await Notification.requestPermission()
    if (permission !== 'granted') throw new Error('未允許通知。可到系統設定 → 通知 → Cosplay Studio 重新開啟。')
    let localShown = false
    if ('serviceWorker' in navigator) {
      const registration = await navigator.serviceWorker.getRegistration()
      if (registration) {
        await registration.showNotification('Cosplay Control Studio', {
          body: '這是測試通知。之後的提醒會在主畫面送達。',
          lang: 'zh-HK',
          icon: `${import.meta.env.BASE_URL}pwa-192.png`,
          data: { url: `${import.meta.env.BASE_URL}?open=settings` },
        })
        localShown = true
      }
    }
    if (!localShown) {
      const shown = new Notification('Cosplay Control Studio', { body: '這是測試通知。之後的提醒會在主畫面送達。', lang: 'zh-HK' })
      shown.close()
      localShown = true
    }
    const client = clientRef.current
    if (modeRef.current !== 'remote' || !client || !sessionRef.current) {
      return '已在這部裝置顯示測試通知。背景推送需要雲端連線同登入。'
    }
    const { data, error } = await client.functions.invoke('send-reminders', { body: { action: 'test' } })
    if (error) {
      const detail = await functionError(error)
      return `已在這部裝置顯示測試通知。伺服器未送出背景推送：${detail}`
    }
    const delivered = typeof data?.delivered === 'number' ? data.delivered : 0
    if (delivered === 0) return '已在這部裝置顯示測試通知。這部裝置尚未登記背景推送，所以伺服器沒有另送一次。'
    return '已顯示測試通知，並請伺服器再送一次背景推送。'
  }

  async function resolveStoredUrl(source: { url: string; storagePath: string }, bucket: string): Promise<string> {
    if (source.url) return source.url
    const client = clientRef.current
    if (!source.storagePath || !client) return ''
    const { data: signed, error } = await client.storage.from(bucket).createSignedUrl(source.storagePath, 60 * 60)
    if (error || !signed?.signedUrl) return ''
    return signed.signedUrl
  }

  const value: StudioContextValue = {
    ready,
    mode,
    email: session?.user.email ?? null,
    data,
    syncError,
    realtimeNotice,
    localBackupCount,
    settings,
    clearSyncError: () => setSyncError(null),
    saveConnection: (next) => {
      const url = next.url.trim()
      const anonKey = next.anonKey.trim()
      if (Boolean(url) !== Boolean(anonKey)) {
        throw new Error('請同時填寫 Supabase URL 與 anon key，或兩邊都留空以使用本機模式。')
      }
      if (url && !isAcceptableProjectUrl(url)) {
        throw new Error('Supabase URL 需要是 https 網址，或本機的 http://localhost。')
      }
      if (anonKey && anonKey.length < 20) throw new Error('anon key 看起來太短。')
      const saved = { url, anonKey }
      saveSettings(saved)
      setSettings(saved)
    },
    signIn: async (email, password) => {
      const client = clientRef.current
      if (!client) throw new Error('請先儲存 Supabase 連線。')
      const { error } = await client.auth.signInWithPassword({ email: email.trim(), password })
      if (error) throw new Error(describeError(error))
    },
    signUp: async (email, password) => {
      const client = clientRef.current
      if (!client) throw new Error('請先儲存 Supabase 連線。')
      if (password.length < 6) throw new Error('密碼至少 6 個字元。')
      const { data: created, error } = await client.auth.signUp({
        email: email.trim(),
        password,
        options: { emailRedirectTo: `${window.location.origin}${import.meta.env.BASE_URL}` },
      })
      if (error) throw new Error(describeError(error))
      if (!created.session) return '帳號已建立。請到信箱按確認連結，然後回來登入。'
      return '已登入，資料會開始同步。'
    },
    signOut: async () => {
      const client = clientRef.current
      if (!client) return
      const { error } = await client.auth.signOut()
      if (error) throw new Error(describeError(error))
    },
    uploadLocalToCloud: async () => {
      const local = readLocalQuietly()
      if (countRecords(local) === 0) throw new Error('本機沒有可上傳的資料。')
      await importRecords(local, 'merge')
    },
    saveCharacter,
    deleteCharacter: (id) => commit('characters', 'delete', { id }),
    saveChecklistItem,
    deleteChecklistItem: (id) => commit('checklistItems', 'delete', { id }),
    savePost,
    deletePost: (id) => commit('igPosts', 'delete', { id }),
    saveAsset,
    deleteAsset: (id) => commit('igAssets', 'delete', { id }),
    saveLens,
    deleteLens: (id) => commit('lenses', 'delete', { id }),
    saveLensPhoto,
    deleteLensPhoto: (id) => commit('lensPhotos', 'delete', { id }),
    saveCharacterPhoto,
    deleteCharacterPhoto: (id) => commit('characterPhotos', 'delete', { id }),
    saveAppearance,
    deleteAppearance: (id) => commit('appearances', 'delete', { id }),
    saveGoal,
    importData: async (raw, how) => {
      await importRecords(parseBackup(raw), how)
      const prefs = readReminderPrefs(raw)
      if (prefs) await saveReminderPrefs(prefs)
    },
    exportJson: () => serializeBackup(dataRef.current, prefsRef.current),
    resolveAssetUrl: (asset) => resolveStoredUrl(asset, STORAGE_BUCKET),
    resolveStoredUrl,
    reminderPrefs,
    saveReminderPrefs,
    vapidPublicKey,
    saveVapidKey: (value) => {
      saveVapidPublicKey(value)
      setVapidPublicKey(value.trim())
    },
    refreshVapidKey,
    enableBackgroundPush,
    disableBackgroundPush,
    sendTestNotification,
  }

  return <StudioContext.Provider value={value}>{children}</StudioContext.Provider>
}

export function useStudio(): StudioContextValue {
  const value = useContext(StudioContext)
  if (!value) throw new Error('StudioProvider 未掛載。')
  return value
}

function readLocalQuietly(): AppData {
  try {
    return loadLocal()
  } catch {
    return emptyData()
  }
}

function isAcceptableProjectUrl(value: string): boolean {
  try {
    const url = new URL(value)
    const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1'
    return url.protocol === 'https:' || (url.protocol === 'http:' && local)
  } catch {
    return false
  }
}

function isSafeUrl(value: string): boolean {
  if (value.startsWith('data:image/')) return true
  try {
    const url = new URL(value)
    return url.protocol === 'https:' || url.protocol === 'http:'
  } catch {
    return false
  }
}

async function removeStoredFiles(client: SupabaseClient, data: AppData, key: DataKey, id: string) {
  const igPaths: string[] = []
  const lensPaths: string[] = []
  const characterPaths: string[] = []
  if (key === 'igAssets') {
    const asset = data.igAssets.find((item) => item.id === id)
    if (asset?.storagePath) igPaths.push(asset.storagePath)
  }
  if (key === 'igPosts') {
    data.igAssets.forEach((asset) => {
      if (asset.igPostId === id && asset.storagePath) igPaths.push(asset.storagePath)
    })
  }
  if (key === 'lensPhotos') {
    const photo = data.lensPhotos.find((item) => item.id === id)
    if (photo?.storagePath) lensPaths.push(photo.storagePath)
  }
  if (key === 'lenses') {
    data.lensPhotos.forEach((photo) => {
      if (photo.lensId === id && photo.storagePath) lensPaths.push(photo.storagePath)
    })
  }
  if (key === 'characterPhotos') {
    const photo = data.characterPhotos.find((item) => item.id === id)
    if (photo?.storagePath) characterPaths.push(photo.storagePath)
  }
  if (key === 'characters') {
    data.characterPhotos.forEach((photo) => {
      if (photo.characterId === id && photo.storagePath) characterPaths.push(photo.storagePath)
    })
  }
  if (igPaths.length > 0) await client.storage.from(STORAGE_BUCKET).remove(igPaths)
  if (lensPaths.length > 0) await client.storage.from(LENS_BUCKET).remove(lensPaths)
  if (characterPaths.length > 0) await client.storage.from(CHARACTER_BUCKET).remove(characterPaths)
}

async function functionError(error: unknown): Promise<string> {
  const context = typeof error === 'object' && error !== null && 'context' in error ? error.context : null
  if (context instanceof Response) {
    try {
      const body = (await context.json()) as { error?: string }
      if (body.error) return body.error
    } catch {
      // The body is not JSON.
    }
  }
  return describeError(error)
}
