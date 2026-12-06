import type {
  Appearance,
  Character,
  CharacterPhoto,
  ChecklistItem,
  ContentType,
  Goal,
  IgAsset,
  IgPost,
  Lens,
  LensCondition,
  LensPhoto,
  ReminderPrefs,
} from '../types'
import { DEFAULT_REMINDER_PREFS } from './constants'
import { CONTENT_TYPE_IDS } from './constants'
import { normalizeDriveUrl, normalizePlanDay, normalizeScheduleMonth } from './dates'
import { isPlanYear, resolvePlanYear } from './domain'

export type DbRow = Record<string, unknown>

export const DB_TABLE = {
  characters: 'characters',
  checklistItems: 'checklist_items',
  igPosts: 'ig_posts',
  igAssets: 'ig_assets',
  lenses: 'lenses',
  lensPhotos: 'lens_photos',
  characterPhotos: 'character_photos',
  appearances: 'appearances',
  goals: 'goals',
} as const

export type TableKey = keyof typeof DB_TABLE

const TABLE_BY_NAME: Record<string, TableKey> = {
  characters: 'characters',
  checklist_items: 'checklistItems',
  ig_posts: 'igPosts',
  ig_assets: 'igAssets',
  lenses: 'lenses',
  lens_photos: 'lensPhotos',
  character_photos: 'characterPhotos',
  appearances: 'appearances',
  goals: 'goals',
}

export function tableKeyFromName(name: string): TableKey | null {
  return TABLE_BY_NAME[name] ?? null
}

function text(row: DbRow, key: string): string {
  const value = row[key]
  return typeof value === 'string' ? value : ''
}

function dateOnly(row: DbRow, key: string): string {
  const value = text(row, key)
  return value ? value.slice(0, 10) : ''
}

function nullable(value: string): string | null {
  return value ? value : null
}

export function characterFromDb(row: DbRow): Character {
  return {
    id: text(row, 'id'),
    name: text(row, 'name'),
    series: text(row, 'series'),
    version: text(row, 'version'),
    gender: row.gender === 'male' ? 'male' : 'female',
    status:
      row.status === 'preparing' || row.status === 'cosplayed' || row.status === 'archived' || row.status === 'wishlist'
        ? row.status
        : 'wishlist',
    expectedMonth: text(row, 'expected_month'),
    planYear: resolvePlanYear(row.plan_year, text(row, 'expected_month')),
    planDay: planDayFromDb(row.plan_day, resolvePlanYear(row.plan_year, text(row, 'expected_month')), text(row, 'expected_month')),
    driveUrl: driveUrlFromDb(row.drive_url),
    venue: text(row, 'venue'),
    isCollab: row.is_collab === true,
    createdAt: text(row, 'created_at'),
    updatedAt: text(row, 'updated_at'),
  }
}

export function characterToDb(row: Character, userId: string): DbRow {
  return {
    id: row.id,
    user_id: userId,
    name: row.name,
    series: row.series,
    version: row.version,
    gender: row.gender,
    status: row.status,
    expected_month: nullable(row.expectedMonth),
    plan_year: isPlanYear(row.planYear) ? row.planYear : '',
    plan_day: planDayToDb(row),
    drive_url: driveUrlToDb(row.driveUrl),
    venue: row.venue,
    is_collab: row.isCollab,
    created_at: row.createdAt,
    updated_at: row.updatedAt,
  }
}

export function checklistFromDb(row: DbRow): ChecklistItem {
  return {
    id: text(row, 'id'),
    characterId: text(row, 'character_id') || null,
    listType: row.list_type === 'handmade' ? 'handmade' : row.list_type === 'publish' ? 'publish' : 'shopping',
    category: text(row, 'category'),
    label: text(row, 'label'),
    done: row.done === true,
    scheduleMonth: text(row, 'schedule_month'),
    priority: typeof row.priority === 'number' ? row.priority : 2,
    sortOrder: typeof row.sort_order === 'number' ? row.sort_order : 0,
    createdAt: text(row, 'created_at'),
    updatedAt: text(row, 'updated_at'),
  }
}

