export type Gender = 'female' | 'male'

export type CharacterStatus = 'wishlist' | 'preparing' | 'cosplayed' | 'archived'

export type ListType = 'shopping' | 'handmade' | 'publish'

export type ShoppingCategory = 'costume' | 'wig' | 'shoes' | 'socks' | 'props'

export type HandmadeCategory = 'craft' | 'wig'

export type PublishCategory = 'look'

export type IgStatus = 'unshot' | 'editing' | 'draft' | 'published'

export type ContentType = 'pics' | 'reel' | 'dance' | 'makeup' | 'recreate' | 'vlog' | 'cp' | 'daynight'

export interface Character {
  id: string
  name: string
  series: string
  version: string
  gender: Gender
  status: CharacterStatus
  expectedMonth: string
  planYear: string
  /** Empty until the calendar day is confirmed. Year and month stay without it. */
  planDay: string
  /** One https Google Drive or Docs link. Empty when unset. */
  driveUrl: string
  venue: string
  isCollab: boolean
  createdAt: string
  updatedAt: string
}

export interface ChecklistItem {
  id: string
  characterId: string | null
  listType: ListType
  category: string
  label: string
  done: boolean
  scheduleMonth: string
  priority: number
  sortOrder: number
  createdAt: string
  updatedAt: string
}

export interface IgPost {
  id: string
  characterId: string | null
  title: string
  status: IgStatus
  contentTypes: ContentType[]
  caption: string
  publishedOn: string
  createdAt: string
  updatedAt: string
}

export interface IgAsset {
  id: string
  characterId: string | null
  igPostId: string | null
  label: string
  url: string
  storagePath: string
  createdAt: string
  updatedAt: string
}

export type LensCondition = 'ok' | 'low_solution' | 'dried' | 'retired'

export interface Lens {
  id: string
  colour: string
  cycleDays: number
  openedOn: string
  notes: string
  condition: LensCondition
  lastCheckedOn: string
  createdAt: string
  updatedAt: string
}

export interface LensPhoto {
  id: string
  lensId: string
  label: string
  url: string
  storagePath: string
  createdAt: string
  updatedAt: string
}

export interface CharacterPhoto {
  id: string
  characterId: string
  label: string
  url: string
  storagePath: string
  createdAt: string
  updatedAt: string
}

export interface Appearance {
  id: string
  characterId: string | null
  title: string
  eventDate: string
  venue: string
  notes: string
  createdAt: string
  updatedAt: string
}

export interface Goal {
  id: string
  year: number
  igTarget: number
  createdAt: string
  updatedAt: string
}

export interface AppData {
  characters: Character[]
  checklistItems: ChecklistItem[]
  igPosts: IgPost[]
  igAssets: IgAsset[]
  lenses: Lens[]
  lensPhotos: LensPhoto[]
  characterPhotos: CharacterPhoto[]
  appearances: Appearance[]
  goals: Goal[]
}

export interface ReminderPrefs {
  lensExpiry: boolean
  appearance: boolean
  wig: boolean
  lensCheck: boolean
}

export interface ConnectionSettings {
  url: string
  anonKey: string
}

export interface CharacterDraft {
  name: string
  series: string
  version: string
  gender: Gender
  status: CharacterStatus
  expectedMonth: string
  planYear: string
  planDay: string
  driveUrl: string
  venue: string
  isCollab: boolean
}

export interface ChecklistDraft {
  characterId: string | null
  listType: ListType
  category: string
  label: string
  done: boolean
  scheduleMonth: string
  priority: number
}

export interface PostDraft {
  characterId: string | null
  title: string
  status: IgStatus
  contentTypes: ContentType[]
  caption: string
  publishedOn: string
}

export interface AssetDraft {
  characterId: string | null
  igPostId: string | null
  label: string
  url: string
  file?: File | null
}

export interface LensDraft {
  colour: string
  cycleDays: number
  openedOn: string
  notes: string
  condition: LensCondition
  lastCheckedOn: string
}

export interface LensPhotoDraft {
  lensId: string
  label: string
  url: string
  file?: File | null
}

export interface CharacterPhotoDraft {
  characterId: string
  label: string
  url: string
  file?: File | null
}

export interface AppearanceDraft {
  characterId: string | null
  title: string
  eventDate: string
  venue: string
  notes: string
}

export type TabId = 'dashboard' | 'characters' | 'ig' | 'gear' | 'settings'

export type ExpiryState = 'unopened' | 'ok' | 'soon' | 'expired'
