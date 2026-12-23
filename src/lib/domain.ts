import type {
  AppData,
  Appearance,
  Character,
  CharacterPhoto,
  ChecklistItem,
  Goal,
  IgAsset,
  IgPost,
  IgStatus,
  Lens,
  LensPhoto,
} from '../types'

export type DataKey = keyof AppData
import { CHARACTER_STATUSES, DEFAULT_IG_TARGET } from './constants'
import { diffDays, formatDisplayDate, hkDate, lensExpiry, normalizePlanDay } from './dates'

export interface CharacterFilters {
  genders: Array<Character['gender']>
  missingShopping: boolean
  missingHandmade: boolean
  collabOnly: boolean
}

export function emptyData(): AppData {
  return {
    characters: [],
    checklistItems: [],
    igPosts: [],
    igAssets: [],
    lenses: [],
    lensPhotos: [],
    characterPhotos: [],
    appearances: [],
    goals: [],
  }
}

export function countRecords(data: AppData): number {
  return (
    data.characters.length +
    data.checklistItems.length +
    data.igPosts.length +
    data.igAssets.length +
    data.lenses.length +
    data.lensPhotos.length +
    data.characterPhotos.length +
    data.appearances.length +
    data.goals.length
  )
}

export function prepChecklist<T extends Pick<ChecklistItem, 'listType'>>(items: T[]): T[] {
  return items.filter((item) => item.listType === 'shopping' || item.listType === 'handmade')
}

export function prepPercent(items: Pick<ChecklistItem, 'done'>[]): number | null {
  if (items.length === 0) return null
  const done = items.filter((item) => item.done).length
  return Math.round((done / items.length) * 100)
}

export function matchesCharacterFilters(
  character: Character,
  items: ChecklistItem[],
  filters: CharacterFilters,
): boolean {
  if (filters.genders.length === 1 && !filters.genders.includes(character.gender)) return false
  if (filters.collabOnly && !character.isCollab) return false
  const own = items.filter((item) => item.characterId === character.id)
  if (filters.missingShopping && !own.some((item) => item.listType === 'shopping' && !item.done)) return false
  if (filters.missingHandmade && !own.some((item) => item.listType === 'handmade' && !item.done)) return false
  return true
}

export function publishedInYear(posts: IgPost[], year: number): number {
  return posts.filter((post) => {
    if (post.status !== 'published') return false
    const day = post.publishedOn || hkDate(new Date(post.createdAt))
    return day.startsWith(`${year}-`)
  }).length
}

export function isPublishedPost(post: Pick<IgPost, 'status'>): boolean {
  return post.status === 'published'
}

export function matchesPostList(post: Pick<IgPost, 'status'>, filter: 'all' | 'unpublished' | 'published'): boolean {
  if (filter === 'all') return true
  const published = isPublishedPost(post)
  return filter === 'published' ? published : !published
}

export function statusForListState(next: 'unpublished' | 'published', current: IgStatus): IgStatus {
  if (next === 'published') return 'published'
  return current === 'published' ? 'unshot' : current
}

export interface PostListWhen {
  label: string
  /** Year × 100 + month. Null when the row sorts after every dated post. */
  rank: number | null
}

/**
 * Date on a 出 post 清單 row.
 * A linked character uses the card’s 出 cos year and month, and the day when one is set.
 * A 待定 card stays undated even if the post has a publish date.
 * An unlinked published post falls back to publishedOn. Anything still undated sorts last.
 */
export function postListWhen(
  post: Pick<IgPost, 'characterId' | 'status' | 'publishedOn'>,
  characters: PlanCharacter[],
): PostListWhen {
  if (post.characterId) {
    const character = characters.find((item) => item.id === post.characterId)
    if (character) {
      const rank = postDateRank(character)
      if (rank === null) return { label: '待定', rank: null }
      return { label: planWhenLabel(character), rank }
    }
  }
  if (isPublishedPost(post)) {
    const published = publishWhen(post.publishedOn)
    if (published) return published
  }
  return { label: '待定', rank: null }
}

export function sortedIgPosts(
  posts: IgPost[],
  characters: PlanCharacter[],
  filter: 'all' | 'unpublished' | 'published',
): IgPost[] {
  return posts
    .filter((post) => matchesPostList(post, filter))
    .slice()
    .sort((left, right) => comparePostsByCosDate(left, right, characters))
}

