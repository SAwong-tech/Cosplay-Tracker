import { describe, expect, it } from 'vitest'
import {
  DRIVE_URL_ERROR,
  PLAN_DAY_ERROR,
  PLAN_DAY_MISMATCH_ERROR,
  PLAN_DAY_NEEDS_MONTH_ERROR,
  daysInMonth,
  monthControlValue,
  monthFieldValue,
  normalizeDriveUrl,
  normalizePlanDay,
  normalizeScheduleMonth,
  SCHEDULE_MONTH_ERROR,
} from './dates'

describe('schedule month normalization', () => {
  it('turns a full date, an unpadded month, and blank text into YYYY-MM or null', () => {
    expect(normalizeScheduleMonth('2026-12-06')).toBe('2026-12')
    expect(normalizeScheduleMonth(' 2026-6 ')).toBe('2026-06')
    expect(normalizeScheduleMonth('2026/12/6')).toBe('2026-12')
    expect(normalizeScheduleMonth('2026.01')).toBe('2026-01')
    expect(normalizeScheduleMonth('2026-12')).toBe('2026-12')
    expect(normalizeScheduleMonth('')).toBeNull()
    expect(normalizeScheduleMonth('   ')).toBeNull()
  })

  it('rejects a month that still cannot match the database check', () => {
    expect(() => normalizeScheduleMonth('下個月')).toThrow(SCHEDULE_MONTH_ERROR)
    expect(() => normalizeScheduleMonth('2026-13')).toThrow(SCHEDULE_MONTH_ERROR)
    expect(() => normalizeScheduleMonth('2026-00')).toThrow(SCHEDULE_MONTH_ERROR)
    expect(() => normalizeScheduleMonth('2026-12-32')).toThrow(SCHEDULE_MONTH_ERROR)
    expect(() => normalizeScheduleMonth('2026-12-06T18:23')).toThrow(SCHEDULE_MONTH_ERROR)
    expect(SCHEDULE_MONTH_ERROR).toBe('整毛月份要係 YYYY-MM（例如 2026-12），或者留空。')
    expect(SCHEDULE_MONTH_ERROR).not.toMatch(/checklist_items_shape_chk|23514|violates check constraint/)
  })

  it('rewrites a date from a month control and pads a month when the field is committed', () => {
    expect(monthControlValue('2026-12-06')).toBe('2026-12')
    expect(monthControlValue('2026/12/06')).toBe('2026-12')
    expect(monthControlValue('2026-6')).toBe('2026-6')
    expect(monthFieldValue('2026-6')).toBe('2026-06')
    expect(monthFieldValue('下個月')).toBe('下個月')
    expect(monthFieldValue('  ')).toBe('')
  })
})

describe('character day and Drive link', () => {
  it('keeps a blank day and normalizes a typed or pasted day', () => {
    expect(normalizePlanDay('', '2026', '2026-12')).toBe('')
    expect(normalizePlanDay('  ', '2026', '2026-12')).toBe('')
    expect(normalizePlanDay('5', '2026', '2026-12')).toBe('5')
    expect(normalizePlanDay('05', '2026', '2026-12')).toBe('5')
    expect(normalizePlanDay('5日', '2026', '2026-12')).toBe('5')
    expect(normalizePlanDay('１５', '2026', '2026-12')).toBe('15')
    expect(normalizePlanDay('2026-12-15', '2026', '2026-12')).toBe('15')
    expect(normalizePlanDay('2026/12/15', '2026', '2026-12')).toBe('15')
    expect(daysInMonth(2028, 2)).toBe(29)
    expect(daysInMonth(2026, 2)).toBe(28)
    expect(normalizePlanDay('29', '2028', '2028-02')).toBe('29')
  })

  it('rejects a day that month does not have, without mentioning Postgres', () => {
    expect(() => normalizePlanDay('31', '2026', '2026-02')).toThrow(PLAN_DAY_ERROR)
    expect(() => normalizePlanDay('29', '2026', '2026-02')).toThrow(PLAN_DAY_ERROR)
    expect(() => normalizePlanDay('0', '2026', '2026-12')).toThrow(PLAN_DAY_ERROR)
    expect(() => normalizePlanDay('32', '2026', '2026-12')).toThrow(PLAN_DAY_ERROR)
    expect(() => normalizePlanDay('下週', '2026', '2026-12')).toThrow(PLAN_DAY_ERROR)
    expect(() => normalizePlanDay('15', '', '')).toThrow(PLAN_DAY_NEEDS_MONTH_ERROR)
    expect(() => normalizePlanDay('2026-03-15', '2026', '2026-12')).toThrow(PLAN_DAY_MISMATCH_ERROR)
    expect(PLAN_DAY_ERROR).not.toMatch(/check constraint|23514|plan_day/)
  })

  it('accepts a Drive or Docs https link and rejects anything else', () => {
    expect(normalizeDriveUrl('')).toBe('')
    expect(normalizeDriveUrl('  https://drive.google.com/file/d/abc/view?usp=sharing  ')).toBe(
      'https://drive.google.com/file/d/abc/view?usp=sharing',
    )
    expect(normalizeDriveUrl('https://drive.google.com/drive/folders/folder-id')).toBe(
      'https://drive.google.com/drive/folders/folder-id',
    )
    expect(normalizeDriveUrl('https://docs.google.com/document/d/abc/edit')).toBe(
      'https://docs.google.com/document/d/abc/edit',
    )
    expect(normalizeDriveUrl('HTTPS://Drive.Google.com/file/d/abc')).toBe('https://drive.google.com/file/d/abc')
    expect(() => normalizeDriveUrl('https://example.com/file')).toThrow(DRIVE_URL_ERROR)
    expect(() => normalizeDriveUrl('http://drive.google.com/file/d/abc')).toThrow(DRIVE_URL_ERROR)
    expect(() => normalizeDriveUrl('https://drive.google.com')).toThrow(DRIVE_URL_ERROR)
    expect(() => normalizeDriveUrl('not a link')).toThrow(DRIVE_URL_ERROR)
    expect(DRIVE_URL_ERROR).not.toMatch(/check constraint|drive_url/)
  })
})
