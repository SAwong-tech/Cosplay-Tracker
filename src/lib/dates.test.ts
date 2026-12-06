import { describe, expect, it } from 'vitest'
import { SCHEDULE_MONTH_ERROR, monthControlValue, monthFieldValue, normalizeScheduleMonth } from './dates'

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
