import { describe, expect, it } from 'vitest'
import { SCHEDULE_MONTH_ERROR } from './dates'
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

  it('leaves other check failures alone and passes the month error through', () => {
    const label = 'new row for relation "checklist_items" violates check constraint "checklist_items_label_len"'
    expect(describeError({ code: '23514', message: label })).toBe(label)
    const security = 'new row violates row-level security policy'
    expect(describeError(new Error(security))).toContain('沒有權限')
    expect(describeError(new Error(security))).not.toBe(SCHEDULE_MONTH_ERROR)
    expect(describeError(new Error(SCHEDULE_MONTH_ERROR))).toBe(SCHEDULE_MONTH_ERROR)
  })
})
