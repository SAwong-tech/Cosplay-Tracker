import { describe, expect, it } from 'vitest'
import { hkDate, addDays, diffDays, expiryState, lensExpiry } from './dates'
import {
  characterLabel,
  characterName,
  emptyData,
  goalForYear,
  matchesCharacterFilters,
  prepPercent,
  publishedInYear,
  sortedCharacters,
  withoutCharacter,
} from './domain'
import { createId, isUuid } from './id'
import type { Character, ChecklistItem, IgPost } from '../types'

const today = '2026-11-28'

function character(partial: Partial<Character> = {}): Character {
  return {
    id: '11111111-1111-7111-8111-111111111111',
    name: '甘雨',
    series: '原神',
    version: '私服',
    gender: 'female',
    status: 'preparing',
    expectedMonth: '2026-12',
    venue: 'C3',
    isCollab: false,
    createdAt: '2026-11-01T00:00:00.000Z',
    updatedAt: '2026-11-01T00:00:00.000Z',
    ...partial,
  }
}

function item(partial: Partial<ChecklistItem> = {}): ChecklistItem {
  return {
    id: createId(),
    characterId: '11111111-1111-7111-8111-111111111111',
    listType: 'shopping',
    category: 'costume',
    label: '裙子',
    done: false,
    scheduleMonth: '',
    priority: 2,
    sortOrder: 1,
    createdAt: '2026-11-01T00:00:00.000Z',
    updatedAt: '2026-11-01T00:00:00.000Z',
    ...partial,
  }
}

describe('Hong Kong dates and Colour Con expiry', () => {
  it('formats instants in Asia/Hong_Kong', () => {
    expect(hkDate(new Date('2026-11-28T16:30:00.000Z'))).toBe('2026-11-29')
    expect(hkDate(new Date('2026-11-28T15:30:00.000Z'))).toBe('2026-11-28')
  })

  it('adds calendar days without timezone drift', () => {
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29')
    expect(addDays('2024-02-28', 2)).toBe('2024-03-01')
    expect(diffDays('2026-11-28', '2026-12-28')).toBe(30)
  })

  it('marks expiry within 30 days as gold-soon and past dates as expired', () => {
    expect(lensExpiry({ openedOn: '2026-11-01', cycleDays: 30 })).toBe('2026-12-01')
    expect(expiryState('2026-12-28', today)).toBe('soon')
    expect(expiryState('2026-12-29', today)).toBe('ok')
    expect(expiryState('2026-11-27', today)).toBe('expired')
    expect(expiryState(null, today)).toBe('unopened')
    expect(expiryState(today, today)).toBe('soon')
  })
})

describe('prep, filters, and the yearly IG goal', () => {
  it('calculates prep percentage from shopping and handmade items', () => {
    expect(prepPercent([])).toBeNull()
    expect(prepPercent([{ done: true }, { done: false }])).toBe(50)
    expect(prepPercent([{ done: true }, { done: true }, { done: false }])).toBe(67)
  })

  it('filters characters by gender, outstanding lists, and collab', () => {
    const heroine = character()
    const hero = character({
      id: '22222222-2222-7222-8222-222222222222',
      name: '鍾離',
      gender: 'male',
      isCollab: true,
    })
    const items = [
      item({ done: false, listType: 'shopping' }),
      item({ characterId: hero.id, listType: 'handmade', category: 'wig', done: true }),
    ]
    expect(matchesCharacterFilters(heroine, items, blankFilters({ genders: ['female'] }))).toBe(true)
    expect(matchesCharacterFilters(hero, items, blankFilters({ genders: ['female'] }))).toBe(false)
    expect(matchesCharacterFilters(heroine, items, blankFilters({ missingShopping: true }))).toBe(true)
    expect(matchesCharacterFilters(hero, items, blankFilters({ missingShopping: true }))).toBe(false)
    expect(matchesCharacterFilters(hero, items, blankFilters({ missingHandmade: true }))).toBe(false)
    expect(matchesCharacterFilters(hero, items, blankFilters({ collabOnly: true }))).toBe(true)
    expect(matchesCharacterFilters(heroine, items, blankFilters({ collabOnly: true }))).toBe(false)
  })

  it('counts published posts for a Hong Kong year and defaults the target to 80', () => {
    const posts: IgPost[] = [
      post({ status: 'published', publishedOn: '2026-01-02' }),
      post({ status: 'draft', publishedOn: '2026-02-02' }),
      post({ status: 'published', publishedOn: '', createdAt: '2026-11-28T16:30:00.000Z' }),
      post({ status: 'published', publishedOn: '2025-12-31' }),
    ]
    expect(publishedInYear(posts, 2026)).toBe(2)
    expect(goalForYear([], 2026)).toEqual({ year: 2026, igTarget: 80, id: null })
  })

  it('counts published posts that are not linked to a character', () => {
    const linked = '11111111-1111-7111-8111-111111111111'
    const posts: IgPost[] = [
      post({ status: 'published', publishedOn: '2026-03-01', characterId: null }),
      post({ status: 'published', publishedOn: '2026-04-01', characterId: linked }),
      post({ status: 'draft', publishedOn: '2026-05-01', characterId: null }),
      post({ status: 'published', publishedOn: '2025-12-01', characterId: null }),
    ]
    expect(publishedInYear(posts, 2026)).toBe(2)
  })

  it('labels a character with name and version, and keeps unlinked posts unnamed', () => {
    const antique = character({ name: '夏以畫', version: '古風' })
    const plain = character({
      id: '22222222-2222-7222-8222-222222222222',
      name: '夏以畫',
      version: '   ',
    })
    const characters = [antique, plain]
    expect(characterLabel(antique)).toBe('夏以畫 · 古風')
    expect(characterLabel(plain)).toBe('夏以畫')
    expect(characterName(characters, antique.id)).toBe('夏以畫 · 古風')
    expect(characterName(characters, plain.id)).toBe('夏以畫')
    expect(characterName(characters, null)).toBe('未連結角色')
    expect(characterName(characters, '33333333-3333-7333-8333-333333333333')).toBe('未連結角色')
    expect(sortedCharacters(characters).map((item) => item.id)).toEqual([plain.id, antique.id])
  })

  it('unlinks IG posts when a character is deleted and removes that character lists', () => {
    const data = emptyData()
    data.characters.push(character())
    data.checklistItems.push(item())
    data.igPosts.push(post({ characterId: character().id }))
    const next = withoutCharacter(data, character().id)
    expect(next.characters).toHaveLength(0)
    expect(next.checklistItems).toHaveLength(0)
    expect(next.igPosts[0]?.characterId).toBeNull()
  })

  it('creates uuid v7 ids', () => {
    const id = createId()
    expect(isUuid(id)).toBe(true)
    expect(id[14]).toBe('7')
  })
})

function blankFilters(partial: Partial<Parameters<typeof matchesCharacterFilters>[2]>) {
  return { genders: [], missingShopping: false, missingHandmade: false, collabOnly: false, ...partial }
}

function post(partial: Partial<IgPost>): IgPost {
  return {
    id: createId(),
    characterId: null,
    title: '花絮',
    status: 'unshot',
    contentTypes: [],
    caption: '',
    publishedOn: '',
    createdAt: '2026-06-01T02:00:00.000Z',
    updatedAt: '2026-06-01T02:00:00.000Z',
    ...partial,
  }
}
