import type { CharacterStatus, ContentType, LensCondition, ShoppingCategory } from '../types'

export const STORAGE_BUCKET = 'ig-assets'
export const LENS_BUCKET = 'lens-photos'
export const CHARACTER_BUCKET = 'character-photos'
export const DATA_KEY = 'ccs-data-v1'
export const SETTINGS_KEY = 'ccs-settings-v1'
export const REMINDER_PREFS_KEY = 'ccs-reminder-prefs-v1'
export const VAPID_PUBLIC_KEY = 'ccs-vapid-public-v1'
export const DEFAULT_IG_TARGET = 80

export const TABS = [
  { id: 'dashboard', short: '總覽', label: '總覽儀表板' },
  { id: 'characters', short: '角色', label: '角色管理中心' },
  { id: 'ig', short: 'IG', label: '出 post 清單' },
  { id: 'gear', short: '管家', label: '美瞳與假髮管家' },
] as const

export const CHARACTER_STATUSES: { id: CharacterStatus; label: string; hint: string }[] = [
  { id: 'wishlist', label: '靈感池', hint: 'Wishlist' },
  { id: 'preparing', label: '籌備中', hint: 'Preparing' },
  { id: 'cosplayed', label: '已出待出片', hint: 'Cosplayed' },
  { id: 'archived', label: '已完結', hint: 'Archived' },
]

export const GENDERS = [
  { id: 'female' as const, label: 'Female' },
  { id: 'male' as const, label: 'Male' },
]

export const VERSION_SUGGESTIONS = ['私服', '古風', '性轉']

export const PLAN_MONTHS = Array.from({ length: 12 }, (_, index) => {
  const id = String(index + 1).padStart(2, '0')
  return { id, label: `${index + 1}月` }
})

export const SHOPPING_CATEGORIES: { id: ShoppingCategory; label: string }[] = [
  { id: 'costume', label: '服裝' },
  { id: 'wig', label: '假髮' },
  { id: 'shoes', label: '鞋' },
  { id: 'socks', label: '襪' },
  { id: 'props', label: '道具' },
]

export const HANDMADE_CATEGORIES = [
  { id: 'craft' as const, label: '手作' },
  { id: 'wig' as const, label: '整毛' },
]

export const PRIORITIES = [
  { id: 1, label: '高' },
  { id: 2, label: '中' },
  { id: 3, label: '低' },
]

export const POST_LIST_STATES = [
  { id: 'unpublished' as const, label: '未發佈' },
  { id: 'published' as const, label: '✅ 已發佈' },
]

export const CONTENT_TYPES: { id: ContentType; label: string }[] = [
  { id: 'pics', label: 'Pics' },
  { id: 'reel', label: 'Reel' },
  { id: 'dance', label: 'Dance' },
  { id: 'makeup', label: '妝轉' },
  { id: 'recreate', label: '仿拍' },
  { id: 'vlog', label: 'Vlog' },
  { id: 'cp', label: 'CP' },
  { id: 'daynight', label: 'Day/Night' },
]

export const LENS_CYCLES = [
  { days: 1, label: '日拋' },
  { days: 14, label: '雙週拋' },
  { days: 30, label: '月拋' },
  { days: 90, label: '季拋' },
  { days: 180, label: '半年拋' },
  { days: 365, label: '年拋' },
]

export const LENS_CONDITIONS: { id: LensCondition; label: string }[] = [
  { id: 'ok', label: '正常' },
  { id: 'low_solution', label: '護理液不足' },
  { id: 'dried', label: '已乾涸' },
  { id: 'retired', label: '已棄用' },
]

export const DEFAULT_REMINDER_PREFS = {
  lensExpiry: true,
  appearance: true,
  wig: true,
  lensCheck: true,
} as const

export const CONTENT_TYPE_IDS = CONTENT_TYPES.map((item) => item.id)

export function shoppingLabel(category: string): string {
  return SHOPPING_CATEGORIES.find((item) => item.id === category)?.label ?? category
}

export function handmadeLabel(category: string): string {
  return HANDMADE_CATEGORIES.find((item) => item.id === category)?.label ?? category
}

export function priorityLabel(priority: number): string {
  return PRIORITIES.find((item) => item.id === priority)?.label ?? '中'
}

export function cycleLabel(days: number): string {
  const found = LENS_CYCLES.find((item) => item.days === days)
  return found ? `${found.label} · ${days} 日` : `${days} 日`
}

export function conditionLabel(condition: string): string {
  return LENS_CONDITIONS.find((item) => item.id === condition)?.label ?? '正常'
}

export function contentLabel(id: string): string {
  return CONTENT_TYPES.find((item) => item.id === id)?.label ?? id
}
