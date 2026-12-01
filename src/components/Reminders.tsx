import { useEffect, useState } from 'react'
import { useStudio } from '../context/StudioContext'
import type { TabId } from '../types'
import { hkDate } from '../lib/dates'
import { collectReminders, type StudioReminder } from '../lib/reminders'

const DISMISS_KEY = 'ccs-reminder-dismiss'

export function ReminderBoard({
  place,
  onOpen,
}: {
  place: 'dashboard' | 'gear'
  onOpen: (tab: TabId, reminder?: StudioReminder) => void
}) {
  const { data, reminderPrefs, saveLens } = useStudio()
  const today = hkDate()
  const [dismissed, setDismissed] = useState<string[]>(() => readDismissed())
  const [expanded, setExpanded] = useState(false)
  const reminders = collectReminders(
    {
      today,
      lenses: data.lenses,
      appearances: data.appearances,
      checklistItems: data.checklistItems,
      prefs: reminderPrefs,
    },
    'app',
  ).filter((item) => (place === 'dashboard' ? true : item.kind !== 'appearance'))
  const visible = reminders.filter((item) => !dismissed.includes(item.dedupeKey))
  const shown = expanded ? visible : visible.slice(0, 4)

  useEffect(() => {
    setDismissed(readDismissed())
  }, [today])

  if (visible.length === 0) return null

  function dismiss(key: string) {
    const next = [...readDismissed(), key]
    writeDismissed(next)
    setDismissed(next)
  }

  return (
    <section className="reminder-board" aria-label="提醒">
      <div className="section-head">
        <h2>提醒</h2>
        <button className="btn quiet" type="button" onClick={() => onOpen('settings')}>
          提醒設定
        </button>
      </div>
      {shown.map((item) => {
        const lens = item.lensId ? data.lenses.find((row) => row.id === item.lensId) : undefined
        return (
          <article key={item.dedupeKey} className={`card reminder-card is-${item.tone}`}>
            <div className="split">
              <h3>{item.title}</h3>
              <button className="btn quiet" type="button" onClick={() => dismiss(item.dedupeKey)}>
                本次關閉
              </button>
            </div>
            <p>{item.body}</p>
            <div className="row-actions">
              <button className="btn primary" type="button" onClick={() => onOpen(item.tab, item)}>
                {item.kind === 'lens_expiry' || item.kind === 'lens_check' ? '打開美瞳' : item.kind === 'wig' ? '打開整毛' : '打開出角'}
              </button>
              {item.kind === 'lens_check' && lens ? (
                <button
                  className="btn gold"
                  type="button"
                  onClick={() =>
                    void saveLens(
                      {
                        colour: lens.colour,
                        cycleDays: lens.cycleDays,
                        openedOn: lens.openedOn,
                        notes: lens.notes,
                        condition: lens.condition,
                        lastCheckedOn: today,
                      },
                      lens,
                    )
                      .then(() => dismiss(item.dedupeKey))
                      .catch(() => undefined)
                  }
                >
                  已檢查
                </button>
              ) : null}
            </div>
          </article>
        )
      })}
      {visible.length > 4 ? (
        <button className="btn quiet" type="button" onClick={() => setExpanded((value) => !value)}>
          {expanded ? '收起' : `還有 ${visible.length - 4} 項`}
        </button>
      ) : null}
    </section>
  )
}

function readDismissed(): string[] {
  try {
    const raw = sessionStorage.getItem(DISMISS_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : []
  } catch {
    return []
  }
}

function writeDismissed(keys: string[]) {
  try {
    sessionStorage.setItem(DISMISS_KEY, JSON.stringify(keys))
  } catch {
    // Ignore private-mode storage failures.
  }
}
