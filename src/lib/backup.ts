import type {
  AppData,
  Appearance,
  Character,
  CharacterPhoto,
  CharacterStatus,
  ChecklistItem,
  ContentType,
  Gender,
  Goal,
  HandmadeCategory,
  IgAsset,
  IgPost,
  IgStatus,
  Lens,
  LensCondition,
  LensPhoto,
  ReminderPrefs,
  ShoppingCategory,
} from '../types'
import { CONTENT_TYPE_IDS, DEFAULT_IG_TARGET } from './constants'
import { DRIVE_URL_ERROR, normalizeDriveUrl, normalizePlanDay, normalizeScheduleMonth, PLAN_DAY_ERROR } from './dates'
import { emptyData, resolvePlanYear } from './domain'
import { createId, isUuid, nowIso } from './id'

const STATUSES = new Set<CharacterStatus>(['wishlist', 'preparing', 'cosplayed', 'archived'])
const IG_STATUSES = new Set<IgStatus>(['unshot', 'editing', 'draft', 'published'])
const SHOPPING = new Set<ShoppingCategory>(['costume', 'wig', 'shoes', 'socks', 'props'])
const LENS_CONDITIONS = new Set<LensCondition>(['ok', 'low_solution', 'dried', 'retired'])
const HANDMADE = new Set<HandmadeCategory>(['craft', 'wig'])

const SHOPPING_ALIAS: Record<string, ShoppingCategory> = {
  costume: 'costume',
  服裝: 'costume',
  衣服: 'costume',
  wig: 'wig',
  假髮: 'wig',
  假发: 'wig',
  shoes: 'shoes',
  shoe: 'shoes',
  鞋: 'shoes',
  鞋子: 'shoes',
  socks: 'socks',
  sock: 'socks',
  襪: 'socks',
  襪子: 'socks',
  袜子: 'socks',
  props: 'props',
  prop: 'props',
  道具: 'props',
}

export function serializeBackup(data: AppData, reminderPrefs?: ReminderPrefs): string {
  return JSON.stringify(
    {
      app: 'cosplay-control-studio',
      version: 2,
      exportedAt: new Date().toISOString(),
      reminderPrefs: reminderPrefs ?? undefined,
      data,
    },
    null,
    2,
  )
}

export function readReminderPrefs(raw: string): ReminderPrefs | null {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw) as unknown
  } catch {
    return null
  }
  const record = asRecord(parsed)
  const prefs = record ? asRecord(record.reminderPrefs) : null
  if (!prefs) return null
  return {
    lensExpiry: prefs.lensExpiry !== false,
    appearance: prefs.appearance !== false,
    wig: prefs.wig !== false,
    lensCheck: prefs.lensCheck !== false,
  }
}

export function parseBackup(raw: string): AppData {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw) as unknown
  } catch {
    throw new Error('這不是有效的 JSON 檔。')
  }
  if (Array.isArray(parsed)) return reconcile(fromCharacterList(parsed))
  const record = asRecord(parsed)
  if (!record) throw new Error('無法讀取此 JSON。請使用備份檔，或角色陣列。')
  if (record.data && asRecord(record.data)) return reconcile(fromAppData(record.data))
  if (Array.isArray(record.characters)) {
    const nested = record.characters.some((item) => {
      const row = asRecord(item)
      return Boolean(row && (row.shopping || row.handmade || row.購物 || row.手作))
    })
    if (nested || record.checklistItems === undefined) {
      if (nested) return reconcile(fromCharacterList(record.characters))
    }
    return reconcile(fromAppData(record))
  }
  throw new Error('無法讀取此 JSON。請使用備份檔，或角色陣列。')
}

export function mergeData(base: AppData, incoming: AppData): AppData {
  return reconcile({
    characters: mergeRows(base.characters, incoming.characters),
    checklistItems: mergeRows(base.checklistItems, incoming.checklistItems),
    igPosts: mergeRows(base.igPosts, incoming.igPosts),
    igAssets: mergeRows(base.igAssets, incoming.igAssets),
    lenses: mergeRows(base.lenses, incoming.lenses),
    lensPhotos: mergeRows(base.lensPhotos, incoming.lensPhotos),
    characterPhotos: mergeRows(base.characterPhotos, incoming.characterPhotos),
    appearances: mergeRows(base.appearances, incoming.appearances),
    goals: collapseGoals(mergeRows(base.goals, incoming.goals)),
  })
}