function publishWhen(publishedOn: string): PostListWhen | null {
  const match = /^(\d{4})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.exec(publishedOn.trim())
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  return { label: formatDisplayDate(`${match[1]}-${match[2]}-${match[3]}`), rank: year * 10000 + month * 100 + day }
}

function comparePostsByCosDate(
  left: Pick<IgPost, 'id' | 'title' | 'characterId' | 'status' | 'publishedOn'>,
  right: Pick<IgPost, 'id' | 'title' | 'characterId' | 'status' | 'publishedOn'>,
  characters: PlanCharacter[],
): number {
  const leftWhen = postListWhen(left, characters)
  const rightWhen = postListWhen(right, characters)
  const leftDated = leftWhen.rank !== null
  const rightDated = rightWhen.rank !== null
  if (leftDated !== rightDated) return leftDated ? -1 : 1
  if (leftWhen.rank !== null && rightWhen.rank !== null && leftWhen.rank !== rightWhen.rank) {
    return rightWhen.rank - leftWhen.rank
  }
  return left.title.localeCompare(right.title, 'zh-Hant') || left.id.localeCompare(right.id)
}

export function isPlanYear(value: string): boolean {
  return /^(?:200\d|20[1-9]\d|2100)$/.test(value)
}

export function monthYear(expectedMonth: string): string {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(expectedMonth)
  if (!match || !isPlanYear(match[1])) return ''
  return match[1]
}

export function planMonth(expectedMonth: string): string {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(expectedMonth)
  return match ? match[2] : ''
}

type PlanCharacter = Pick<Character, 'id' | 'planYear' | 'expectedMonth'> & { planDay?: string }

export function planDayNumber(character: { planYear: string; expectedMonth: string; planDay?: string }): number | null {
  if (!character.planDay || !character.planDay.trim()) return null
  try {
    const day = normalizePlanDay(character.planDay, character.planYear, character.expectedMonth)
    return day ? Number(day) : null
  } catch {
    return null
  }
}

/** YYYY-MM-DD when the card has a real year, month, and day. Otherwise null. */
export function planDate(character: { planYear: string; expectedMonth: string; planDay?: string }): string | null {
  const day = planDayNumber(character)
  const month = planMonth(character.expectedMonth)
  if (!day || !month || !isPlanYear(character.planYear)) return null
  return `${character.planYear}-${month}-${String(day).padStart(2, '0')}`
}

export function planWhenLabel(character: Pick<Character, 'planYear' | 'expectedMonth'> & { planDay?: string }): string {
  const year = character.planYear || monthYear(character.expectedMonth)
  const month = planMonth(character.expectedMonth)
  const day = planDayNumber(character)
  if (year && month && day) return `${year}年${Number(month)}月${day}日`
  if (year && month) return `${year}年${Number(month)}月`
  if (year) return `${year}年 · 未定期份`
  return '待定'
}

export function compareCharactersByPlan(
  left: Pick<Character, 'planYear' | 'expectedMonth' | 'name' | 'version'>,
  right: Pick<Character, 'planYear' | 'expectedMonth' | 'name' | 'version'>,
): number {
  const leftRank = planTimeRank(left)
  const rightRank = planTimeRank(right)
  const leftDated = leftRank !== null
  const rightDated = rightRank !== null
  if (leftDated !== rightDated) return leftDated ? -1 : 1
  if (leftRank !== null && rightRank !== null && leftRank !== rightRank) return rightRank - leftRank
  return characterLabel(left).localeCompare(characterLabel(right), 'zh-Hant')
}

function planTimeRank(character: Pick<Character, 'planYear' | 'expectedMonth'>): number | null {
  if (!isPlanYear(character.planYear)) return null
  const month = planMonth(character.expectedMonth)
  return Number(character.planYear) * 100 + (month ? Number(month) : 0)
}

/** YYYYMMDD. A missing day is 00 so it stays in that month, after any confirmed day, and matches publish dates. */
function postDateRank(character: { planYear: string; expectedMonth: string; planDay?: string }): number | null {
  const monthRank = planTimeRank(character)
  if (monthRank === null) return null
  return monthRank * 100 + (planDayNumber(character) ?? 0)
}

