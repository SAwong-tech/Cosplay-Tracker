import { useEffect, useState, type FormEvent } from 'react'
import { useStudio } from '../context/StudioContext'
import type { Appearance, TabId } from '../types'
import { conditionLabel, cycleLabel } from '../lib/constants'
import { countdownLabel, expiryState, formatDisplayDate, formatDisplayMonth, hkDate, hkMonth, hkYear, lensExpiry } from '../lib/dates'
import {
  characterLabel,
  characterName,
  compareLenses,
  goalForYear,
  isWigTask,
  pastAppearances,
  publishedInYear,
  sortedCharacters,
  sortWigTasks,
  upcomingAppearances,
} from '../lib/domain'
import { lensCheckDue, type StudioReminder } from '../lib/reminders'
import { PageIntro } from '../components/Layout'
import { LensCover } from '../components/LensMedia'
import { ReminderBoard } from '../components/Reminders'
import { EmptyState, Field, Modal, ProgressBar, cx, messageOf, useConfirm } from '../components/ui'

export function Dashboard({
  onOpen,
  focus,
}: {
  onOpen: (tab: TabId, reminder?: StudioReminder) => void
  focus: { lensId: string; focus: '' | 'wig' | 'appearance' } | null
}) {
  const { data, saveGoal, saveChecklistItem, saveAppearance, deleteAppearance } = useStudio()
  const today = hkDate()
  const saved = goalForYear(data.goals, hkYear())
  const [year, setYear] = useState(saved.year)
  const [target, setTarget] = useState(saved.igTarget)
  const [goalError, setGoalError] = useState<string | null>(null)
  const count = publishedInYear(data.igPosts, year)
  const ratio = target > 0 ? Math.round((count / target) * 100) : 0
  const lenses = data.lenses.slice().sort((left, right) => compareLenses(left, right, today))
  const month = hkMonth()
  const wigs = sortWigTasks(data.checklistItems.filter((item) => isWigTask(item) && item.scheduleMonth === month))
  const upcoming = upcomingAppearances(data.appearances, today)
  const past = pastAppearances(data.appearances, today)
  const { ask, dialog } = useConfirm()
  const [editing, setEditing] = useState<Appearance | null | 'new'>(null)
  useEffect(() => {
    if (focus?.focus !== 'appearance') return
    document.getElementById('appearance-board')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [focus])

  async function persistGoal(event: FormEvent) {
    event.preventDefault()
    setGoalError(null)
    try {
      await saveGoal(year, target)
    } catch (error) {
      setGoalError(messageOf(error))
    }
  }

  return (
    <>
      <PageIntro title="總覽儀表板" lede="今年的出片進度、Colour Con 到期、本月整毛，以及即將到來的出角。" />
      <ReminderBoard place="dashboard" onOpen={onOpen} />
      <div className="card-grid">
        <section className="card hero span-2">
          <p className="eyebrow">IG</p>
          <h2>年度出片目標</h2>
          <p className="muted">預設每年 80 篇。已發佈 {count} 篇，完成 {ratio}%。</p>
          <ProgressBar value={ratio} label={`${count} / ${target} 篇`} />
          <form className="goal-grid" onSubmit={(event) => void persistGoal(event)}>
            <Field label="年份">
              <input
                type="number"
                min={2000}
                max={2100}
                value={year}
                onChange={(event) => {
                  const nextYear = Number(event.target.value)
                  setYear(nextYear)
                  setTarget(goalForYear(data.goals, nextYear).igTarget)
                }}
              />
            </Field>
            <Field label="目標篇數">
              <input type="number" min={1} max={999} value={target} onChange={(event) => setTarget(Number(event.target.value))} />
            </Field>
            <button className="btn gold" type="submit">
              儲存目標
            </button>
          </form>
          {goalError ? <p className="form-error">{goalError}</p> : null}
        </section>

        <section className="span-2">
          <div className="section-head">
            <h2>Colour Con 到期</h2>
            <button className="btn quiet" type="button" onClick={() => onOpen('gear')}>
              美瞳與假髮管家
            </button>
          </div>
          <p className="muted" style={{ marginBottom: 10 }}>
            30 日內到期以金色 #d2c296 提醒；已過期以淡紅標示。今日以香港時間計算。
          </p>
          {lenses.length === 0 ? (
            <EmptyState title="未有美瞳" body="加入開封日與佩戴週期後，到期倒數會出現在這裡。" action={<button className="btn primary" type="button" onClick={() => onOpen('gear')}>前往美瞳與假髮管家</button>} />
          ) : (
            <div className="card-grid">
              {lenses.map((lens) => {
                const expiry = lensExpiry(lens)
                const state = expiryState(expiry, today)
                return (
                  <article key={lens.id} className={cx('card', 'lens-card', `is-${state}`)}>
                    <LensCover lensId={lens.id} />
                    <div className="split">
                      <h3>{lens.colour}</h3>
                      <span className="tag-row">
                        {state === 'soon' ? <span className="tag gold">30 日內到期</span> : null}
                        {state === 'expired' ? <span className="tag red">已過期</span> : null}
                        {state === 'unopened' ? <span className="tag">未開封</span> : null}
                        {lens.condition !== 'ok' ? (
                          <span className={cx('tag', lens.condition === 'dried' && 'red', lens.condition === 'low_solution' && 'gold')}>
                            {conditionLabel(lens.condition)}
                          </span>
                        ) : null}
                        {lensCheckDue(lens, today) ? <span className="tag gold">請檢查</span> : null}
                      </span>
                    </div>
                    <p>{countdownLabel(expiry, today)}</p>
                    <p className="muted">{cycleLabel(lens.cycleDays)}</p>
                    <p className="muted">開封 {lens.openedOn ? formatDisplayDate(lens.openedOn) : '未填'}</p>
                    <p className="muted">到期 {expiry ? formatDisplayDate(expiry) : '開封後才計算'}</p>
                  </article>
                )
              })}
            </div>
          )}
        </section>

        <section className="card">
          <h2>本月整毛優先</h2>
          <p className="muted">{formatDisplayMonth(month)}</p>
          {wigs.length === 0 ? <p className="muted">本月未有整毛項目。</p> : null}
          <div className="stack" style={{ marginTop: 10 }}>
            {wigs.map((item) => (
              <label className="check-line" key={item.id}>
                <input
                  type="checkbox"
                  checked={item.done}
                  onChange={() =>
                    void saveChecklistItem(
                      {
                        characterId: item.characterId,
                        listType: 'handmade',
                        category: 'wig',
                        label: item.label,
                        done: !item.done,
                        scheduleMonth: item.scheduleMonth,
                        priority: item.priority,
                      },
                      item,
                    )
                  }
                />
                <span>
                  {item.label}
                  <span className="muted"> · {characterName(data.characters, item.characterId)} · {item.priority === 1 ? '高' : item.priority === 3 ? '低' : '中'}</span>
                </span>
              </label>
            ))}
          </div>
        </section>

        <section className="card" id="appearance-board">
          <div className="split">
            <h2>即將出角</h2>
            <button className="btn quiet" type="button" onClick={() => setEditing('new')}>
              新增
            </button>
          </div>
          {upcoming.length === 0 ? <p className="muted">未有未來的出角。</p> : null}
          <div className="stack" style={{ marginTop: 10 }}>
            {upcoming.map((item) => (
              <AppearanceRow
                key={item.id}
                item={item}
                name={characterName(data.characters, item.characterId)}
                onEdit={() => setEditing(item)}
                onDelete={() => ask('刪除出角？', '這筆行程會從儀表板移除。', () => deleteAppearance(item.id))}
              />
            ))}
          </div>
          {past.length > 0 ? (
            <details className="list-block">
              <summary>已過去的出角</summary>
              <div className="stack">
                {past.map((item) => (
                  <AppearanceRow
                    key={item.id}
                    item={item}
                    name={characterName(data.characters, item.characterId)}
                    onEdit={() => setEditing(item)}
                    onDelete={() => ask('刪除出角？', '這筆行程會從儀表板移除。', () => deleteAppearance(item.id))}
                  />
                ))}
              </div>
            </details>
          ) : null}
        </section>
      </div>
      {editing ? (
        <AppearanceForm
          initial={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSubmit={async (draft) => {
            await saveAppearance(draft, editing === 'new' ? undefined : editing)
            setEditing(null)
          }}
        />
      ) : null}
      {dialog}
    </>
  )
}

function AppearanceRow({
  item,
  name,
  onEdit,
  onDelete,
}: {
  item: Appearance
  name: string
  onEdit: () => void
  onDelete: () => void
}) {
  return (
    <article>
      <strong>{item.title}</strong>
      <p className="muted">
        {formatDisplayDate(item.eventDate)} · {item.venue || '未定場地'} · {name}
      </p>
      {item.notes ? <p>{item.notes}</p> : null}
      <div className="row-actions">
        <button className="btn quiet" type="button" onClick={onEdit}>編輯</button>
        <button className="btn danger" type="button" onClick={onDelete}>刪除</button>
      </div>
    </article>
  )
}

function AppearanceForm({
  initial,
  onClose,
  onSubmit,
}: {
  initial: Appearance | null
  onClose: () => void
  onSubmit: (draft: { characterId: string | null; title: string; eventDate: string; venue: string; notes: string }) => Promise<void>
}) {
  const { data } = useStudio()
  const [title, setTitle] = useState(initial?.title ?? '')
  const [eventDate, setEventDate] = useState(initial?.eventDate ?? hkDate())
  const [venue, setVenue] = useState(initial?.venue ?? '')
  const [notes, setNotes] = useState(initial?.notes ?? '')
  const [characterId, setCharacterId] = useState(initial?.characterId ?? '')
  const [error, setError] = useState<string | null>(null)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    try {
      await onSubmit({ characterId: characterId || null, title, eventDate, venue, notes })
    } catch (caught) {
      setError(messageOf(caught))
    }
  }

  return (
    <Modal title={initial ? '編輯出角' : '新增出角'} onClose={onClose}>
      <form onSubmit={(event) => void submit(event)}>
        {error ? <p className="form-error">{error}</p> : null}
        <Field label="名稱">
          <input required value={title} onChange={(event) => setTitle(event.target.value)} autoFocus />
        </Field>
        <Field label="日期">
          <input required type="date" value={eventDate} onChange={(event) => setEventDate(event.target.value)} />
        </Field>
        <Field label="場地">
          <input value={venue} onChange={(event) => setVenue(event.target.value)} />
        </Field>
        <Field label="角色（可留空）">
          <select value={characterId} onChange={(event) => setCharacterId(event.target.value)}>
            <option value="">不連結角色</option>
            {sortedCharacters(data.characters).map((character) => (
              <option key={character.id} value={character.id}>
                {characterLabel(character)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="備註">
          <textarea value={notes} onChange={(event) => setNotes(event.target.value)} />
        </Field>
        <div className="row-actions">
          <button className="btn quiet" type="button" onClick={onClose}>取消</button>
          <button className="btn primary" type="submit">儲存出角</button>
        </div>
      </form>
    </Modal>
  )
}