export function reconcile(data: AppData): AppData {
  const characterIds = new Set(data.characters.map((item) => item.id))
  const postIds = new Set(data.igPosts.map((item) => item.id))
  const lensIds = new Set(data.lenses.map((item) => item.id))
  return {
    characters: data.characters,
    checklistItems: data.checklistItems.filter((item) => {
      if (item.listType === 'publish' && !item.characterId) return false
      return item.characterId === null || characterIds.has(item.characterId)
    }),
    igPosts: data.igPosts.map((item) =>
      item.characterId && !characterIds.has(item.characterId) ? { ...item, characterId: null } : item,
    ),
    igAssets: data.igAssets
      .map((item) => ({
        ...item,
        characterId: item.characterId && characterIds.has(item.characterId) ? item.characterId : null,
        igPostId: item.igPostId && postIds.has(item.igPostId) ? item.igPostId : null,
      }))
      .filter((item) => item.url || item.storagePath),
    lenses: data.lenses,
    lensPhotos: data.lensPhotos.filter((item) => lensIds.has(item.lensId) && (item.url || item.storagePath)),
    characterPhotos: data.characterPhotos.filter(
      (item) => characterIds.has(item.characterId) && (item.url || item.storagePath),
    ),
    appearances: data.appearances.map((item) =>
      item.characterId && !characterIds.has(item.characterId) ? { ...item, characterId: null } : item,
    ),
    goals: collapseGoals(data.goals),
  }
}

function fromAppData(input: unknown): AppData {
  const record = asRecord(input) ?? {}
  const ids = new Map<string, string>()
  const stamp = nowIso()
  const characters = arrayOf(record.characters)
    .map((item) => readCharacter(item, ids, stamp))
    .filter((item): item is Character => item !== null)
  return {
    characters,
    checklistItems: arrayOf(record.checklistItems)
      .map((item) => readChecklist(item, ids, stamp))
      .filter((item): item is ChecklistItem => item !== null),
    igPosts: arrayOf(record.igPosts)
      .map((item) => readPost(item, ids, stamp))
      .filter((item): item is IgPost => item !== null),
    igAssets: arrayOf(record.igAssets)
      .map((item) => readAsset(item, ids, stamp))
      .filter((item): item is IgAsset => item !== null),
    lenses: arrayOf(record.lenses)
      .map((item) => readLens(item, ids, stamp))
      .filter((item): item is Lens => item !== null),
    lensPhotos: arrayOf(record.lensPhotos)
      .map((item) => readLensPhoto(item, ids, stamp))
      .filter((item): item is LensPhoto => item !== null),
    characterPhotos: arrayOf(record.characterPhotos)
      .map((item) => readCharacterPhoto(item, ids, stamp))
      .filter((item): item is CharacterPhoto => item !== null),
    appearances: arrayOf(record.appearances)
      .map((item) => readAppearance(item, ids, stamp))
      .filter((item): item is Appearance => item !== null),
    goals: arrayOf(record.goals)
      .map((item) => readGoal(item, ids, stamp))
      .filter((item): item is Goal => item !== null),
  }
}

