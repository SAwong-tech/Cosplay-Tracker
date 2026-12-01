import type {
  AppData,
  Appearance,
  Character,
  ChecklistItem,
  Goal,
  IgAsset,
  IgPost,
  Lens,
  LensPhoto,
} from '../types'

export type DataKey = keyof AppData
import { CHARACTER_STATUSES, DEFAULT_IG_TARGET } from './constants'
import { hkDate, lensExpiry } from './dates'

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

function statusRank(status: Character['status']): number {
  const index = CHARACTER_STATUSES.findIndex((item) => item.id === status)
  return index === -1 ? CHARACTER_STATUSES.length : index
}

export function directoryCharacters(characters: Character[]): Character[] {
  return characters.slice().sort((left, right) => {
    const byStatus = statusRank(left.status) - statusRank(right.status)
    if (byStatus !== 0) return byStatus
    return characterLabel(left).localeCompare(characterLabel(right), 'zh-Hant')
  })
}

export function assetsForCharacter(assets: IgAsset[], characterId: string): IgAsset[] {
  return assets.filter((asset) => asset.characterId === characterId)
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
    case 'appearances':
      return { ...data, appearances: data.appearances.filter((item) => item.id !== id) }
    case 'goals':
      return { ...data, goals: data.goals.filter((item) => item.id !== id) }
    default:
      return data
  }
}
