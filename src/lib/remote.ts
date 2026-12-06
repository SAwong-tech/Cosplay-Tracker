import type { SupabaseClient } from '@supabase/supabase-js'
import type { AppData } from '../types'
import { deleteInData, emptyData, upsertInData, type DataKey } from './domain'
import {
  DB_TABLE,
  appearanceFromDb,
  appearanceToDb,
  assetFromDb,
  assetToDb,
  characterFromDb,
  characterPhotoFromDb,
  characterPhotoToDb,
  characterToDb,
  checklistFromDb,
  checklistToDb,
  goalFromDb,
  goalToDb,
  lensFromDb,
  lensPhotoFromDb,
  lensPhotoToDb,
  lensToDb,
  postFromDb,
  postToDb,
  tableKeyFromName,
  type DbRow,
  type TableKey,
} from './mappers'
import { isMissingRelation } from './errors'
import { CHARACTER_BUCKET, LENS_BUCKET } from './constants'

export interface RemoteChange {
  eventType: string
  new: DbRow
  old: DbRow
}

const ORDER: TableKey[] = ['characters', 'goals', 'lenses', 'lensPhotos', 'characterPhotos', 'appearances', 'igPosts', 'checklistItems', 'igAssets']

export async function fetchAll(client: SupabaseClient): Promise<AppData> {
  const [characters, checklistItems, igPosts, igAssets, lenses, lensPhotos, characterPhotos, appearances, goals] = await Promise.all([
    selectTable(client, 'characters'),
    selectTable(client, 'checklist_items'),
    selectTable(client, 'ig_posts'),
    selectTable(client, 'ig_assets'),
    selectTable(client, 'lenses'),
    selectTable(client, 'lens_photos', true),
    selectTable(client, 'character_photos', true),
    selectTable(client, 'appearances'),
    selectTable(client, 'goals'),
  ])
  return {
    characters: characters.map(characterFromDb).filter((row) => row.id && row.name),
    checklistItems: checklistItems.map(checklistFromDb).filter((row) => row.id && row.label),
    igPosts: igPosts.map(postFromDb).filter((row) => row.id && row.title),
    igAssets: igAssets.map(assetFromDb).filter((row) => row.id && (row.url || row.storagePath)),
    lenses: lenses.map(lensFromDb).filter((row) => row.id && row.colour),
    lensPhotos: lensPhotos.map(lensPhotoFromDb).filter((row) => row.id && row.lensId && (row.url || row.storagePath)),
    characterPhotos: characterPhotos.map(characterPhotoFromDb).filter((row) => row.id && row.characterId && (row.url || row.storagePath)),
    appearances: appearances.map(appearanceFromDb).filter((row) => row.id && row.title),
    goals: goals.map(goalFromDb).filter((row) => row.id && row.year),
  }
}

export async function clearRemote(client: SupabaseClient, userId: string): Promise<void> {
  await removeUserFolder(client, LENS_BUCKET, userId)
  await removeUserFolder(client, CHARACTER_BUCKET, userId)
  const tables = ['character_photos', 'lens_photos', 'ig_assets', 'ig_posts', 'checklist_items', 'appearances', 'lenses', 'goals', 'characters']
  for (const table of tables) {
    const { error } = await client.from(table).delete().eq('user_id', userId)
    if (error && !((table === 'lens_photos' || table === 'character_photos') && isMissingRelation(error))) throw error
  }
}

export async function pushAll(client: SupabaseClient, userId: string, data: AppData): Promise<void> {
  const goals = await alignGoalIds(client, userId, data.goals)
  const payload: AppData = { ...data, goals }
  for (const key of ORDER) {
    const rows = rowsToDb(key, payload, userId)
    for (let index = 0; index < rows.length; index += 100) {
      const chunk = rows.slice(index, index + 100)
      if (chunk.length === 0) continue
      const { error } = await client.from(DB_TABLE[key]).upsert(chunk)
      if (error) throw error
    }
  }
}

export async function alignGoalIds(
  client: SupabaseClient,
  userId: string,
  goals: AppData['goals'],
): Promise<AppData['goals']> {
  const { data, error } = await client.from('goals').select('id, year').eq('user_id', userId)
  if (error) throw error
  const byYear = new Map<number, string>()
  for (const row of data ?? []) {
    const record = row as DbRow
    byYear.set(Number(record.year), String(record.id))
  }
  return goals.map((goal) => ({ ...goal, id: byYear.get(goal.year) ?? goal.id }))
}

