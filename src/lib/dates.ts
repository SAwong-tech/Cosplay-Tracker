import type { ExpiryState, Lens } from '../types'
import { LENS_CYCLES } from './constants'

export function hkDate(date = new Date()): string {
  if (Number.isNaN(date.getTime())) return ''
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Hong_Kong',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const read = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? ''
  return `${read('year')}-${read('month')}-${read('day')}`
}

export function hkYear(date = new Date()): number {
  const day = hkDate(date)
  return day ? Number(day.slice(0, 4)) : new Date().getFullYear()
}

export function hkMonth(date = new Date()): string {
  return hkDate(date).slice(0, 7)
}

/** Shown when a handmade month cannot be stored as null or YYYY-MM. */
export const SCHEDULE_MONTH_ERROR = '整毛月份要係 YYYY-MM（例如 2026-12），或者留空。'

const SCHEDULE_MONTH_PATTERN = /^(\d{4})[-/.](\d{1,2})(?:[-/.](\d{1,2}))?$/

/**
 * checklist_items.schedule_month allows null or YYYY-MM.
 * Trim, blank → null, YYYY-MM-DD or an unpadded month → YYYY-MM.
 * Anything else throws SCHEDULE_MONTH_ERROR instead of reaching Postgres.
 */
export function normalizeScheduleMonth(value: string): string | null {
  const trimmed = value.trim()
  if (!trimmed) return null
  const match = SCHEDULE_MONTH_PATTERN.exec(trimmed)
  if (!match) throw new Error(SCHEDULE_MONTH_ERROR)
  const month = Number(match[2])
  if (month < 1 || month > 12) throw new Error(SCHEDULE_MONTH_ERROR)
  if (match[3] !== undefined) {
    const day = Number(match[3])
    if (day < 1 || day > 31) throw new Error(SCHEDULE_MONTH_ERROR)
  }
  return `${match[1]}-${String(month).padStart(2, '0')}`
}

/** A month control sometimes yields a full date. Rewrite only that, so partial typing still works. */
export function monthControlValue(value: string): string {
  const trimmed = value.trim()
  if (!/^\d{4}[-/.]\d{1,2}[-/.]\d{1,2}$/.test(trimmed)) return value
  try {
    return normalizeScheduleMonth(trimmed) ?? ''
  } catch {
    return value
  }
}

/** Commit a month field: valid text becomes YYYY-MM, blank becomes empty, invalid text stays. */
export function monthFieldValue(value: string): string {
  try {
    return normalizeScheduleMonth(value) ?? ''
  } catch {
    return value
  }
}

export function dayOfMonth(isoDate: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate)
  if (!match) return 0
  return Number(match[3])
}

export function addDays(isoDate: string, days: number): string {
  const start = Date.parse(`${isoDate}T00:00:00Z`)
  if (Number.isNaN(start)) return ''
  return new Date(start + days * 86_400_000).toISOString().slice(0, 10)
}

export function diffDays(fromIso: string, toIso: string): number {
  const start = Date.parse(`${fromIso}T00:00:00Z`)
  const end = Date.parse(`${toIso}T00:00:00Z`)
  if (Number.isNaN(start) || Number.isNaN(end)) return 0
  return Math.round((end - start) / 86_400_000)
}

export function shiftMonth(yearMonth: string, delta: number): string {
  const match = /^(\d{4})-(\d{2})$/.exec(yearMonth)
  if (!match) return yearMonth
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1 + delta, 1))
  const year = date.getUTCFullYear()
  const month = String(date.getUTCMonth() + 1).padStart(2, '0')
  return `${year}-${month}`
}

export function formatDisplayDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate)
  if (!match) return isoDate
  return `${match[1]}年${Number(match[2])}月${Number(match[3])}日`
}

export function formatDisplayMonth(yearMonth: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(yearMonth)
  if (!match) return yearMonth
  return `${match[1]}年${Number(match[2])}月`
}

export function lensExpiry(lens: Pick<Lens, 'openedOn' | 'cycleDays'>): string | null {
  if (!lens.openedOn || lens.cycleDays <= 0) return null
  const expiry = addDays(lens.openedOn, lens.cycleDays)
  return expiry || null
}

export function expiryState(expiry: string | null, today: string): ExpiryState {
  if (!expiry) return 'unopened'
  const days = diffDays(today, expiry)
  if (days < 0) return 'expired'
  if (days <= 30) return 'soon'
  return 'ok'
}