export function checklistToDb(row: ChecklistItem, userId: string): DbRow {
  return {
    id: row.id,
    user_id: userId,
    character_id: row.characterId,
    list_type: row.listType,
    category: row.category,
    label: row.label,
    done: row.done,
    schedule_month: row.listType === 'handmade' ? normalizeScheduleMonth(row.scheduleMonth) : null,
    priority: row.priority,
    sort_order: row.sortOrder,
    created_at: row.createdAt,
    updated_at: row.updatedAt,
  }
}

export function postFromDb(row: DbRow): IgPost {
  const types = Array.isArray(row.content_types)
    ? row.content_types.filter((item): item is ContentType => CONTENT_TYPE_IDS.includes(item as ContentType))
    : []
  const status =
    row.status === 'editing' || row.status === 'draft' || row.status === 'published' || row.status === 'unshot'
      ? row.status
      : 'unshot'
  return {
    id: text(row, 'id'),
    characterId: text(row, 'character_id') || null,
    title: text(row, 'title'),
    status,
    contentTypes: types,
    caption: text(row, 'caption'),
    publishedOn: dateOnly(row, 'published_on'),
    createdAt: text(row, 'created_at'),
    updatedAt: text(row, 'updated_at'),
  }
}

export function postToDb(row: IgPost, userId: string): DbRow {
  return {
    id: row.id,
    user_id: userId,
    character_id: row.characterId,
    title: row.title,
    status: row.status,
    content_types: row.contentTypes,
    caption: row.caption,
    published_on: nullable(row.publishedOn),
    created_at: row.createdAt,
    updated_at: row.updatedAt,
  }
}

export function assetFromDb(row: DbRow): IgAsset {
  return {
    id: text(row, 'id'),
    characterId: text(row, 'character_id') || null,
    igPostId: text(row, 'ig_post_id') || null,
    label: text(row, 'label'),
    url: text(row, 'url'),
    storagePath: text(row, 'storage_path'),
    createdAt: text(row, 'created_at'),
    updatedAt: text(row, 'updated_at'),
  }
}

export function assetToDb(row: IgAsset, userId: string): DbRow {
  return {
    id: row.id,
    user_id: userId,
    character_id: row.characterId,
    ig_post_id: row.igPostId,
    label: row.label,
    url: row.url,
    storage_path: nullable(row.storagePath),
    created_at: row.createdAt,
    updated_at: row.updatedAt,
  }
}

const LENS_CONDITIONS = new Set<LensCondition>(['ok', 'low_solution', 'dried', 'retired'])

export function lensCondition(value: unknown): LensCondition {
  return LENS_CONDITIONS.has(value as LensCondition) ? (value as LensCondition) : 'ok'
}

export function lensFromDb(row: DbRow): Lens {
  return {
    id: text(row, 'id'),
    colour: text(row, 'colour'),
    cycleDays: typeof row.cycle_days === 'number' ? row.cycle_days : 30,
    openedOn: dateOnly(row, 'opened_on'),
    notes: text(row, 'notes'),
    condition: lensCondition(row.condition),
    lastCheckedOn: dateOnly(row, 'last_checked_on'),
    createdAt: text(row, 'created_at'),
    updatedAt: text(row, 'updated_at'),
  }
}

export function lensToDb(row: Lens, userId: string): DbRow {
  return {
    id: row.id,
    user_id: userId,
    colour: row.colour,
    cycle_days: row.cycleDays,
    opened_on: nullable(row.openedOn),
    notes: row.notes,
    condition: lensCondition(row.condition),
    last_checked_on: nullable(row.lastCheckedOn),
    created_at: row.createdAt,
    updated_at: row.updatedAt,
  }
}

export function lensPhotoFromDb(row: DbRow): LensPhoto {
  return {
    id: text(row, 'id'),
    lensId: text(row, 'lens_id'),
    label: text(row, 'label'),
    url: text(row, 'url'),
    storagePath: text(row, 'storage_path'),
    createdAt: text(row, 'created_at'),
    updatedAt: text(row, 'updated_at'),
  }
}