function fromCharacterList(list: unknown[]): AppData {
  const data = emptyData()
  const stamp = nowIso()
  list.forEach((entry) => {
    const record = asRecord(entry)
    if (!record) return
    const name = text(pick(record, ['name', '角色', 'character']))
    if (!name) return
    const character: Character = {
      id: createId(),
      name,
      series: text(pick(record, ['series', '作品', 'work'])),
      version: text(pick(record, ['version', '版本'])),
      gender: parseGender(pick(record, ['gender', '性別'])),
      status: parseStatus(pick(record, ['status', '狀態'])),
      expectedMonth: parseMonth(pick(record, ['expectedMonth', 'expected_month', '預計月份', '月份'])),
      planYear: resolvePlanYear(
        pick(record, ['planYear', 'plan_year', '年份']),
        parseMonth(pick(record, ['expectedMonth', 'expected_month', '預計月份', '月份'])),
      ),
      planDay: '',
      driveUrl: '',
      venue: text(pick(record, ['venue', '場地', '地點'])),
      isCollab: parseBool(pick(record, ['isCollab', 'is_collab', 'collab', '雙人', '雙人合作'])),
      createdAt: stamp,
      updatedAt: stamp,
    }
    character.planDay = readPlanDay(pick(record, ['planDay', 'plan_day', '日子', '日']), character.planYear, character.expectedMonth, name)
    character.driveUrl = readDriveUrl(pick(record, ['driveUrl', 'drive_url', 'drive', 'Google Drive', '雲端連結']), name)
    data.characters.push(character)
    readNestedPhotos(pick(record, ['photos', '相片', 'characterPhotos'])).forEach((photo) => {
      data.characterPhotos.push({
        id: createId(),
        characterId: character.id,
        label: photo.label,
        url: photo.url,
        storagePath: '',
        createdAt: stamp,
        updatedAt: stamp,
      })
    })
    readNestedList(pick(record, ['shopping', '購物']), 'shopping').forEach((item, index) => {
      data.checklistItems.push({
        id: createId(),
        characterId: character.id,
        listType: 'shopping',
        category: item.category,
        label: item.label,
        done: item.done,
        scheduleMonth: '',
        priority: 2,
        sortOrder: index,
        createdAt: stamp,
        updatedAt: stamp,
      })
    })
    readNestedList(pick(record, ['handmade', '手作', '整毛']), 'handmade').forEach((item, index) => {
      data.checklistItems.push({
        id: createId(),
        characterId: character.id,
        listType: 'handmade',
        category: item.category === 'wig' ? 'wig' : 'craft',
        label: item.label,
        done: item.done,
        scheduleMonth: item.month,
        priority: item.priority,
        sortOrder: index,
        createdAt: stamp,
        updatedAt: stamp,
      })
    })
  })
  return data
}