export function countdownLabel(expiry: string | null, today: string): string {
  if (!expiry) return '未開封'
  const days = diffDays(today, expiry)
  if (days < 0) return `已過期 ${Math.abs(days)} 日`
  if (days === 0) return '今日到期'
  return `尚餘 ${days} 日`
}

export function knownCycle(days: number): boolean {
  return LENS_CYCLES.some((item) => item.days === days)
}

/** Shown instead of a Postgres check when a character day cannot exist in that month. */
export const PLAN_DAY_ERROR = '日期唔正確。請檢查呢個月有幾多日（例如 2 月冇 31 日）。'

/** A day needs a year and a month. Leaving it blank is allowed. */
export const PLAN_DAY_NEEDS_MONTH_ERROR = '請先揀年份同月份，先至可以填日子。'

/** A pasted full date has to match the year and month already chosen. */
export const PLAN_DAY_MISMATCH_ERROR = '日子要同已選嘅年份月份一致，或者留空。'

/** A character card stores one Drive or Docs https link, or nothing. */
export const DRIVE_URL_ERROR = '請貼上 Google Drive 或 Google 文件嘅 https 連結。'

const PLAN_YEAR_PATTERN = /^(?:200\d|20[1-9]\d|2100)$/
const PLAN_MONTH_PATTERN = /^(\d{4})-(0[1-9]|1[0-2])$/

function asciiDigits(value: string): string {
  return value.replace(/[０-９]/g, (digit) => String.fromCharCode(digit.charCodeAt(0) - 0xff10 + 0x30))
}

/** Last calendar day of a month. Month is 1–12. Leap years follow the Gregorian rule. */
export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate()
}

/**
 * Commit a character day.
 * Blank stays blank. "5", "05", and "5日" become "5".
 * A pasted YYYY-MM-DD is accepted only when it matches the chosen year and month.
 * Invalid calendar days throw a Hong Kong Chinese error and do not clear the year or month.
 */
export function normalizePlanDay(value: string, planYear: string, expectedMonth: string): string {
  const trimmed = asciiDigits(value).trim().replace(/日$/u, '').trim()
  if (!trimmed) return ''
  const full = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(trimmed)
  let dayText = trimmed
  if (full) {
    const year = full[1] ?? ''
    const month = String(Number(full[2])).padStart(2, '0')
    const chosen = PLAN_MONTH_PATTERN.exec(expectedMonth.trim())
    if (!PLAN_YEAR_PATTERN.test(planYear) || !chosen || planYear !== chosen[1]) {
      throw new Error(PLAN_DAY_NEEDS_MONTH_ERROR)
    }
    if (year !== planYear || month !== chosen[2]) throw new Error(PLAN_DAY_MISMATCH_ERROR)
    dayText = full[3] ?? ''
  }
  if (!/^\d{1,2}$/.test(dayText)) throw new Error(PLAN_DAY_ERROR)
  const chosenMonth = PLAN_MONTH_PATTERN.exec(expectedMonth.trim())
  if (!PLAN_YEAR_PATTERN.test(planYear) || !chosenMonth || chosenMonth[1] !== planYear) {
    throw new Error(PLAN_DAY_NEEDS_MONTH_ERROR)
  }
  const day = Number(dayText)
  const month = Number(chosenMonth[2])
  const year = Number(planYear)
  if (day < 1 || day > daysInMonth(year, month)) throw new Error(PLAN_DAY_ERROR)
  return String(day)
}

/** Blank is allowed. Anything else must be an https Drive or Docs link with a path. */
export function normalizeDriveUrl(value: string): string {
  const trimmed = value.trim()
  if (!trimmed) return ''
  if (/\s/u.test(trimmed) || trimmed.length > 2000) throw new Error(DRIVE_URL_ERROR)
  let url: URL
  try {
    url = new URL(trimmed)
  } catch {
    throw new Error(DRIVE_URL_ERROR)
  }
  if (url.protocol !== 'https:' || url.username || url.password) throw new Error(DRIVE_URL_ERROR)
  const host = url.hostname.toLowerCase()
  if (host !== 'drive.google.com' && host !== 'docs.google.com') throw new Error(DRIVE_URL_ERROR)
  if (!url.pathname || url.pathname === '/') throw new Error(DRIVE_URL_ERROR)
  const href = url.href
  if (href.length > 2000 || /\s/u.test(href)) throw new Error(DRIVE_URL_ERROR)
  return href
}
