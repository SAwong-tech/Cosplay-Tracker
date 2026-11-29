import { describe, expect, it } from 'vitest'
import { postFromDb, postToDb } from './mappers'
import type { IgPost } from '../types'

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