export function rowToDb(key: TableKey, row: { id: string }, userId: string): DbRow {
  switch (key) {
    case 'characters':
      return characterToDb(row as AppData['characters'][number], userId)
    case 'checklistItems':
      return checklistToDb(row as AppData['checklistItems'][number], userId)
    case 'igPosts':
      return postToDb(row as AppData['igPosts'][number], userId)
    case 'igAssets':
      return assetToDb(row as AppData['igAssets'][number], userId)
    case 'lenses':
      return lensToDb(row as AppData['lenses'][number], userId)
    case 'lensPhotos':
      return lensPhotoToDb(row as AppData['lensPhotos'][number], userId)
    case 'characterPhotos':
      return characterPhotoToDb(row as AppData['characterPhotos'][number], userId)
    case 'appearances':
      return appearanceToDb(row as AppData['appearances'][number], userId)
    case 'goals':
      return goalToDb(row as AppData['goals'][number], userId)
    default:
      return { id: row.id, user_id: userId }
  }
}

export function rowFromDb(key: DataKey, row: DbRow): { id: string } {
  switch (key) {
    case 'characters':
      return characterFromDb(row)
    case 'checklistItems':
      return checklistFromDb(row)
    case 'igPosts':
      return postFromDb(row)
    case 'igAssets':
      return assetFromDb(row)
    case 'lenses':
      return lensFromDb(row)
    case 'lensPhotos':
      return lensPhotoFromDb(row)
    case 'characterPhotos':
      return characterPhotoFromDb(row)
    case 'appearances':
      return appearanceFromDb(row)
    case 'goals':
      return goalFromDb(row)
    default:
      return { id: '' }
  }
}

export function applyRemoteChange(data: AppData, table: string, change: RemoteChange): AppData {
  const key = tableKeyFromName(table)
  if (!key) return data
  if (change.eventType === 'DELETE') {
    const id = typeof change.old.id === 'string' ? change.old.id : ''
    if (!id) return data
    return deleteInData(data, key, id)
  }
  const row = rowFromDb(key, change.new)
  if (!row.id) return data
  return upsertInData(data, key, row)
}

export function subscribeChanges(
  client: SupabaseClient,
  userId: string,
  onChange: (table: string, change: RemoteChange) => void,
  onNotice: (notice: string | null) => void,
): () => void {
  const channel = client.channel(`ccs-${userId}`)
  for (const table of [...Object.values(DB_TABLE), 'reminder_settings']) {
    channel.on(
      'postgres_changes',
      { event: '*', schema: 'public', table, filter: `user_id=eq.${userId}` },
      (payload) => {
        onChange(table, {
          eventType: payload.eventType,
          new: (payload.new ?? {}) as DbRow,
          old: (payload.old ?? {}) as DbRow,
        })
      },
    )
  }
  channel.subscribe((status) => {
    if (status === 'SUBSCRIBED') onNotice(null)
    if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
      onNotice('即時更新暫時連不上。這部裝置仍可讀寫；另一部裝置可能要重新整理才看得到最新內容。')
    }
  })
  return () => {
    void client.removeChannel(channel)
  }
}

export function blankData(): AppData {
  return emptyData()
}

async function selectTable(client: SupabaseClient, table: string, optional = false): Promise<DbRow[]> {
  const { data, error } = await client.from(table).select('*').limit(2000)
  if (error) {
    if (optional && isMissingRelation(error)) return []
    throw error
  }
  return (data ?? []) as DbRow[]
}

async function removeUserFolder(client: SupabaseClient, bucket: string, userId: string): Promise<void> {
  const { data, error } = await client.storage.from(bucket).list(userId, { limit: 1000 })
  if (error || !data || data.length === 0) return
  const paths = data.filter((item) => item.name).map((item) => `${userId}/${item.name}`)
  if (paths.length === 0) return
  await client.storage.from(bucket).remove(paths)
}

function rowsToDb(key: TableKey, data: AppData, userId: string): DbRow[] {
  switch (key) {
    case 'characters':
      return data.characters.map((row) => characterToDb(row, userId))
    case 'checklistItems':
      return data.checklistItems.map((row) => checklistToDb(row, userId))
    case 'igPosts':
      return data.igPosts.map((row) => postToDb(row, userId))
    case 'igAssets':
      return data.igAssets.map((row) => assetToDb(row, userId))
    case 'lenses':
      return data.lenses.map((row) => lensToDb(row, userId))
    case 'lensPhotos':
      return data.lensPhotos.map((row) => lensPhotoToDb(row, userId))
    case 'characterPhotos':
      return data.characterPhotos.map((row) => characterPhotoToDb(row, userId))
    case 'appearances':
      return data.appearances.map((row) => appearanceToDb(row, userId))
    case 'goals':
      return data.goals.map((row) => goalToDb(row, userId))
    default:
      return []
  }
}
