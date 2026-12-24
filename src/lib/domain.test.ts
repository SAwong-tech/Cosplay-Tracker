import { describe, expect, it } from 'vitest'
import { hkDate, addDays, diffDays, expiryState, lensExpiry } from './dates'
import {
  appearanceCountdown,
  characterLabel,
  characterName,
  charactersForPostLink,
  compareCharactersByPlan,
  directoryCharacters,
  directoryForStatus,
  emptyData,
  goalForYear,
  groupCharactersByStatus,
  listedCharacters,
  matchesCharacterFilters,
  matchesDirectoryQuery,
  prepChecklist,
  prepPercent,
  matchesPlanYear,
  matchesPostList,
  planDate,
  planWhenLabel,
  planYearChoices,
  postListWhen,
  publishedInYear,
  residualAppearances,
  resolvePlanYear,
  sortedCharacters,
  sortedIgPosts,
  statusForListState,
  upcomingRoles,
  withoutCharacter,
} from './domain'
import { createId, isUuid } from './id'
import type { Appearance, Character, ChecklistItem, IgPost } from '../types'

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
    planYear: '2026',
    planDay: '',
    driveUrl: '',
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
      post({ status: 'unshot', publishedOn: '2026-03-03' }),
      post({ status: 'editing', publishedOn: '2026-04-04' }),
      post({ status: 'published', publishedOn: '', createdAt: '2026-11-28T16:30:00.000Z' }),
      post({ status: 'published', publishedOn: '2025-12-31' }),
    ]
    expect(publishedInYear(posts, 2026)).toBe(2)
    expect(matchesPostList({ status: 'editing' }, 'unpublished')).toBe(true)
    expect(matchesPostList({ status: 'draft' }, 'unpublished')).toBe(true)
    expect(matchesPostList({ status: 'unshot' }, 'unpublished')).toBe(true)
    expect(matchesPostList({ status: 'published' }, 'published')).toBe(true)
    expect(matchesPostList({ status: 'draft' }, 'published')).toBe(false)
    expect(statusForListState('unpublished', 'editing')).toBe('editing')
    expect(statusForListState('unpublished', 'draft')).toBe('draft')
    expect(statusForListState('unpublished', 'unshot')).toBe('unshot')
    expect(statusForListState('unpublished', 'published')).toBe('unshot')
    expect(statusForListState('published', 'editing')).toBe('published')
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

  it('offers only 已出待出片 cards when linking a post, and keeps an existing other-status link', () => {
    const readyPlain = character({
      id: '11111111-1111-7111-8111-111111111111',
      name: '夏以畫',
      version: '',
      status: 'cosplayed',
    })
    const readyAntique = character({
      id: '22222222-2222-7222-8222-222222222222',
      name: '夏以畫',
      version: '古風',
      status: 'cosplayed',
    })
    const wishlist = character({
      id: '33333333-3333-7333-8333-333333333333',
      name: '一刻',
      version: '',
      status: 'wishlist',
      planYear: '',
    })
    const preparing = character({
      id: '44444444-4444-7444-8444-444444444444',
      name: '子京',
      version: '',
      status: 'preparing',
    })
    const archived = character({
      id: '55555555-5555-7555-8555-555555555555',
      name: '光熙',
      version: '',
      status: 'archived',
    })
    const characters = [wishlist, preparing, archived, readyAntique, readyPlain]
    expect(charactersForPostLink(characters).map((item) => item.id)).toEqual([readyPlain.id, readyAntique.id])
    expect(charactersForPostLink(characters, preparing.id).map((item) => item.id)).toEqual([
      preparing.id,
      readyPlain.id,
      readyAntique.id,
    ])
    expect(charactersForPostLink(characters, readyAntique.id).map((item) => item.id)).toEqual([
      readyPlain.id,
      readyAntique.id,
    ])
    expect(charactersForPostLink(characters, '99999999-9999-7999-8999-999999999999').map((item) => item.id)).toEqual([
      readyPlain.id,
      readyAntique.id,
    ])
  })

  it('lists the directory by status tab order, then name and version', () => {
    const preparingLate = character({
      id: '22222222-2222-7222-8222-222222222222',
      name: '鍾離',
      version: '',
      status: 'preparing',
    })
    const wishlist = character({
      id: '33333333-3333-7333-8333-333333333333',
      name: '甘雨',
      version: '私服',
      status: 'wishlist',
    })
    const archived = character({
      id: '44444444-4444-7444-8444-444444444444',
      name: '胡桃',
      version: '',
      status: 'archived',
    })
    const cosplayed = character({
      id: '55555555-5555-7555-8555-555555555555',
      name: '刻晴',
      version: '',
      status: 'cosplayed',
    })
    const antique = character({
      id: '66666666-6666-7666-8666-666666666666',
      name: '夏以畫',
      version: '古風',
      status: 'preparing',
    })
    const plain = character({
      id: '77777777-7777-7777-8777-777777777777',
      name: '夏以畫',
      version: '   ',
      status: 'preparing',
    })
    expect(directoryCharacters([preparingLate, wishlist, archived, cosplayed, antique, plain]).map((item) => [item.status, characterLabel(item)])).toEqual([
      ['wishlist', '甘雨 · 私服'],
      ['preparing', '夏以畫'],
      ['preparing', '夏以畫 · 古風'],
      ['preparing', '鍾離'],
      ['cosplayed', '刻晴'],
      ['archived', '胡桃'],
    ])
    expect(sortedCharacters([wishlist, preparingLate]).map((item) => item.name)).toEqual(['甘雨', '鍾離'])
  })

  it('keeps the yearly IG count and prep percent independent of 出片 checks', () => {
    const posts: IgPost[] = [
      post({ status: 'published', publishedOn: '2026-08-01' }),
      post({ status: 'draft', publishedOn: '2026-08-02' }),
    ]
    const rows = [
      item({ done: false, listType: 'shopping', label: '外套' }),
      item({ done: true, listType: 'publish', category: 'look', label: '同行任務' }),
      item({ done: false, listType: 'publish', category: 'look', label: 'y2k' }),
    ]
    expect(prepPercent(prepChecklist(rows))).toBe(0)
    expect(publishedInYear(posts, 2026)).toBe(1)
    rows[1]!.done = false
    rows[2]!.done = true
    expect(prepPercent(prepChecklist(rows))).toBe(0)
    expect(publishedInYear(posts, 2026)).toBe(1)
  })

  it('sorts character cards by newest year and month, then name and version', () => {
    const december = character({ id: '22222222-2222-7222-8222-222222222222', name: '刻晴', planYear: '2026', expectedMonth: '2026-12' })
    const march = character({ id: '33333333-3333-7333-8333-333333333333', name: '甘雨', planYear: '2026', expectedMonth: '2026-03' })
    const yearOnly = character({ id: '44444444-4444-7444-8444-444444444444', name: '胡桃', planYear: '2026', expectedMonth: '' })
    const older = character({ id: '55555555-5555-7555-8555-555555555555', name: '雷電將軍', planYear: '2025', expectedMonth: '2025-12' })
    const undecided = character({ id: '66666666-6666-7666-8666-666666666666', name: '申鶴', planYear: '', expectedMonth: '' })
    const antique = character({ id: '77777777-7777-7777-8777-777777777777', name: '夏以畫', version: '古風', planYear: '2026', expectedMonth: '2026-12' })
    const plain = character({ id: '88888888-8888-7888-8888-888888888888', name: '夏以畫', version: '', planYear: '2026', expectedMonth: '2026-12' })
    const sorted = [march, undecided, older, yearOnly, antique, december, plain].sort(compareCharactersByPlan)
    expect(sorted.map((item) => `${item.planYear || '待定'}:${item.expectedMonth || ''}`)).toEqual([
      '2026:2026-12',
      '2026:2026-12',
      '2026:2026-12',
      '2026:2026-03',
      '2026:',
      '2025:2025-12',
      '待定:',
    ])
    expect(sorted.filter((item) => item.expectedMonth === '2026-12').map(characterLabel)).toEqual(
      [plain, december, antique].map(characterLabel).sort((left, right) => left.localeCompare(right, 'zh-Hant')),
    )
    expect(sorted.at(-1)?.name).toBe('申鶴')
    expect(compareCharactersByPlan(plain, antique)).toBeLessThan(0)
  })

  it('defaults a character year from the month and keeps an explicit 待定', () => {
    expect(resolvePlanYear(undefined, '2026-07')).toBe('2026')
    expect(resolvePlanYear(null, '2026-07')).toBe('2026')
    expect(resolvePlanYear(undefined, '')).toBe('')
    expect(resolvePlanYear('', '2026-07')).toBe('')
    expect(resolvePlanYear('待定', '2026-07')).toBe('')
    expect(resolvePlanYear('2028', '2026-07')).toBe('2028')
    expect(resolvePlanYear(2027, '2026-07')).toBe('2027')
    const dated = character({ expectedMonth: '2026-07', planYear: '2026' })
    const open = character({ expectedMonth: '', planYear: '' })
    const later = character({ planYear: '2028' })
    expect(matchesPlanYear(dated, '2026')).toBe(true)
    expect(matchesPlanYear(dated, 'unset')).toBe(false)
    expect(matchesPlanYear(open, 'unset')).toBe(true)
    expect(matchesPlanYear(open, 'all')).toBe(true)
    expect(matchesPlanYear(later, '2026')).toBe(false)
    expect(matchesPlanYear(later, '2028')).toBe(true)
  })

  it('keeps 2024 in the year menu and still offers every stored year', () => {
    expect(planYearChoices('', 2026)).toEqual(['2024', '2025', '2026', '2027', '2028', '2029', '2030'])
    expect(planYearChoices('', 2027)[0]).toBe('2024')
    expect(planYearChoices('', 2027).at(-1)).toBe('2031')
    expect(planYearChoices('', 2023)).toEqual(['2023', '2024', '2025', '2026', '2027'])
    const stored = planYearChoices('2035', 2026, ['2022', '待定', '1999', ''])
    expect(stored[0]).toBe('2022')
    expect(stored).toContain('2023')
    expect(stored).toContain('2024')
    expect(stored).toContain('2030')
    expect(stored).toContain('2035')
    expect(stored).not.toContain('2031')
    expect(stored).not.toContain('1999')
  })

  it('limits the name directory to the active status and year', () => {
    const wishEarly = character({
      id: '22222222-2222-7222-8222-222222222222',
      name: '甘雨',
      version: '私服',
      status: 'wishlist',
      planYear: '2024',
      expectedMonth: '2024-08',
    })
    const wishLate = character({
      id: '33333333-3333-7333-8333-333333333333',
      name: '刻晴',
      version: '',
      status: 'wishlist',
      planYear: '2026',
      expectedMonth: '2026-01',
    })
    const preparing = character({
      id: '44444444-4444-7444-8444-444444444444',
      name: '鍾離',
      version: '',
      status: 'preparing',
      planYear: '2026',
      expectedMonth: '2026-03',
    })
    const archived = character({
      id: '55555555-5555-7555-8555-555555555555',
      name: '胡桃',
      version: '',
      status: 'archived',
      planYear: '',
      expectedMonth: '',
    })
    const rows = [preparing, archived, wishEarly, wishLate]
    expect(directoryForStatus(rows, 'wishlist', 'all').map((item) => item.name)).toEqual(['刻晴', '甘雨'])
    expect(directoryForStatus(rows, 'preparing', 'all').map((item) => item.name)).toEqual(['鍾離'])
    expect(directoryForStatus(rows, 'cosplayed', 'all')).toEqual([])
    expect(directoryForStatus(rows, 'archived', 'unset').map((item) => item.name)).toEqual(['胡桃'])
    expect(directoryForStatus(rows, 'wishlist', '2024').map((item) => item.name)).toEqual(['甘雨'])
    expect(directoryForStatus(rows, 'wishlist', '2026').map((item) => item.name)).toEqual(['刻晴'])
    expect(directoryForStatus(rows, 'preparing', '2024')).toEqual([])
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

  it('sorts 出 post 清單 by the character 出 cos date, then title', () => {
    const december = character({ id: '22222222-2222-7222-8222-222222222222', name: '刻晴', planYear: '2026', expectedMonth: '2026-12' })
    const march = character({ id: '33333333-3333-7333-8333-333333333333', name: '甘雨', planYear: '2026', expectedMonth: '2026-03' })
    const yearOnly = character({ id: '44444444-4444-7444-8444-444444444444', name: '胡桃', planYear: '2026', expectedMonth: '' })
    const older = character({ id: '55555555-5555-7555-8555-555555555555', name: '雷電將軍', planYear: '2025', expectedMonth: '2025-12' })
    const undecided = character({ id: '66666666-6666-7666-8666-666666666666', name: '申鶴', planYear: '', expectedMonth: '' })
    const characters = [march, december, yearOnly, older, undecided]
    const posts = [
      post({ id: 'post-march', title: '三月', characterId: march.id, updatedAt: '2026-12-01T00:00:00.000Z' }),
      post({ id: 'post-dec-late', title: '十二月', characterId: december.id, updatedAt: '2026-01-01T00:00:00.000Z' }),
      post({ id: 'post-dec-early', title: '乙同月', characterId: december.id, updatedAt: '2026-11-01T00:00:00.000Z', status: 'published', publishedOn: '2027-06-01' }),
      post({ id: 'post-year', title: '只有年', characterId: yearOnly.id }),
      post({ id: 'post-old', title: '舊年', characterId: older.id }),
      post({ id: 'post-open', title: '待定角色', characterId: undecided.id, status: 'published', publishedOn: '2026-12-20' }),
      post({ id: 'post-collab', title: '合作已出', characterId: null, status: 'published', publishedOn: '2026-11-02' }),
      post({ id: 'post-draft-dated', title: '未出但有日期', characterId: null, status: 'draft', publishedOn: '2028-01-01' }),
      post({ id: 'post-bare', title: '合作未出', characterId: null, status: 'unshot', publishedOn: '' }),
      post({ id: 'post-published-blank', title: '已出冇日期', characterId: null, status: 'published', publishedOn: '' }),
      post({ id: 'post-missing', title: '失聯已出', characterId: '99999999-9999-7999-8999-999999999999', status: 'published', publishedOn: '2027-01-04' }),
      post({ id: 'post-same-b', title: '同題', characterId: december.id }),
      post({ id: 'post-same-a', title: '同題', characterId: december.id }),
    ]
    const sorted = sortedIgPosts(posts, characters, 'all')
    expect(sorted.map((item) => item.id)).toEqual([
      'post-missing',
      'post-dec-early',
      'post-dec-late',
      'post-same-a',
      'post-same-b',
      'post-collab',
      'post-march',
      'post-year',
      'post-old',
      'post-published-blank',
      'post-draft-dated',
      'post-bare',
      'post-open',
    ])
    expect(postListWhen(posts[2]!, characters)).toEqual({ label: '2026年12月', rank: 20261200 })
    expect(postListWhen(posts[1]!, characters).label).toBe('2026年12月')
    expect(postListWhen(posts[3]!, characters)).toEqual({ label: '2026年 · 未定期份', rank: 20260000 })
    expect(postListWhen(posts[5]!, characters)).toEqual({ label: '待定', rank: null })
    expect(postListWhen(posts[6]!, characters)).toEqual({ label: '2026年11月2日', rank: 20261102 })
    expect(postListWhen(posts[7]!, characters)).toEqual({ label: '待定', rank: null })
    expect(postListWhen(posts[8]!, characters)).toEqual({ label: '待定', rank: null })
    expect(postListWhen(posts[9]!, characters)).toEqual({ label: '待定', rank: null })
    expect(postListWhen(posts[10]!, characters)).toEqual({ label: '2027年1月4日', rank: 20270104 })
    const unpublished = sortedIgPosts(posts, characters, 'unpublished')
    expect(unpublished.map((item) => item.id)).toEqual([
      'post-dec-late',
      'post-same-a',
      'post-same-b',
      'post-march',
      'post-year',
      'post-old',
      'post-draft-dated',
      'post-bare',
    ])
    expect(sortedIgPosts(posts, characters, 'published').map((item) => item.id)).toEqual([
      'post-missing',
      'post-dec-early',
      'post-collab',
      'post-published-blank',
      'post-open',
    ])
  })

  it('uses a confirmed day in the post date, newest first, and leaves 待定 last', () => {
    const late = character({ id: '22222222-2222-7222-8222-222222222222', name: '刻晴', planYear: '2026', expectedMonth: '2026-12', planDay: '20' })
    const early = character({ id: '33333333-3333-7333-8333-333333333333', name: '甘雨', planYear: '2026', expectedMonth: '2026-12', planDay: '05' })
    const open = character({ id: '44444444-4444-7444-8444-444444444444', name: '胡桃', planYear: '2026', expectedMonth: '2026-12', planDay: '' })
    const undecided = character({ id: '66666666-6666-7666-8666-666666666666', name: '申鶴', planYear: '', expectedMonth: '', planDay: '12' })
    const posts = [
      post({ id: 'early', title: '五日', characterId: early.id }),
      post({ id: 'open', title: '未定日', characterId: open.id }),
      post({ id: 'late', title: '二十日', characterId: late.id }),
      post({ id: 'ignored', title: '待定角色', characterId: undecided.id, status: 'published', publishedOn: '2026-12-25' }),
      post({ id: 'collab', title: '合作', characterId: null, status: 'published', publishedOn: '2026-12-18' }),
    ]
    expect(sortedIgPosts(posts, [late, early, open, undecided], 'all').map((item) => item.id)).toEqual([
      'late',
      'collab',
      'early',
      'open',
      'ignored',
    ])
    expect(postListWhen(posts[2]!, [late])).toEqual({ label: '2026年12月20日', rank: 20261220 })
    expect(postListWhen(posts[1]!, [open])).toEqual({ label: '2026年12月', rank: 20261200 })
    expect(planWhenLabel(early)).toBe('2026年12月5日')
    expect(planDate(open)).toBeNull()
    expect(planDate(undecided)).toBeNull()
    expect(
      compareCharactersByPlan(
        character({ name: '甘雨', version: '私服', planDay: '5' }),
        character({ name: '甘雨', version: '私服', planDay: '20' }),
      ),
    ).toBe(0)
  })

  it('puts only complete future card dates on 即將出角 and keeps unmatched manual rows', () => {
    const today = '2026-12-06'
    const soon = character({ id: '22222222-2222-7222-8222-222222222222', name: '刻晴', version: '私服', planDay: '8' })
    const todayRole = character({ id: '33333333-3333-7333-8333-333333333333', name: '甘雨', version: '', planDay: '6' })
    const past = character({ id: '44444444-4444-7444-8444-444444444444', name: '胡桃', planDay: '1' })
    const monthOnly = character({ id: '55555555-5555-7555-8555-555555555555', name: '雷電將軍', planDay: '' })
    const yearOnly = character({ id: '66666666-6666-7666-8666-666666666666', name: '申鶴', planYear: '2026', expectedMonth: '', planDay: '' })
    const roles = upcomingRoles([past, monthOnly, soon, yearOnly, todayRole], today)
    expect(roles.map((item) => item.name)).toEqual(['甘雨', '刻晴 · 私服'])
    expect(roles.map((item) => appearanceCountdown(item.days))).toEqual(['今日', '還有 2 日'])
    expect(roles.every((item) => item.eventDate >= today)).toBe(true)

    const matched: Appearance = {
      id: 'aaaaaaaa-aaaa-7aaa-8aaa-aaaaaaaaaaaa',
      characterId: soon.id,
      title: '舊名',
      eventDate: '2026-12-08',
      venue: '灣仔',
      notes: '備註',
      createdAt: '2026-11-01T00:00:00.000Z',
      updatedAt: '2026-11-01T00:00:00.000Z',
    }
    const leftover: Appearance = {
      id: 'bbbbbbbb-bbbb-7bbb-8bbb-bbbbbbbbbbbb',
      characterId: monthOnly.id,
      title: '手動出角',
      eventDate: '2026-12-20',
      venue: 'C3',
      notes: '',
      createdAt: '2026-11-01T00:00:00.000Z',
      updatedAt: '2026-11-01T00:00:00.000Z',
    }
    const unlinked: Appearance = { ...leftover, id: 'cccccccc-cccc-7ccc-8ccc-cccccccccccc', characterId: null, title: '未連結' }
    const stored = [matched, leftover, unlinked]
    expect(residualAppearances(stored, [soon, monthOnly]).map((item) => item.id)).toEqual([leftover.id, unlinked.id])
    expect(stored).toHaveLength(3)
  })

  it('groups every status for the All tab and keeps filters on the name list', () => {
    const wishLate = character({
      id: '22222222-2222-7222-8222-222222222222',
      name: '刻晴',
      version: '',
      status: 'wishlist',
      gender: 'female',
      planYear: '2026',
      expectedMonth: '2026-12',
    })
    const wishEarly = character({
      id: '33333333-3333-7333-8333-333333333333',
      name: '甘雨',
      version: '私服',
      status: 'wishlist',
      gender: 'female',
      planYear: '2026',
      expectedMonth: '2026-01',
    })
    const wishMale = character({
      id: '44444444-4444-7444-8444-444444444444',
      name: '鍾離',
      version: '',
      status: 'wishlist',
      gender: 'male',
      planYear: '2026',
      expectedMonth: '2026-08',
      isCollab: true,
    })
    const preparing = character({
      id: '55555555-5555-7555-8555-555555555555',
      name: '胡桃',
      version: '',
      status: 'preparing',
      gender: 'female',
      planYear: '2026',
      expectedMonth: '2026-03',
    })
    const preparingDone = character({
      id: '66666666-6666-7666-8666-666666666666',
      name: '雷電將軍',
      version: '',
      status: 'preparing',
      gender: 'female',
      planYear: '2026',
      expectedMonth: '2026-09',
    })
    const cosplayed = character({
      id: '77777777-7777-7777-8777-777777777777',
      name: '宵宮',
      version: '',
      status: 'cosplayed',
      gender: 'female',
      planYear: '2025',
      expectedMonth: '2025-11',
    })
    const archived = character({
      id: '88888888-8888-7888-8888-888888888888',
      name: '申鶴',
      version: '',
      status: 'archived',
      gender: 'male',
      planYear: '',
      expectedMonth: '',
    })
    const archivedYear = character({
      id: '99999999-9999-7999-8999-999999999999',
      name: '八重神子',
      version: '古風',
      status: 'archived',
      gender: 'female',
      planYear: '2024',
      expectedMonth: '2024-08',
    })
    const rows = [archived, preparingDone, wishMale, cosplayed, wishEarly, preparing, archivedYear, wishLate]
    const items = [
      item({ id: 'aaaaaaaa-aaaa-7aaa-8aaa-aaaaaaaaaaaa', characterId: preparing.id, listType: 'shopping', done: false }),
      item({ id: 'bbbbbbbb-bbbb-7bbb-8bbb-bbbbbbbbbbbb', characterId: preparingDone.id, listType: 'shopping', done: true }),
      item({ id: 'cccccccc-cccc-7ccc-8ccc-cccccccccccc', characterId: wishLate.id, listType: 'handmade', category: 'wig', done: false }),
      item({ id: 'dddddddd-dddd-7ddd-8ddd-dddddddddddd', characterId: wishEarly.id, listType: 'handmade', category: 'craft', done: true }),
    ]
    const openFilters = blankFilters({})
    const groups = groupCharactersByStatus(listedCharacters(rows, items, 'all', 'all', openFilters))
    expect(groups.map((group) => group.status)).toEqual(['wishlist', 'preparing', 'cosplayed', 'archived'])
    expect(groups.map((group) => group.characters.map((character) => character.name))).toEqual([
      ['刻晴', '鍾離', '甘雨'],
      ['雷電將軍', '胡桃'],
      ['宵宮'],
      ['八重神子', '申鶴'],
    ])
    expect(listedCharacters(rows, items, 'wishlist', 'all', blankFilters({ genders: ['female'] })).map((character) => character.name)).toEqual([
      '刻晴',
      '甘雨',
    ])
    expect(listedCharacters(rows, items, 'preparing', 'all', blankFilters({ missingShopping: true })).map((character) => character.name)).toEqual([
      '胡桃',
    ])
    expect(listedCharacters(rows, items, 'wishlist', 'all', blankFilters({ missingHandmade: true })).map((character) => character.name)).toEqual([
      '刻晴',
    ])
    expect(listedCharacters(rows, items, 'all', 'all', blankFilters({ collabOnly: true })).map((character) => character.name)).toEqual(['鍾離'])
    expect(listedCharacters(rows, items, 'archived', '2024', openFilters).map((character) => character.name)).toEqual(['八重神子'])
    expect(listedCharacters(rows, items, 'archived', 'unset', openFilters).map((character) => character.name)).toEqual(['申鶴'])
    const females = listedCharacters(rows, items, 'all', 'all', blankFilters({ genders: ['female'] }))
    expect(groupCharactersByStatus(females).map((group) => group.characters.map((character) => character.name))).toEqual([
      ['刻晴', '甘雨'],
      ['雷電將軍', '胡桃'],
      ['宵宮'],
      ['八重神子'],
    ])
    expect(females.filter((character) => matchesDirectoryQuery(character, '鍾離'))).toEqual([])
    expect(females.filter((character) => matchesDirectoryQuery(character, '甘雨')).map((character) => character.name)).toEqual(['甘雨'])
    expect(sortedCharacters([wishLate, wishEarly]).map((character) => character.name)).toEqual(['甘雨', '刻晴'])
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