export function characterPhotoFromDb(row: DbRow): CharacterPhoto {
  return {
    id: text(row, 'id'),
    characterId: text(row, 'character_id'),
    label: text(row, 'label'),
    url: text(row, 'url'),
    storagePath: text(row, 'storage_path'),
    createdAt: text(row, 'created_at'),
    updatedAt: text(row, 'updated_at'),
  }
}

export function characterPhotoToDb(row: CharacterPhoto, userId: string): DbRow {
  return {
    id: row.id,
    user_id: userId,
    character_id: row.characterId,
    label: row.label,
    url: row.url,
    storage_path: nullable(row.storagePath),
    created_at: row.createdAt,
    updated_at: row.updatedAt,
  }
}

function planDayFromDb(value: unknown, planYear: string, expectedMonth: string): string {
  if (value === null || value === undefined || value === '') return ''
  const raw = typeof value === 'number' && Number.isInteger(value) ? String(value) : typeof value === 'string' ? value.trim() : ''
  if (!raw) return ''
  try {
    return normalizePlanDay(raw, planYear, expectedMonth)
  } catch {
    return ''
  }
}

function planDayToDb(row: Pick<Character, 'planYear' | 'expectedMonth' | 'planDay'>): number | null {
  try {
    const day = normalizePlanDay(row.planDay, row.planYear, row.expectedMonth)
    return day ? Number(day) : null
  } catch {
    return null
  }
}

function driveUrlFromDb(value: unknown): string {
  if (typeof value !== 'string' || !value.trim()) return ''
  try {
    return normalizeDriveUrl(value)
  } catch {
    return ''
  }
}

function driveUrlToDb(value: string): string {
  try {
    return normalizeDriveUrl(value)
  } catch {
    return ''
  }
}

export function lensPhotoToDb(row: LensPhoto, userId: string): DbRow {
  return {
    id: row.id,
    user_id: userId,
    lens_id: row.lensId,
    label: row.label,
    url: row.url,
    storage_path: nullable(row.storagePath),
    created_at: row.createdAt,
    updated_at: row.updatedAt,
  }
}

export function reminderPrefsFromDb(row: DbRow | null | undefined): ReminderPrefs {
  if (!row) return { ...DEFAULT_REMINDER_PREFS }
  return {
    lensExpiry: row.lens_expiry !== false,
    appearance: row.appearance !== false,
    wig: row.wig !== false,
    lensCheck: row.lens_check !== false,
  }
}

export function reminderPrefsToDb(prefs: ReminderPrefs, userId: string): DbRow {
  return {
    user_id: userId,
    lens_expiry: prefs.lensExpiry,
    appearance: prefs.appearance,
    wig: prefs.wig,
    lens_check: prefs.lensCheck,
  }
}

export function appearanceFromDb(row: DbRow): Appearance {
  return {
    id: text(row, 'id'),
    characterId: text(row, 'character_id') || null,
    title: text(row, 'title'),
    eventDate: dateOnly(row, 'event_date'),
    venue: text(row, 'venue'),
    notes: text(row, 'notes'),
    createdAt: text(row, 'created_at'),
    updatedAt: text(row, 'updated_at'),
  }
}

export function appearanceToDb(row: Appearance, userId: string): DbRow {
  return {
    id: row.id,
    user_id: userId,
    character_id: row.characterId,
    title: row.title,
    event_date: row.eventDate,
    venue: row.venue,
    notes: row.notes,
    created_at: row.createdAt,
    updated_at: row.updatedAt,
  }
}

export function goalFromDb(row: DbRow): Goal {
  return {
    id: text(row, 'id'),
    year: typeof row.year === 'number' ? row.year : Number(row.year),
    igTarget: typeof row.ig_target === 'number' ? row.ig_target : Number(row.ig_target),
    createdAt: text(row, 'created_at'),
    updatedAt: text(row, 'updated_at'),
  }
}

export function goalToDb(row: Goal, userId: string): DbRow {
  return {
    id: row.id,
    user_id: userId,
    year: row.year,
    ig_target: row.igTarget,
    created_at: row.createdAt,
    updated_at: row.updatedAt,
  }
}