export function resolvePlanYear(stored: unknown, expectedMonth: string): string {
  if (stored === undefined || stored === null) return monthYear(expectedMonth)
  if (typeof stored === 'number' && Number.isInteger(stored)) {
    const value = String(stored)
    return isPlanYear(value) ? value : monthYear(expectedMonth)
  }
  const value = typeof stored === 'string' ? stored.trim() : ''
  if (isPlanYear(value)) return value
  if (value === '' || value === '待定' || value === '未定') return ''
  return monthYear(expectedMonth)
}

export function matchesPlanYear(character: Pick<Character, 'planYear'>, year: 'all' | 'unset' | string): boolean {
  if (year === 'all') return true
  if (year === 'unset') return character.planYear === ''
  return character.planYear === year
}

export function listedPlanYears(characters: Pick<Character, 'planYear'>[], todayYear: number): string[] {
  const years = new Set<string>()
  if (todayYear >= 2000 && todayYear <= 2100) years.add(String(todayYear))
  for (const character of characters) {
    if (isPlanYear(character.planYear)) years.add(character.planYear)
  }
  return [...years].sort()
}

/** Earliest year the card menu always offers, so a one-year lookback cannot drop 2024 again. */
const PLAN_YEAR_FLOOR = 2024
/** Years kept after the current Hong Kong year. */
const PLAN_YEAR_AHEAD = 4

export function planYearChoices(selected: string, todayYear: number, storedYears: Iterable<string> = []): string[] {
  const years = new Set<string>()
  let earliest = PLAN_YEAR_FLOOR
  const consider = (value: string) => {
    if (!isPlanYear(value)) return
    years.add(value)
    const numeric = Number(value)
    if (numeric < earliest) earliest = numeric
  }
  consider(selected)
  for (const year of storedYears) consider(year)

  const anchor = todayYear >= 2000 && todayYear <= 2100 ? todayYear : PLAN_YEAR_FLOOR
  const start = Math.max(2000, Math.min(earliest, anchor))
  const end = Math.min(2100, Math.max(start, anchor + PLAN_YEAR_AHEAD))
  for (let year = start; year <= end; year += 1) {
    const value = String(year)
    if (isPlanYear(value)) years.add(value)
  }
  return [...years].sort((left, right) => Number(left) - Number(right))
}

export function goalForYear(goals: Goal[], year: number): { year: number; igTarget: number; id: string | null } {
  const found = goals.find((goal) => goal.year === year)
  if (!found) return { year, igTarget: DEFAULT_IG_TARGET, id: null }
  return { year, igTarget: found.igTarget, id: found.id }
}

export function upsertRow<T extends { id: string }>(rows: T[], row: T): T[] {
  const index = rows.findIndex((item) => item.id === row.id)
  if (index === -1) return [...rows, row]
  const next = rows.slice()
  next[index] = row
  return next
}

export function withoutCharacter(data: AppData, id: string): AppData {
  const stamp = new Date().toISOString()
  return {
    ...data,
    characters: data.characters.filter((item) => item.id !== id),
    checklistItems: data.checklistItems.filter((item) => item.characterId !== id),
    igPosts: data.igPosts.map((item) =>
      item.characterId === id ? { ...item, characterId: null, updatedAt: stamp } : item,
    ),
    igAssets: data.igAssets.map((item) =>
      item.characterId === id ? { ...item, characterId: null, updatedAt: stamp } : item,
    ),
    appearances: data.appearances.map((item) =>
      item.characterId === id ? { ...item, characterId: null, updatedAt: stamp } : item,
    ),
    characterPhotos: data.characterPhotos.filter((item) => item.characterId !== id),
  }
}

export function withoutPost(data: AppData, id: string): AppData {
  return {
    ...data,
    igPosts: data.igPosts.filter((item) => item.id !== id),
    igAssets: data.igAssets.filter((item) => item.igPostId !== id),
  }
}

