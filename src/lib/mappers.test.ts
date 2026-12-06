import { describe, expect, it } from 'vitest'
import { SCHEDULE_MONTH_ERROR } from './dates'
import { characterFromDb, characterToDb, checklistFromDb, checklistToDb, postFromDb, postToDb } from './mappers'
import type { ChecklistItem, IgPost } from '../types'

const userId = '99999999-9999-7999-8999-999999999999'

function post(characterId: string | null): IgPost {
  return {
    id: 'bbbbbbbb-bbbb-7bbb-8bbb-bbbbbbbbbbbb',
    characterId,
    title: '合作相',
    status: 'published',
    contentTypes: ['pics'],
    caption: '',
    publishedOn: '2026-11-01',
    createdAt: '2026-11-01T00:00:00.000Z',
    updatedAt: '2026-11-01T00:00:00.000Z',
  }
}

describe('IG post character mapping', () => {
  it('round-trips a post that is not linked to a character', () => {
    const row = postToDb(post(null), userId)
    expect(row.character_id).toBeNull()
    expect(postFromDb(row).characterId).toBeNull()
    expect(postFromDb({ ...row, character_id: null }).characterId).toBeNull()
  })

  it('keeps a linked character id', () => {
    const characterId = 'aaaaaaaa-aaaa-7aaa-8aaa-aaaaaaaaaaaa'
    const row = postToDb(post(characterId), userId)
    expect(row.character_id).toBe(characterId)
    expect(postFromDb(row)).toMatchObject({ characterId, title: '合作相', status: 'published' })
  })
})

describe('character year mapping', () => {
  it('defaults a null plan year from the month and writes an explicit blank as 待定', () => {
    const derived = characterFromDb({
      id: 'aaaaaaaa-aaaa-7aaa-8aaa-aaaaaaaaaaaa',
      name: '甘雨',
      expected_month: '2026-07',
      plan_year: null,
    })
    expect(derived.planYear).toBe('2026')
    expect(derived.expectedMonth).toBe('2026-07')
    expect(characterFromDb({ ...derivedRow(), plan_year: '' }).planYear).toBe('')
    expect(characterFromDb({ ...derivedRow(), plan_year: '2028' }).planYear).toBe('2028')
    expect(characterToDb({ ...derived, planYear: '' }, userId).plan_year).toBe('')
    expect(characterToDb({ ...derived, planYear: '2028' }, userId).plan_year).toBe('2028')
    expect(derived.planDay).toBe('')
    expect(derived.driveUrl).toBe('')
    expect(characterFromDb({ ...derivedRow(), plan_year: '2026', plan_day: 15 }).planDay).toBe('15')
    expect(characterFromDb({ ...derivedRow(), plan_year: '2026', expected_month: '2026-02', plan_day: 31 }).planDay).toBe('')
    const drive = 'https://drive.google.com/drive/folders/abc'
    expect(
      characterToDb({ ...derived, planYear: '2026', expectedMonth: '2026-07', planDay: '15', driveUrl: drive }, userId),
    ).toMatchObject({ plan_day: 15, drive_url: drive })
    expect(characterToDb({ ...derived, planDay: '' }, userId).plan_day).toBeNull()
  })
})

function derivedRow() {
  return {
    id: 'aaaaaaaa-aaaa-7aaa-8aaa-aaaaaaaaaaaa',
    name: '甘雨',
    expected_month: '2026-07',
    plan_year: null,
  }
}

describe('checklist mapping', () => {
  it('round-trips a publish item without turning it into shopping', () => {
    const characterId = 'aaaaaaaa-aaaa-7aaa-8aaa-aaaaaaaaaaaa'
    const publish = checklist({ listType: 'publish', category: 'look', label: '同行任務', done: true, scheduleMonth: '2026-08' })
    const row = checklistToDb({ ...publish, characterId }, userId)
    expect(row).toMatchObject({
      list_type: 'publish',
      category: 'look',
      label: '同行任務',
      done: true,
      character_id: characterId,
      schedule_month: null,
    })
    expect(checklistFromDb(row)).toMatchObject({ listType: 'publish', category: 'look', label: '同行任務', done: true, scheduleMonth: '' })

    const shopping = checklistToDb(checklist({ listType: 'shopping', category: 'costume', label: '外套' }), userId)
    expect(checklistFromDb(shopping).listType).toBe('shopping')
  })

  it('normalizes handmade months and still drops months on shopping and publish', () => {
    const handmade = checklistToDb(
      checklist({ listType: 'handmade', category: 'wig', label: '修剪', scheduleMonth: '2026-12-06' }),
      userId,
    )
    expect(handmade.schedule_month).toBe('2026-12')
    expect(checklistFromDb(handmade)).toMatchObject({ listType: 'handmade', category: 'wig', scheduleMonth: '2026-12' })
    expect(
      checklistToDb(checklist({ listType: 'handmade', category: 'wig', scheduleMonth: ' 2026-6 ' }), userId).schedule_month,
    ).toBe('2026-06')
    expect(
      checklistToDb(checklist({ listType: 'handmade', category: 'craft', label: '手作', scheduleMonth: '   ' }), userId)
        .schedule_month,
    ).toBeNull()

    const publish = checklistToDb(
      checklist({ listType: 'publish', category: 'look', label: '撐傘', done: true, scheduleMonth: '2026-12-06' }),
      userId,
    )
    expect(publish).toMatchObject({ list_type: 'publish', category: 'look', label: '撐傘', done: true, schedule_month: null })
    const wigShopping = checklistToDb(
      checklist({ listType: 'shopping', category: 'wig', label: 'Wig', scheduleMonth: 'not-a-month' }),
      userId,
    )
    expect(wigShopping).toMatchObject({ list_type: 'shopping', category: 'wig', label: 'Wig', schedule_month: null })

    expect(() =>
      checklistToDb(checklist({ listType: 'handmade', category: 'wig', scheduleMonth: '下個月' }), userId),
    ).toThrow(SCHEDULE_MONTH_ERROR)
  })
})

function checklist(partial: Partial<ChecklistItem>): ChecklistItem {
  return {
    id: 'dddddddd-dddd-7ddd-8ddd-dddddddddddd',
    characterId: 'aaaaaaaa-aaaa-7aaa-8aaa-aaaaaaaaaaaa',
    listType: 'shopping',
    category: 'costume',
    label: '外套',
    done: false,
    scheduleMonth: '',
    priority: 2,
    sortOrder: 1,
    createdAt: '2026-11-01T00:00:00.000Z',
    updatedAt: '2026-11-01T00:00:00.000Z',
    ...partial,
  }
}