function readNestedList(
  value: unknown,
  listType: 'shopping' | 'handmade',
): { category: string; label: string; done: boolean; month: string; priority: number }[] {
  if (!Array.isArray(value)) return []
  return value
    .map((entry) => {
      if (typeof entry === 'string') return fromShoppingString(entry, listType)
      const record = asRecord(entry)
      if (!record) return null
      const label = text(pick(record, ['label', 'name', '名稱', 'item', '項目']))
      const rawCategory = text(pick(record, ['category', '分類']))
      const parsed = fromShoppingString(rawCategory ? `${rawCategory}: ${label}` : label, listType)
      if (!parsed) return null
      return {
        ...parsed,
        done: parseBool(pick(record, ['done', '完成'])),
        month: parseMonth(pick(record, ['scheduleMonth', 'schedule_month', 'month', '月份'])),
        priority: clampPriority(pick(record, ['priority', '優先'])),
      }
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)
}

function fromShoppingString(
  value: string,
  listType: 'shopping' | 'handmade',
): { category: string; label: string; done: boolean; month: string; priority: number } | null {
  const trimmed = value.trim()
  if (!trimmed) return null
  const parts = trimmed.split(/[:：]/)
  const head = parts[0]?.trim() ?? ''
  const tail = parts.slice(1).join(':').trim()
  if (listType === 'shopping') {
    const category = SHOPPING_ALIAS[head] ?? SHOPPING_ALIAS[head.toLowerCase()]
    if (category && tail) return { category, label: tail, done: false, month: '', priority: 2 }
    if (category && !tail) return { category, label: shoppingFallback(category), done: false, month: '', priority: 2 }
    return { category: 'props', label: trimmed, done: false, month: '', priority: 2 }
  }
  const handmadeCategory = /整毛|^wig$/i.test(head) || /整毛|\bwig\b/i.test(trimmed) ? 'wig' : 'craft'
  return { category: handmadeCategory, label: tail || trimmed, done: false, month: '', priority: 2 }
}

function shoppingFallback(category: ShoppingCategory): string {
  return (
    {
      costume: '服裝',
      wig: '假髮',
      shoes: '鞋',
      socks: '襪',
      props: '道具',
    } as const
  )[category]
}

function readCharacter(input: unknown, ids: Map<string, string>, stamp: string): Character | null {
  const record = asRecord(input)
  if (!record) return null
  const name = text(record.name)
  if (!name) return null
  const gender = record.gender === 'male' ? 'male' : 'female'
  const status = STATUSES.has(record.status as CharacterStatus) ? (record.status as CharacterStatus) : 'wishlist'
  const expectedMonth = parseMonth(record.expectedMonth)
  const storedYear = record.planYear !== undefined ? record.planYear : record.plan_year
  const planYear = resolvePlanYear(storedYear, expectedMonth)
  const planDayValue = record.planDay !== undefined ? record.planDay : record.plan_day
  const driveValue = record.driveUrl !== undefined ? record.driveUrl : record.drive_url
  return {
    id: mapId(record.id, ids),
    name,
    series: text(record.series),
    version: text(record.version),
    gender,
    status,
    expectedMonth,
    planYear,
    planDay: readPlanDay(planDayValue, planYear, expectedMonth, name),
    driveUrl: readDriveUrl(driveValue, name),
    venue: text(record.venue),
    isCollab: record.isCollab === true,
    createdAt: text(record.createdAt) || stamp,
    updatedAt: text(record.updatedAt) || stamp,
  }
}

function readChecklist(input: unknown, ids: Map<string, string>, stamp: string): ChecklistItem | null {
  const record = asRecord(input)
  if (!record) return null
  const label = text(record.label)
  if (!label) return null
  const listType =
    record.listType === 'handmade' ? 'handmade' : record.listType === 'publish' ? 'publish' : record.listType === 'shopping' ? 'shopping' : null
  if (!listType) return null
  const category = listType === 'publish' ? 'look' : text(record.category)
  if (listType === 'shopping' && !SHOPPING.has(category as ShoppingCategory)) return null
  if (listType === 'handmade' && !HANDMADE.has(category as HandmadeCategory)) return null
  const characterId = mapNullable(record.characterId, ids)
  if (listType === 'publish' && !characterId) return null
  return {
    id: mapId(record.id, ids),
    characterId,
    listType,
    category,
    label,
    done: record.done === true,
    scheduleMonth: listType === 'handmade' ? parseMonth(record.scheduleMonth) : '',
    priority: clampPriority(record.priority),
    sortOrder: numberOr(record.sortOrder, 0),
    createdAt: text(record.createdAt) || stamp,
    updatedAt: text(record.updatedAt) || stamp,
  }
}

function readPost(input: unknown, ids: Map<string, string>, stamp: string): IgPost | null {
  const record = asRecord(input)
  if (!record) return null
  const title = text(record.title)
  if (!title) return null
  const status = IG_STATUSES.has(record.status as IgStatus) ? (record.status as IgStatus) : 'unshot'
  const contentTypes = Array.isArray(record.contentTypes)
    ? record.contentTypes.filter((item): item is ContentType => CONTENT_TYPE_IDS.includes(item as ContentType))
    : []
  return {
    id: mapId(record.id, ids),
    characterId: mapNullable(record.characterId, ids),
    title,
    status,
    contentTypes,
    caption: text(record.caption),
    publishedOn: parseDate(record.publishedOn),
    createdAt: text(record.createdAt) || stamp,
    updatedAt: text(record.updatedAt) || stamp,
  }
}

function readAsset(input: unknown, ids: Map<string, string>, stamp: string): IgAsset | null {
  const record = asRecord(input)
  if (!record) return null
  const url = text(record.url)
  const storagePath = text(record.storagePath)
  if (!url && !storagePath) return null
  return {
    id: mapId(record.id, ids),
    characterId: mapNullable(record.characterId, ids),
    igPostId: mapNullable(record.igPostId, ids),
    label: text(record.label),
    url,
    storagePath,
    createdAt: text(record.createdAt) || stamp,
    updatedAt: text(record.updatedAt) || stamp,
  }
}

function readLens(input: unknown, ids: Map<string, string>, stamp: string): Lens | null {
  const record = asRecord(input)
  if (!record) return null
  const colour = text(record.colour)
  const cycleDays = numberOr(record.cycleDays, 0)
  if (!colour || cycleDays <= 0) return null
  const condition = LENS_CONDITIONS.has(record.condition as LensCondition) ? (record.condition as LensCondition) : 'ok'
  return {
    id: mapId(record.id, ids),
    colour,
    cycleDays: Math.min(3650, Math.round(cycleDays)),
    openedOn: parseDate(record.openedOn),
    notes: text(record.notes),
    condition,
    lastCheckedOn: parseDate(record.lastCheckedOn),
    createdAt: text(record.createdAt) || stamp,
    updatedAt: text(record.updatedAt) || stamp,
  }
}

function readLensPhoto(input: unknown, ids: Map<string, string>, stamp: string): LensPhoto | null {
  const record = asRecord(input)
  if (!record) return null
  const lensId = mapNullable(record.lensId, ids)
  const url = text(record.url)
  const storagePath = text(record.storagePath)
  if (!lensId || (!url && !storagePath)) return null
  return {
    id: mapId(record.id, ids),
    lensId,
    label: text(record.label),
    url,
    storagePath,
    createdAt: text(record.createdAt) || stamp,
    updatedAt: text(record.updatedAt) || stamp,
  }
}

function readCharacterPhoto(input: unknown, ids: Map<string, string>, stamp: string): CharacterPhoto | null {
  const record = asRecord(input)
  if (!record) return null
  const characterId = mapNullable(record.characterId, ids)
  const url = text(record.url)
  const storagePath = text(record.storagePath)
  if (!characterId || (!url && !storagePath)) return null
  if (url && !isImportableImage(url)) return null
  return {
    id: mapId(record.id, ids),
    characterId,
    label: text(record.label),
    url,
    storagePath,
    createdAt: text(record.createdAt) || stamp,
    updatedAt: text(record.updatedAt) || stamp,
  }
}

function readNestedPhotos(value: unknown): { label: string; url: string }[] {
  if (!Array.isArray(value)) return []
  return value
    .map((entry) => {
      if (typeof entry === 'string') {
        const url = entry.trim()
        return isImportableImage(url) ? { label: '', url } : null
      }
      const record = asRecord(entry)
      if (!record) return null
      const url = text(pick(record, ['url', '網址', 'src']))
      if (!isImportableImage(url)) return null
      return { label: text(pick(record, ['label', '備註', '名稱'])), url }
    })
    .filter((item): item is { label: string; url: string } => item !== null)
}

function readPlanDay(value: unknown, planYear: string, expectedMonth: string, name: string): string {
  if (value === undefined || value === null || value === '') return ''
  const raw = text(value)
  if (!raw) return ''
  try {
    return normalizePlanDay(raw, planYear, expectedMonth)
  } catch (error) {
    const message = error instanceof Error && error.message ? error.message : PLAN_DAY_ERROR
    throw new Error(`「${name}」${message}`)
  }
}

function readDriveUrl(value: unknown, name: string): string {
  if (value === undefined || value === null || value === '') return ''
  const raw = text(value)
  if (!raw) return ''
  try {
    return normalizeDriveUrl(raw)
  } catch {
    throw new Error(`「${name}」${DRIVE_URL_ERROR}`)
  }
}

function isImportableImage(value: string): boolean {
  if (value.startsWith('data:image/')) return true
  try {
    const url = new URL(value)
    return url.protocol === 'https:' || url.protocol === 'http:'
  } catch {
    return false
  }
}

function readAppearance(input: unknown, ids: Map<string, string>, stamp: string): Appearance | null {
  const record = asRecord(input)
  if (!record) return null
  const title = text(record.title)
  const eventDate = parseDate(record.eventDate)
  if (!title || !eventDate) return null
  return {
    id: mapId(record.id, ids),
    characterId: mapNullable(record.characterId, ids),
    title,
    eventDate,
    venue: text(record.venue),
    notes: text(record.notes),
    createdAt: text(record.createdAt) || stamp,
    updatedAt: text(record.updatedAt) || stamp,
  }
}

function readGoal(input: unknown, ids: Map<string, string>, stamp: string): Goal | null {
  const record = asRecord(input)
  if (!record) return null
  const year = numberOr(record.year, 0)
  if (year < 2000 || year > 2100) return null
  const igTarget = numberOr(record.igTarget, DEFAULT_IG_TARGET)
  return {
    id: mapId(record.id, ids),
    year,
    igTarget: Math.min(999, Math.max(1, Math.round(igTarget))),
    createdAt: text(record.createdAt) || stamp,
    updatedAt: text(record.updatedAt) || stamp,
  }
}

function collapseGoals(goals: Goal[]): Goal[] {
  const byYear = new Map<number, Goal>()
  goals.forEach((goal) => {
    const previous = byYear.get(goal.year)
    if (!previous || goal.updatedAt >= previous.updatedAt) byYear.set(goal.year, goal)
  })
  return [...byYear.values()]
}

function mergeRows<T extends { id: string; updatedAt: string }>(base: T[], incoming: T[]): T[] {
  const map = new Map(base.map((row) => [row.id, row]))
  incoming.forEach((row) => {
    const previous = map.get(row.id)
    if (!previous || row.updatedAt >= previous.updatedAt) map.set(row.id, row)
  })
  return [...map.values()]
}

function mapId(value: unknown, ids: Map<string, string>): string {
  const raw = text(value)
  if (raw && isUuid(raw)) return raw.toLowerCase()
  if (!raw) return createId()
  const existing = ids.get(raw)
  if (existing) return existing
  const created = createId()
  ids.set(raw, created)
  return created
}

function mapNullable(value: unknown, ids: Map<string, string>): string | null {
  const raw = text(value)
  if (!raw) return null
  return mapId(raw, ids)
}

function parseGender(value: unknown): Gender {
  const raw = text(value).toLowerCase()
  if (['male', 'm', '男', '男角'].includes(raw)) return 'male'
  return 'female'
}

function parseStatus(value: unknown): CharacterStatus {
  const raw = text(value).toLowerCase()
  if (['wishlist', '靈感池', '靈感'].includes(raw)) return 'wishlist'
  if (['preparing', '籌備中', '籌備', '準備中'].includes(raw)) return 'preparing'
  if (['cosplayed', '已出待出片', '已出', '待出片'].includes(raw)) return 'cosplayed'
  if (['archived', '已完結', '完結', '封存'].includes(raw)) return 'archived'
  return 'wishlist'
}

function parseBool(value: unknown): boolean {
  if (value === true) return true
  const raw = text(value).toLowerCase()
  return ['1', 'true', 'yes', 'y', '是'].includes(raw)
}

function parseMonth(value: unknown): string {
  const raw = text(value)
  if (!raw) return ''
  try {
    return normalizeScheduleMonth(raw) ?? ''
  } catch {
    const match = /^(\d{4})[-/.](\d{1,2})/.exec(raw)
    if (!match) return ''
    const month = Number(match[2])
    if (month < 1 || month > 12) return ''
    return `${match[1]}-${String(month).padStart(2, '0')}`
  }
}

function parseDate(value: unknown): string {
  const match = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(text(value))
  if (!match) return ''
  const iso = `${match[1]}-${String(Number(match[2])).padStart(2, '0')}-${String(Number(match[3])).padStart(2, '0')}`
  const parsed = Date.parse(`${iso}T00:00:00Z`)
  if (Number.isNaN(parsed) || new Date(parsed).toISOString().slice(0, 10) !== iso) return ''
  return iso
}

function clampPriority(value: unknown): number {
  const number = numberOr(value, 2)
  if (number <= 1) return 1
  if (number >= 3) return 3
  return 2
}

function numberOr(value: unknown, fallback: number): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim() && Number.isFinite(Number(value))) return Number(value)
  return fallback
}

function text(value: unknown): string {
  if (typeof value === 'string') return value.trim()
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  return ''
}

function pick(record: Record<string, unknown>, keys: string[]): unknown {
  for (const key of keys) {
    if (record[key] !== undefined && record[key] !== null) return record[key]
  }
  return undefined
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (typeof value === 'object' && value !== null && !Array.isArray(value)) return value as Record<string, unknown>
  return null
}

function arrayOf(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}
