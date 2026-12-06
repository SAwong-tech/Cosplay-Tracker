import { DRIVE_URL_ERROR, PLAN_DAY_ERROR, SCHEDULE_MONTH_ERROR } from './dates'

export function describeError(error: unknown, fallback = '同步未完成。'): string {
  const message = readMessage(error)
  const detail = errorText(error)
  if (/checklist_items_shape_chk/.test(detail)) return SCHEDULE_MONTH_ERROR
  if (/characters_plan_day_chk/.test(detail)) return PLAN_DAY_ERROR
  if (/characters_drive_url_chk/.test(detail)) return DRIVE_URL_ERROR
  if (/invalid login credentials/i.test(message)) return '電郵或密碼不正確。'
  if (/email not confirmed/i.test(message)) return '請先到信箱確認電郵，然後再登入。'
  if (/already registered|already been registered/i.test(message)) return '此電郵已註冊，請直接登入。'
  if (/user already exists/i.test(message)) return '此電郵已註冊，請直接登入。'
  if (/permission denied|42501|row-level security|new row violates/i.test(message)) {
    return `沒有權限寫入這筆資料。請確認已登入，且已執行資料庫 migration。${message}`
  }
  if (/does not exist|PGRST205|schema cache|Could not find the table/i.test(message)) {
    return `雲端資料表尚未就緒。請在 Supabase 執行 supabase/migrations 裡的 SQL。${message}`
  }
  return message || fallback
}

export function isMissingRelation(error: unknown): boolean {
  const message = readMessage(error)
  const code = typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : ''
  return code === 'PGRST205' || code === '42P01' || /could not find the table|schema cache/i.test(message)
}

function readMessage(error: unknown): string {
  if (error instanceof Error) return error.message
  if (typeof error === 'object' && error !== null && 'message' in error && typeof error.message === 'string') {
    return error.message
  }
  return ''
}

function errorText(error: unknown): string {
  const message = readMessage(error)
  if (typeof error !== 'object' || error === null) return message
  const details = 'details' in error && typeof error.details === 'string' ? error.details : ''
  const hint = 'hint' in error && typeof error.hint === 'string' ? error.hint : ''
  return `${message}\n${details}\n${hint}`
}
