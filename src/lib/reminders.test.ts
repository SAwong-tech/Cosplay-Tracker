import { describe, expect, it } from 'vitest'
import { DEFAULT_REMINDER_PREFS } from './constants'
import { emptyData } from './domain'
import { bundlePush, collectReminders, lensCheckDue, type ReminderSnapshot } from './reminders'
import type { Character, ChecklistItem, Lens, ReminderPrefs } from '../types'

const today = '2026-12-01'

function lens(partial: Partial<Lens> = {}): Lens {
  return {
    id: 'bbbbbbbb-bbbb-7bbb-8bbb-bbbbbbbbbbbb',
    colour: '灰',
    cycleDays: 180,
    openedOn: '2026-06-01',
    notes: '',
    condition: 'ok',
    lastCheckedOn: '',
    createdAt: '2026-11-01T02:00:00.000Z',
    updatedAt: '2026-11-01T02:00:00.000Z',
    ...partial,
  }
}

function role(partial: Partial<Character> = {}): Character {
  return {
    id: 'cccccccc-cccc-7ccc-8ccc-cccccccccccc',
    name: '甘雨',
    series: '原神',
    version: '私服',
    gender: 'female',
    status: 'preparing',
    expectedMonth: '2026-12',
    planYear: '2026',
    planDay: '8',
    driveUrl: '',
    venue: '灣仔',
    isCollab: false,
    createdAt: '2026-11-01T00:00:00.000Z',
    updatedAt: '2026-11-01T00:00:00.000Z',
    ...partial,
  }
}

function wig(partial: Partial<ChecklistItem> = {}): ChecklistItem {
  return {
    id: 'dddddddd-dddd-7ddd-8ddd-dddddddddddd',
    characterId: null,
    listType: 'handmade',
    category: 'wig',
    label: '修剪空氣劉海',
    done: false,
    scheduleMonth: '2026-12',
    priority: 1,
    sortOrder: 1,
    createdAt: '2026-11-01T00:00:00.000Z',
    updatedAt: '2026-11-01T00:00:00.000Z',
    ...partial,
  }
}

function snapshot(partial: Partial<ReminderSnapshot> = {}, prefs: Partial<ReminderPrefs> = {}): ReminderSnapshot {
  const data = emptyData()
  return {
    today,
    lenses: data.lenses,
    characters: data.characters,
    checklistItems: data.checklistItems,
    prefs: { ...DEFAULT_REMINDER_PREFS, ...prefs },
    ...partial,
  }
}

describe('Colour Con condition checks', () => {
  it('is due 14 days after the last check, or after the lens was added', () => {
    expect(lensCheckDue(lens({ lastCheckedOn: '2026-11-17' }), today)).toBe(true)
    expect(lensCheckDue(lens({ lastCheckedOn: '2026-11-18' }), today)).toBe(false)
    expect(lensCheckDue(lens({ lastCheckedOn: '', createdAt: '2026-11-17T02:00:00.000Z' }), today)).toBe(true)
    expect(lensCheckDue(lens({ condition: 'dried', lastCheckedOn: '2026-11-01' }), today)).toBe(false)
    expect(lensCheckDue(lens({ condition: 'retired', lastCheckedOn: '' }), today)).toBe(false)
  })
})

