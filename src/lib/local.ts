import type { AppData, ConnectionSettings } from '../types'
import { parseBackup, serializeBackup } from './backup'
import { DATA_KEY, SETTINGS_KEY } from './constants'
import { emptyData } from './domain'

export function loadLocal(): AppData {
  try {
    const raw = localStorage.getItem(DATA_KEY)
    if (!raw) return emptyData()
    return parseBackup(raw)
  } catch {
    return emptyData()
  }
}

export function saveLocal(data: AppData): void {
  const payload = serializeBackup(data)
  try {
    localStorage.setItem(DATA_KEY, payload)
  } catch {
    throw new Error('本機空間不足，未能儲存。可先匯出備份，或改用較細的圖片連結。')
  }
}

export function loadSettings(): ConnectionSettings | null {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<ConnectionSettings>
    return {
      url: typeof parsed.url === 'string' ? parsed.url : '',
      anonKey: typeof parsed.anonKey === 'string' ? parsed.anonKey : '',
    }
  } catch {
    return null
  }
}

export function saveSettings(settings: ConnectionSettings): void {
  localStorage.setItem(
    SETTINGS_KEY,
    JSON.stringify({ url: settings.url.trim(), anonKey: settings.anonKey.trim() }),
  )
}

export function resolveInitialSettings(): ConnectionSettings {
  const saved = loadSettings()
  if (saved) return saved
  return {
    url: import.meta.env.VITE_SUPABASE_URL?.trim() ?? '',
    anonKey: import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ?? '',
  }
}
