import { describe, expect, it } from 'vitest'
import { DRIVE_URL_ERROR, PLAN_DAY_ERROR, SCHEDULE_MONTH_ERROR } from './dates'
import { describeError } from './errors'

const postgres = 'new row for relation "checklist_items" violates check constraint "checklist_items_shape_chk"'

describe('checklist shape errors', () => {
  it('replaces the Postgres check text with a Hong Kong Chinese month error', () => {
    const postgrest = {
      code: '23514',
      message: postgres,
      details: 'Failing row contains (2026-12-06).',
      hint: null,
    }
    expect(describeError(postgrest)).toBe(SCHEDULE_MONTH_ERROR)
    expect(describeError(new Error(postgres))).toBe(SCHEDULE_MONTH_ERROR)
    expect(describeError(postgrest)).not.toMatch(/checklist_items_shape_chk|23514|Failing row/)
  })

  it('replaces character day and Drive check text with Hong Kong Chinese', () => {
    const day = 'new row for relation "characters" violates check constraint "characters_plan_day_chk"'
    const drive = 'new row for relation "characters" violates check constraint "characters_drive_url_chk"'
    expect(describeError({ code: '23514', message: day, details: 'Failing row contains (31).' })).toBe(PLAN_DAY_ERROR)
    expect(describeError({ code: '23514', message: drive, details: 'Failing row contains (notes).' })).toBe(DRIVE_URL_ERROR)
    expect(describeError(new Error(day))).not.toMatch(/characters_plan_day_chk|Failing row/)
    expect(describeError(new Error(drive))).not.toMatch(/characters_drive_url_chk|Failing row/)
  })

  it('leaves other check failures alone and passes the month error through', () => {
    const label = 'new row for relation "checklist_items" violates check constraint "checklist_items_label_len"'
    expect(describeError({ code: '23514', message: label })).toBe(label)
    const security = 'new row violates row-level security policy'
    expect(describeError(new Error(security))).toContain('沒有權限')
    expect(describeError(new Error(security))).not.toBe(SCHEDULE_MONTH_ERROR)
    expect(describeError(new Error(SCHEDULE_MONTH_ERROR))).toBe(SCHEDULE_MONTH_ERROR)
  })
})