export function compareLenses(left: Lens, right: Lens, today: string): number {
  const rank = (lens: Lens) => {
    const expiry = lensExpiry(lens)
    if (!expiry) return 3
    const days = Date.parse(`${expiry}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)
    if (days < 0) return 0
    if (days <= 30 * 86_400_000) return 1
    return 2
  }
  const difference = rank(left) - rank(right)
  if (difference !== 0) return difference
  const leftExpiry = lensExpiry(left) ?? '9999-99-99'
  const rightExpiry = lensExpiry(right) ?? '9999-99-99'
  if (leftExpiry !== rightExpiry) return leftExpiry.localeCompare(rightExpiry)
  return left.colour.localeCompare(right.colour, 'zh-Hant')
}

export function sortWigTasks(items: ChecklistItem[]): ChecklistItem[] {
  return items.slice().sort((left, right) => {
    if (left.done !== right.done) return left.done ? 1 : -1
    if (left.priority !== right.priority) return left.priority - right.priority
    return left.label.localeCompare(right.label, 'zh-Hant')
  })
}

export function isWigTask(item: ChecklistItem): boolean {
  return item.listType === 'handmade' && item.category === 'wig'
}

export function characterLabel(character: Pick<Character, 'name' | 'version'>): string {
  const version = character.version.trim()
  return version ? `${character.name} · ${version}` : character.name
}

export function characterName(characters: Character[], id: string | null): string {
  if (!id) return '未連結角色'
  const character = characters.find((item) => item.id === id)
  return character ? characterLabel(character) : '未連結角色'
}

export function sortedCharacters(characters: Character[]): Character[] {
  return characters.slice().sort((left, right) => characterLabel(left).localeCompare(characterLabel(right), 'zh-Hant'))
}

/** Characters a 出 post 清單 row may newly link: 已出待出片 only, plus the card already on this post. */
export function charactersForPostLink(characters: Character[], currentCharacterId: string | null = null): Character[] {
  return sortedCharacters(
    characters.filter((character) => character.status === 'cosplayed' || character.id === currentCharacterId),
  )
}

function statusRank(status: Character['status']): number {
  const index = CHARACTER_STATUSES.findIndex((item) => item.id === status)
  return index === -1 ? CHARACTER_STATUSES.length : index
}

export function directoryCharacters(characters: Character[]): Character[] {
  return characters.slice().sort((left, right) => {
    const byStatus = statusRank(left.status) - statusRank(right.status)
    if (byStatus !== 0) return byStatus
    return compareCharactersByPlan(left, right)
  })
}

export function directoryForStatus(
  characters: Character[],
  status: Character['status'],
  year: 'all' | 'unset' | string,
): Character[] {
  return directoryCharacters(
    characters.filter((character) => character.status === status && matchesPlanYear(character, year)),
  )
}

export type CharacterScope = Character['status'] | 'all'

/** Characters for the card grid and 角色名單: status (or every status), year, and the capsules. */
export function listedCharacters(
  characters: Character[],
  items: ChecklistItem[],
  scope: CharacterScope,
  year: 'all' | 'unset' | string,
  filters: CharacterFilters,
): Character[] {
  return characters
    .filter(
      (character) =>
        (scope === 'all' || character.status === scope) &&
        matchesPlanYear(character, year) &&
        matchesCharacterFilters(character, items, filters),
    )
    .sort(compareCharactersByPlan)
}

export function groupCharactersByStatus(
  characters: Character[],
): { status: Character['status']; characters: Character[] }[] {
  return CHARACTER_STATUSES.map((item) => ({
    status: item.id,
    characters: characters.filter((character) => character.status === item.id).sort(compareCharactersByPlan),
  }))
}

export function matchesDirectoryQuery(
  character: Pick<Character, 'name' | 'version' | 'status' | 'planYear' | 'expectedMonth'> & { planDay?: string },
  query: string,
): boolean {
  const needle = query.trim().toLocaleLowerCase('zh-Hant')
  if (!needle) return true
  const status = CHARACTER_STATUSES.find((item) => item.id === character.status)
  const haystack = `${character.name} ${character.version} ${status?.label ?? ''} ${status?.hint ?? ''} ${planWhenLabel(character)}`.toLocaleLowerCase(
    'zh-Hant',
  )
  return haystack.includes(needle)
}

export function assetsForCharacter(assets: IgAsset[], characterId: string): IgAsset[] {
  return assets.filter((asset) => asset.characterId === characterId)
}

export interface UpcomingRole {
  characterId: string
  name: string
  eventDate: string
  days: number
}

/** 今日, or 還有 N 日. Only used for a complete card date that is today or later. */
export function appearanceCountdown(days: number): string {
  if (days <= 0) return '今日'
  return `還有 ${days} 日`
}

/**
 * 即將出角 comes only from character cards with a real year, month, and day.
 * Today and future dates in Asia/Hong_Kong, soonest first. Past dates stay off the board.
 */
export function upcomingRoles(characters: Character[], today: string): UpcomingRole[] {
  const roles: UpcomingRole[] = []
  for (const character of characters) {
    const eventDate = planDate(character)
    if (!eventDate || eventDate < today) continue
    roles.push({
      characterId: character.id,
      name: characterLabel(character),
      eventDate,
      days: diffDays(today, eventDate),
    })
  }
  return roles.sort(
    (left, right) =>
      left.eventDate.localeCompare(right.eventDate) ||
      left.name.localeCompare(right.name, 'zh-Hant') ||
      left.characterId.localeCompare(right.characterId),
  )
}

/**
 * Manual appearance rows that are not the same character and the same complete card date.
 * Matching rows stay in the backup and are not shown, so the card date is the only board entry.
 * Unmatched rows are kept for the user to delete herself.
 */
export function residualAppearances(items: Appearance[], characters: Character[]): Appearance[] {
  return items
    .filter((item) => {
      if (!item.characterId) return true
      const character = characters.find((row) => row.id === item.characterId)
      const date = character ? planDate(character) : null
      return date !== item.eventDate
    })
    .sort((left, right) => left.eventDate.localeCompare(right.eventDate) || left.title.localeCompare(right.title, 'zh-Hant'))
}

export function upcomingAppearances(items: Appearance[], today: string): Appearance[] {
  return items
    .filter((item) => item.eventDate >= today)
    .sort((left, right) => left.eventDate.localeCompare(right.eventDate) || left.title.localeCompare(right.title, 'zh-Hant'))
}

export function pastAppearances(items: Appearance[], today: string): Appearance[] {
  return items
    .filter((item) => item.eventDate < today)
    .sort((left, right) => right.eventDate.localeCompare(left.eventDate))
}

export function upsertInData(data: AppData, key: DataKey, row: { id: string }): AppData {
  switch (key) {
    case 'characters':
      return { ...data, characters: upsertRow(data.characters, row as Character) }
    case 'checklistItems':
      return { ...data, checklistItems: upsertRow(data.checklistItems, row as ChecklistItem) }
    case 'igPosts':
      return { ...data, igPosts: upsertRow(data.igPosts, row as IgPost) }
    case 'igAssets':
      return { ...data, igAssets: upsertRow(data.igAssets, row as IgAsset) }
    case 'lenses':
      return { ...data, lenses: upsertRow(data.lenses, row as Lens) }
    case 'lensPhotos':
      return { ...data, lensPhotos: upsertRow(data.lensPhotos, row as LensPhoto) }
    case 'characterPhotos':
      return { ...data, characterPhotos: upsertRow(data.characterPhotos, row as CharacterPhoto) }
    case 'appearances':
      return { ...data, appearances: upsertRow(data.appearances, row as Appearance) }
    case 'goals':
      return { ...data, goals: upsertRow(data.goals, row as Goal) }
    default:
      return data
  }
}

export function deleteInData(data: AppData, key: DataKey, id: string): AppData {
  switch (key) {
    case 'characters':
      return withoutCharacter(data, id)
    case 'igPosts':
      return withoutPost(data, id)
    case 'checklistItems':
      return { ...data, checklistItems: data.checklistItems.filter((item) => item.id !== id) }
    case 'igAssets':
      return { ...data, igAssets: data.igAssets.filter((item) => item.id !== id) }
    case 'lenses':
      return {
        ...data,
        lenses: data.lenses.filter((item) => item.id !== id),
        lensPhotos: data.lensPhotos.filter((item) => item.lensId !== id),
      }
    case 'lensPhotos':
      return { ...data, lensPhotos: data.lensPhotos.filter((item) => item.id !== id) }
    case 'characterPhotos':
      return { ...data, characterPhotos: data.characterPhotos.filter((item) => item.id !== id) }
    case 'appearances':
      return { ...data, appearances: data.appearances.filter((item) => item.id !== id) }
    case 'goals':
      return { ...data, goals: data.goals.filter((item) => item.id !== id) }
    default:
      return data
  }
}
