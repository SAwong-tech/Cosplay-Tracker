import { describe, expect, it } from 'vitest'
import { mergeData, parseBackup, serializeBackup } from './backup'
import { emptyData, publishedInYear } from './domain'
import { isUuid } from './id'
import { checklistToDb } from './mappers'
import type { AppData, Character } from '../types'

describe('JSON backup and character-list import', () => {
  it('round-trips a full backup', () => {
    const data = emptyData()
    const character: Character = {
      id: 'aaaaaaaa-aaaa-7aaa-8aaa-aaaaaaaaaaaa',
      name: '甘雨',
      series: '原神',
      version: '私服',
      gender: 'female',
      status: 'preparing',
      expectedMonth: '2026-12',
      planYear: '2026',
      planDay: '',
      driveUrl: '',
      venue: 'C3',
      isCollab: false,
      createdAt: '2026-11-01T00:00:00.000Z',
      updatedAt: '2026-11-02T00:00:00.000Z',
    }
    data.characters.push(character)
    const parsed = parseBackup(serializeBackup(data))
    expect(parsed.characters).toEqual([character])
  })

  it('round-trips a confirmed day, Drive link, and reference photo, and does not invent a day', () => {
    const data = emptyData()
    data.characters.push({
      id: 'aaaaaaaa-aaaa-7aaa-8aaa-aaaaaaaaaaaa',
      name: '刻晴',
      series: '原神',
      version: '私服',
      gender: 'female',
      status: 'preparing',
      expectedMonth: '2026-12',
      planYear: '2026',
      planDay: '15',
      driveUrl: 'https://drive.google.com/drive/folders/qing',
      venue: '',
      isCollab: false,
      createdAt: '2026-11-01T00:00:00.000Z',
      updatedAt: '2026-11-02T00:00:00.000Z',
    })
    data.characterPhotos.push({
      id: 'bbbbbbbb-bbbb-7bbb-8bbb-bbbbbbbbbbbb',
      characterId: 'aaaaaaaa-aaaa-7aaa-8aaa-aaaaaaaaaaaa',
      label: '訂單',
      url: 'https://example.com/ref.jpg',
      storagePath: '',
      createdAt: '2026-11-01T00:00:00.000Z',
      updatedAt: '2026-11-01T00:00:00.000Z',
    })
    const parsed = parseBackup(serializeBackup(data))
    expect(parsed.characters[0]).toMatchObject({ planDay: '15', driveUrl: 'https://drive.google.com/drive/folders/qing' })
    expect(parsed.characterPhotos).toEqual(data.characterPhotos)

    const older = parseBackup(
      JSON.stringify({
        characters: [
          {
            id: 'aaaaaaaa-aaaa-7aaa-8aaa-aaaaaaaaaaaa',
            name: '甘雨',
            series: '',
            version: '',
            gender: 'female',
            status: 'wishlist',
            expectedMonth: '2026-07',
            planYear: '2026',
            venue: '',
            isCollab: false,
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
        ],
      }),
    )
    expect(older.characters[0]).toMatchObject({ planDay: '', driveUrl: '' })
    expect(older.characterPhotos).toEqual([])

    const listed = parseBackup(
      JSON.stringify([
        {
          角色: '胡桃',
          預計月份: '2026-08',
          年份: '2026',
          日子: '9',
          driveUrl: 'https://docs.google.com/document/d/hutao/edit',
          相片: ['https://example.com/hutao.jpg'],
        },
      ]),
    )
    expect(listed.characters[0]).toMatchObject({
      planYear: '2026',
      expectedMonth: '2026-08',
      planDay: '9',
      driveUrl: 'https://docs.google.com/document/d/hutao/edit',
    })
    expect(listed.characterPhotos[0]?.url).toBe('https://example.com/hutao.jpg')
    expect(() =>
      parseBackup(JSON.stringify([{ 角色: '甘雨', 預計月份: '2026-02', 年份: '2026', 日子: '31' }])),
    ).toThrow('日期唔正確')
  })

  it('imports a nested character list and remaps non-uuid ids inside a flat backup', () => {
    const parsed = parseBackup(
      JSON.stringify([
        {
          角色: '胡桃',
          作品: '原神',
          版本: '古風',
          性別: '女',
          狀態: '籌備中',
          預計月份: '2026-08',
          場地: 'Comiket',
          雙人: '是',
          shopping: ['服裝: 外套', '假髮', { category: '鞋', label: '木屐', done: true }],
          handmade: [{ label: '染色', category: '整毛', month: '2026-07', priority: 1 }],
        },
      ]),
    )
    expect(parsed.characters).toHaveLength(1)
    expect(parsed.characters[0]).toMatchObject({
      name: '胡桃',
      series: '原神',
      version: '古風',
      gender: 'female',
      status: 'preparing',
      expectedMonth: '2026-08',
      planYear: '2026',
      venue: 'Comiket',
      isCollab: true,
    })
    expect(parsed.checklistItems.map((item) => [item.listType, item.category, item.label, item.done])).toEqual([
      ['shopping', 'costume', '外套', false],
      ['shopping', 'wig', '假髮', false],
      ['shopping', 'shoes', '木屐', true],
      ['handmade', 'wig', '染色', false],
    ])
    expect(parsed.checklistItems[3]?.scheduleMonth).toBe('2026-07')
    expect(parsed.checklistItems[3]?.priority).toBe(1)

    const flat = parseBackup(
      JSON.stringify({
        characters: [{ id: 'ganyu', name: '甘雨', series: '', version: '', gender: 'female', status: 'wishlist', expectedMonth: '', venue: '', isCollab: false, createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' }],
        checklistItems: [{ id: 'skirt', characterId: 'ganyu', listType: 'shopping', category: 'costume', label: '裙子', done: false, scheduleMonth: '', priority: 2, sortOrder: 1, createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' }],
        igPosts: [],
        igAssets: [],
        lenses: [],
        appearances: [],
        goals: [],
      }),
    )
    expect(isUuid(flat.characters[0]?.id ?? '')).toBe(true)
    expect(flat.checklistItems[0]?.characterId).toBe(flat.characters[0]?.id)
    expect(flat.characters[0]?.planYear).toBe('')
  })

  it('defaults a missing year from the month and still accepts captions and assets', () => {
    const parsed = parseBackup(
      JSON.stringify({
        characters: [
          {
            id: 'aaaaaaaa-aaaa-7aaa-8aaa-aaaaaaaaaaaa',
            name: '甘雨',
            series: '',
            version: '',
            gender: 'female',
            status: 'preparing',
            expectedMonth: '2026-07',
            venue: '',
            isCollab: false,
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
          {
            id: 'bbbbbbbb-bbbb-7bbb-8bbb-bbbbbbbbbbbb',
            name: '胡桃',
            series: '',
            version: '',
            gender: 'female',
            status: 'wishlist',
            expectedMonth: '2026-08',
            planYear: '',
            venue: '',
            isCollab: false,
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
        ],
        checklistItems: [],
        igPosts: [
          {
            id: 'cccccccc-cccc-7ccc-8ccc-cccccccccccc',
            characterId: null,
            title: '舊稿',
            status: 'editing',
            contentTypes: ['reel'],
            caption: '舊文案留低',
            publishedOn: '',
            createdAt: '2026-06-01T00:00:00.000Z',
            updatedAt: '2026-06-01T00:00:00.000Z',
          },
        ],
        igAssets: [
          {
            id: 'dddddddd-dddd-7ddd-8ddd-dddddddddddd',
            characterId: null,
            igPostId: 'cccccccc-cccc-7ccc-8ccc-cccccccccccc',
            label: '花絮',
            url: 'https://example.com/a.jpg',
            storagePath: '',
            createdAt: '2026-06-01T00:00:00.000Z',
            updatedAt: '2026-06-01T00:00:00.000Z',
          },
        ],
        lenses: [],
        appearances: [],
        goals: [],
      }),
    )
    expect(parsed.characters.map((item) => [item.name, item.planYear, item.expectedMonth])).toEqual([
      ['甘雨', '2026', '2026-07'],
      ['胡桃', '', '2026-08'],
    ])
    expect(parsed.igPosts[0]).toMatchObject({ title: '舊稿', status: 'editing', caption: '舊文案留低' })
    expect(parsed.igAssets[0]).toMatchObject({ label: '花絮', url: 'https://example.com/a.jpg' })
    const again = parseBackup(serializeBackup(parsed))
    expect(again.characters.map((item) => [item.name, item.planYear])).toEqual([
      ['甘雨', '2026'],
      ['胡桃', ''],
    ])
    expect(again.igPosts[0]?.caption).toBe('舊文案留低')
    expect(again.igAssets).toHaveLength(1)
    expect(publishedInYear(again.igPosts, 2026)).toBe(0)
  })

  it('keeps IG posts with or without a character', () => {
    const characterId = 'aaaaaaaa-aaaa-7aaa-8aaa-aaaaaaaaaaaa'
    const parsed = parseBackup(
      JSON.stringify({
        characters: [
          {
            id: characterId,
            name: '夏以畫',
            series: '',
            version: '古風',
            gender: 'female',
            status: 'cosplayed',
            expectedMonth: '',
            venue: '',
            isCollab: false,
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
        ],
        checklistItems: [],
        igPosts: [
          {
            id: 'bbbbbbbb-bbbb-7bbb-8bbb-bbbbbbbbbbbb',
            characterId: null,
            title: '合作相',
            status: 'published',
            contentTypes: ['pics'],
            caption: '',
            publishedOn: '2026-11-01',
            createdAt: '2026-11-01T00:00:00.000Z',
            updatedAt: '2026-11-01T00:00:00.000Z',
          },
          {
            id: 'cccccccc-cccc-7ccc-8ccc-cccccccccccc',
            characterId,
            title: '自己的',
            status: 'published',
            contentTypes: [],
            caption: '',
            publishedOn: '2026-11-02',
            createdAt: '2026-11-02T00:00:00.000Z',
            updatedAt: '2026-11-02T00:00:00.000Z',
          },
        ],
        igAssets: [],
        lenses: [],
        appearances: [],
        goals: [],
      }),
    )
    expect(parsed.igPosts.map((post) => [post.title, post.characterId, post.status, post.publishedOn])).toEqual([
      ['合作相', null, 'published', '2026-11-01'],
      ['自己的', characterId, 'published', '2026-11-02'],
    ])
  })

  it('keeps 出片 checklist items on a character and leaves the yearly IG count to posts', () => {
    const characterId = 'aaaaaaaa-aaaa-7aaa-8aaa-aaaaaaaaaaaa'
    const parsed = parseBackup(
      JSON.stringify({
        characters: [
          {
            id: characterId,
            name: '艾蓮·喬',
            series: '',
            version: '',
            gender: 'female',
            status: 'cosplayed',
            expectedMonth: '',
            venue: '',
            isCollab: false,
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
        ],
        checklistItems: [
          {
            id: 'dddddddd-dddd-7ddd-8ddd-dddddddddddd',
            characterId,
            listType: 'shopping',
            category: 'costume',
            label: '外套',
            done: false,
            scheduleMonth: '',
            priority: 2,
            sortOrder: 1,
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
          {
            id: 'eeeeeeee-eeee-7eee-8eee-eeeeeeeeeeee',
            characterId,
            listType: 'publish',
            category: 'look',
            label: '同行任務',
            done: true,
            scheduleMonth: '',
            priority: 2,
            sortOrder: 1,
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
          {
            id: 'ffffffff-ffff-7fff-8fff-ffffffffffff',
            characterId,
            listType: 'publish',
            category: 'custom',
            label: 'y2k',
            done: false,
            scheduleMonth: '2026-08',
            priority: 1,
            sortOrder: 2,
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
          {
            id: '12121212-1212-7212-8212-121212121212',
            characterId: null,
            listType: 'publish',
            category: 'look',
            label: '唔應該入',
            done: true,
            scheduleMonth: '',
            priority: 2,
            sortOrder: 3,
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
        ],
        igPosts: [
          {
            id: 'abababab-abab-7aba-8aba-abababababab',
            characterId,
            title: '未發佈',
            status: 'draft',
            contentTypes: [],
            caption: '',
            publishedOn: '',
            createdAt: '2026-06-01T00:00:00.000Z',
            updatedAt: '2026-06-01T00:00:00.000Z',
          },
        ],
        igAssets: [],
        lenses: [],
        appearances: [],
        goals: [],
      }),
    )
    expect(parsed.checklistItems.map((item) => [item.listType, item.label, item.done, item.category, item.scheduleMonth])).toEqual([
      ['shopping', '外套', false, 'costume', ''],
      ['publish', '同行任務', true, 'look', ''],
      ['publish', 'y2k', false, 'look', ''],
    ])
    expect(publishedInYear(parsed.igPosts, 2026)).toBe(0)
    const again = parseBackup(serializeBackup(parsed))
    expect(again.checklistItems.map((item) => [item.listType, item.label, item.done])).toEqual([
      ['shopping', '外套', false],
      ['publish', '同行任務', true],
      ['publish', 'y2k', false],
    ])
  })

  it('normalizes handmade months on import so a cloud upload can satisfy the check', () => {
    const parsed = parseBackup(
      JSON.stringify({
        characters: [],
        checklistItems: [
          handmade('修剪', '2026-12-06'),
          handmade('染色', '2026-6'),
          handmade('亂寫', '下個月'),
        ],
      }),
    )
    expect(parsed.checklistItems.map((item) => [item.label, item.scheduleMonth])).toEqual([
      ['修剪', '2026-12'],
      ['染色', '2026-06'],
      ['亂寫', ''],
    ])
    const userId = '99999999-9999-7999-8999-999999999999'
    expect(parsed.checklistItems.map((item) => checklistToDb(item, userId).schedule_month)).toEqual(['2026-12', '2026-06', null])
  })

  it('keeps the newer row when merging and rejects invalid JSON', () => {
    const older = emptyData()
    const newer = emptyData()
    older.lenses.push(lens('2026-01-01T00:00:00.000Z', '舊'))
    newer.lenses.push(lens('2026-02-01T00:00:00.000Z', '新'))
    const merged = mergeData(older, newer)
    expect(merged.lenses).toHaveLength(1)
    expect(merged.lenses[0]?.colour).toBe('新')
    expect(() => parseBackup('{')).toThrow(/JSON/)
  })

  it('keeps older lens backups and round-trips condition, checks, and photos', () => {
    const lensId = 'bbbbbbbb-bbbb-7bbb-8bbb-bbbbbbbbbbbb'
    const legacy = parseBackup(
      JSON.stringify({
        characters: [],
        lenses: [
          {
            id: lensId,
            colour: '灰',
            cycleDays: 180,
            openedOn: '2026-06-01',
            notes: '',
            createdAt: '2026-06-01T00:00:00.000Z',
            updatedAt: '2026-06-01T00:00:00.000Z',
          },
        ],
      }),
    )
    expect(legacy.lenses[0]).toMatchObject({ colour: '灰', condition: 'ok', lastCheckedOn: '' })
    expect(legacy.lensPhotos).toEqual([])

    const photoId = 'cccccccc-cccc-7ccc-8ccc-cccccccccccc'
    legacy.lenses[0] = {
      ...legacy.lenses[0]!,
      condition: 'low_solution',
      lastCheckedOn: '2026-11-17',
    }
    legacy.lensPhotos.push({
      id: photoId,
      lensId,
      label: '訂單',
      url: 'https://example.com/grey.jpg',
      storagePath: '',
      createdAt: '2026-11-01T00:00:00.000Z',
      updatedAt: '2026-11-01T00:00:00.000Z',
    })
    legacy.lensPhotos.push({
      id: 'dddddddd-dddd-7ddd-8ddd-dddddddddddd',
      lensId: 'eeeeeeee-eeee-7eee-8eee-eeeeeeeeeeee',
      label: '孤兒',
      url: 'https://example.com/orphan.jpg',
      storagePath: '',
      createdAt: '2026-11-01T00:00:00.000Z',
      updatedAt: '2026-11-01T00:00:00.000Z',
    })
    const again = parseBackup(serializeBackup(legacy, { lensExpiry: true, appearance: false, wig: true, lensCheck: true }))
    expect(again.lenses[0]).toMatchObject({ condition: 'low_solution', lastCheckedOn: '2026-11-17' })
    expect(again.lensPhotos.map((photo) => photo.label)).toEqual(['訂單'])
  })
})

function handmade(label: string, scheduleMonth: string) {
  return {
    id: label,
    characterId: null,
    listType: 'handmade',
    category: 'wig',
    label,
    done: false,
    scheduleMonth,
    priority: 2,
    sortOrder: 1,
  }
}

function lens(updatedAt: string, colour: string): AppData['lenses'][number] {
  return {
    id: 'bbbbbbbb-bbbb-7bbb-8bbb-bbbbbbbbbbbb',
    colour,
    cycleDays: 30,
    openedOn: '2026-11-01',
    notes: '',
    condition: 'ok',
    lastCheckedOn: '',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt,
  }
}
