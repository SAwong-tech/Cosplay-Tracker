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
