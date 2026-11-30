import { describe, expect, it } from 'vitest'
import { checklistFromDb, checklistToDb, postFromDb, postToDb } from './mappers'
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