describe('reminder rules', () => {
  it('warns in the app for the 30-day window, expired pairs, upcoming 出角, unfinished wigs, and overdue checks', () => {
    const items = collectReminders(
      snapshot({
        lenses: [
          lens({ id: '11111111-1111-7111-8111-111111111111', colour: '灰', openedOn: '2026-11-10', cycleDays: 30, lastCheckedOn: '2026-11-20' }),
          lens({ id: '22222222-2222-7222-8222-222222222222', colour: '棕', openedOn: '2026-10-01', cycleDays: 30, lastCheckedOn: today, createdAt: '2026-10-01T00:00:00.000Z' }),
          lens({ id: '33333333-3333-7333-8333-333333333333', colour: '已乾', condition: 'dried', openedOn: '2026-10-01', cycleDays: 30 }),
          lens({ id: '44444444-4444-7444-8444-444444444444', colour: '未開', openedOn: '', lastCheckedOn: '', createdAt: '2026-11-01T02:00:00.000Z' }),
        ],
        characters: [
          role({ planDay: '5' }),
          role({ id: 'aaaaaaaa-aaaa-7aaa-8aaa-aaaaaaaaaaaa', name: '太遠', version: '', planDay: '20' }),
          role({ id: 'bbbbbbbb-bbbb-7bbb-8bbb-bbbbbbbbbbbc', name: '只有月份', version: '', planDay: '' }),
        ],
        checklistItems: [wig(), wig({ id: 'eeeeeeee-eeee-7eee-8eee-eeeeeeeeeeee', listType: 'publish', category: 'look', label: '出片', scheduleMonth: '' })],
      }),
      'app',
    )
    expect(items.map((item) => `${item.kind}:${item.title}:${item.tab}`)).toEqual([
      'lens_expiry:Colour Con 已過期:gear',
      'lens_check:檢查 Colour Con:gear',
      'appearance:出角還有 4 日:dashboard',
      'lens_expiry:Colour Con 即將到期:gear',
      'wig:本月整毛未完成:gear',
    ])
    expect(items.find((item) => item.title === 'Colour Con 即將到期')?.body).toContain('灰')
    expect(items.some((item) => item.body.includes('已乾') || item.body.includes('太遠') || item.body.includes('出片'))).toBe(false)
  })

  it('sends push on the 7-day and 1-day marks, month start and mid-month, and once per check cycle', () => {
    const grey = lens({ lastCheckedOn: '2026-11-17', openedOn: '', cycleDays: 180 })
    const week = collectReminders(snapshot({ lenses: [grey], characters: [role({ planDay: '8' })], checklistItems: [wig()] }), 'push')
    expect(week.map((item) => item.dedupeKey)).toEqual([
      `lens-check:${grey.id}:2026-11-17`,
      'appearance-week:cccccccc-cccc-7ccc-8ccc-cccccccccccc:2026-12-08',
      'wig-start:2026-12',
    ])

    const tomorrow = collectReminders(
      snapshot({ today: '2026-12-07', characters: [role({ planDay: '8' })], checklistItems: [wig({ done: true })] }),
      'push',
    )
    expect(tomorrow.map((item) => item.title)).toEqual(['明日出角'])

    const mid = collectReminders(snapshot({ today: '2026-12-16', checklistItems: [wig()] }), 'push')
    expect(mid.map((item) => item.dedupeKey)).toEqual(['wig-mid:2026-12'])

    const quiet = collectReminders(snapshot({ today: '2026-12-10', checklistItems: [wig()], lenses: [lens({ lastCheckedOn: '2026-12-01', openedOn: '' })] }), 'push')
    expect(quiet).toEqual([])
  })

  it('respects the settings toggles and bundles a pile of condition checks', () => {
    const due = [0, 1, 2, 3].map((index) =>
      lens({
        id: `bbbbbbbb-bbbb-7bbb-8bbb-bbbbbbbbbbb${index}`,
        colour: `色${index}`,
        lastCheckedOn: '2026-11-01',
        openedOn: '',
      }),
    )
    expect(collectReminders(snapshot({ lenses: due }), 'app')).toHaveLength(4)
    expect(collectReminders(snapshot({ lenses: due }, { lensCheck: false }), 'app')).toEqual([])
    const notes = bundlePush(collectReminders(snapshot({ lenses: due }), 'push'))
    expect(notes).toHaveLength(1)
    expect(notes[0]?.body).toContain('4 對')
    expect(notes[0]?.dedupeKeys).toHaveLength(4)
  })
})
