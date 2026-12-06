import { useEffect, useState, type FormEvent } from 'react'
import { useStudio } from '../context/StudioContext'
import type { Lens, LensCondition, TabId } from '../types'
import { LENS_CONDITIONS, LENS_CYCLES, conditionLabel, cycleLabel, priorityLabel } from '../lib/constants'
import { countdownLabel, expiryState, formatDisplayDate, formatDisplayMonth, hkDate, hkMonth, knownCycle, lensExpiry, monthControlValue, monthFieldValue, shiftMonth } from '../lib/dates'
import { characterLabel, characterName, compareLenses, isWigTask, sortedCharacters, sortWigTasks } from '../lib/domain'
import { lensCheckAnchor, lensCheckDue, nextLensCheck, type StudioReminder } from '../lib/reminders'
import { PageIntro } from '../components/Layout'
import { LensPhotoStrip } from '../components/LensMedia'
import { ReminderBoard } from '../components/Reminders'
import { EmptyState, Field, Modal, cx, messageOf, useConfirm } from '../components/ui'

export function Gear({
  focus,
  onOpen,
}: {
  focus: { lensId: string; focus: '' | 'wig' | 'appearance' } | null
  onOpen: (tab: TabId, reminder?: StudioReminder) => void
}) {
  const { data, saveLens, deleteLens, saveChecklistItem, deleteChecklistItem } = useStudio()
  const today = hkDate()
  const [editing, setEditing] = useState<Lens | 'new' | null>(null)
  const [month, setMonth] = useState(hkMonth())
  const { ask, dialog } = useConfirm()
  const lenses = data.lenses.slice().sort((left, right) => compareLenses(left, right, today))
  useEffect(() => {
    if (!focus) return
    const id = focus.lensId ? `lens-${focus.lensId}` : focus.focus === 'wig' ? 'wig-board' : ''
    if (!id) return
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [focus])
  const scheduled = sortWigTasks(data.checklistItems.filter((item) => isWigTask(item) && item.scheduleMonth === month))
  const unscheduled = sortWigTasks(data.checklistItems.filter((item) => isWigTask(item) && !item.scheduleMonth))

  return (
    <>
      <PageIntro
        title="美瞳與假髮管家"
        lede="美瞳由開封日自動計算到期日。每兩星期檢查一次護理液和乾濕，也可以貼上訂購相片。整毛清單按月排好，也會回到角色卡片。"
      />
      <ReminderBoard place="gear" onOpen={onOpen} />
      <div className="section-head">
        <h2>美瞳</h2>
        <button className="btn primary" type="button" onClick={() => setEditing('new')}>
          新增美瞳
        </button>
      </div>
      {lenses.length === 0 ? (
        <EmptyState title="未有美瞳" body="填上顏色、週期和開封日。30 日內到期會在總覽變成金色提醒。" />
      ) : (
        <div className="card-grid">
          {lenses.map((lens) => {
            const expiry = lensExpiry(lens)
            const state = expiryState(expiry, today)
            return (
              <article
                key={lens.id}
                id={`lens-${lens.id}`}
                className={cx('card', 'lens-card', `is-${state}`, focus?.lensId === lens.id && 'is-focused', lensCheckDue(lens, today) && 'is-due')}
              >
                <div className="split">
                  <h3>{lens.colour}</h3>
                  <span className="tag-row">
                    {state === 'soon' ? <span className="tag gold">30 日內到期</span> : null}
                    {state === 'expired' ? <span className="tag red">已過期</span> : null}
                    <span className={cx('tag', lens.condition === 'dried' && 'red', lens.condition === 'low_solution' && 'gold')}>
                      {conditionLabel(lens.condition)}
                    </span>
                  </span>
                </div>
                <p>{countdownLabel(expiry, today)}</p>
                <p className="muted">{cycleLabel(lens.cycleDays)}</p>
                <p className="muted">開封 {lens.openedOn ? formatDisplayDate(lens.openedOn) : '未開封'}</p>
                <p className="muted">到期 {expiry ? formatDisplayDate(expiry) : '未計算'}</p>
                <p className="muted">
                  上次檢查 {lens.lastCheckedOn ? formatDisplayDate(lens.lastCheckedOn) : lens.createdAt ? `未曾檢查（由 ${formatDisplayDate(lensCheckAnchor(lens, today))} 起計）` : '未曾檢查'}
                </p>
                <p className="muted">
                  {lens.condition === 'dried' || lens.condition === 'retired'
                    ? '已乾涸或已棄用的美瞳不會再提醒檢查。'
                    : lensCheckDue(lens, today)
                      ? '已超過兩星期，請檢查護理液和鏡片乾濕。'
                      : `下次檢查 ${formatDisplayDate(nextLensCheck(lens, today))}`}
                </p>
                {lens.notes ? <p>{lens.notes}</p> : null}
                <div className="pill-row" role="group" aria-label={`${lens.colour} 狀況`}>
                  {LENS_CONDITIONS.map((item) => (
                    <button
                      key={item.id}
                      className={cx('pill', lens.condition === item.id && 'on', item.id === 'dried' && 'bad', item.id === 'low_solution' && 'gold', item.id === 'retired' && 'quiet')}
                      type="button"
                      onClick={() => void saveLens(lensDraft(lens, { condition: item.id }), lens).catch(() => undefined)}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
                <div className="row-actions">
                  <button className="btn gold" type="button" onClick={() => void saveLens(lensDraft(lens, { lastCheckedOn: today }), lens).catch(() => undefined)}>
                    已檢查
                  </button>
                </div>
                <LensPhotoStrip lensId={lens.id} />
                <div className="row-actions">
                  <button className="btn quiet" type="button" onClick={() => setEditing(lens)}>編輯</button>
                  <button className="btn danger" type="button" onClick={() => ask('刪除美瞳？', '總覽的到期卡會一併消失。', () => deleteLens(lens.id))}>
                    刪除
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      )}

      <div className="section-head" id="wig-board">
        <h2>假髮整毛</h2>
      </div>
      <div className="month-switch" style={{ marginBottom: 12 }}>
        <button className="btn quiet" type="button" onClick={() => setMonth((value) => shiftMonth(value, -1))}>上一月</button>
        <strong>{formatDisplayMonth(month)}</strong>
        <button className="btn quiet" type="button" onClick={() => setMonth((value) => shiftMonth(value, 1))}>下一月</button>
        <input
          type="month"
          aria-label="整毛月份"
          value={month}
          onChange={(event) => setMonth(monthControlValue(event.target.value))}
          onBlur={(event) => setMonth(monthFieldValue(event.target.value))}
        />
      </div>
      <WigForm month={month} />
      {scheduled.length === 0 ? <p className="muted">這個月未有整毛項目。</p> : null}
      <div className="card-grid" style={{ marginTop: 12 }}>
        {scheduled.map((item) => (
          <article className="card stack" key={item.id}>
            <div className="check-row">
              <input
                type="checkbox"
                checked={item.done}
                aria-label={`完成 ${item.label}`}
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
              <input
                className="inline-label"
                aria-label="整毛項目"
                defaultValue={item.label}
                key={`${item.id}-${item.updatedAt}`}
                onBlur={(event) => {
                  const label = event.target.value.trim()
                  if (!label || label === item.label) {
                    event.target.value = item.label
                    return
                  }
                  void saveChecklistItem(
                    {
                      characterId: item.characterId,
                      listType: 'handmade',
                      category: 'wig',
                      label,
                      done: item.done,
                      scheduleMonth: item.scheduleMonth,
                      priority: item.priority,
                    },
                    item,
                  )
                }}
              />
            </div>
            <p className="muted">{characterName(data.characters, item.characterId)} · 優先{priorityLabel(item.priority)}</p>
            <div className="add-row">
              <select
                aria-label="優先"
                value={item.priority}
                onChange={(event) =>
                  void saveChecklistItem(
                    {
                      characterId: item.characterId,
                      listType: 'handmade',
                      category: 'wig',
                      label: item.label,
                      done: item.done,
                      scheduleMonth: item.scheduleMonth,
                      priority: Number(event.target.value),
                    },
                    item,
                  )
                }
              >
                <option value={1}>高</option>
                <option value={2}>中</option>
                <option value={3}>低</option>
              </select>
              <select
                aria-label="連結角色"
                value={item.characterId ?? ''}
                onChange={(event) =>
                  void saveChecklistItem(
                    {
                      characterId: event.target.value || null,
                      listType: 'handmade',
                      category: 'wig',
                      label: item.label,
                      done: item.done,
                      scheduleMonth: item.scheduleMonth,
                      priority: item.priority,
                    },
                    item,
                  )
                }
              >
                <option value="">不連結角色</option>
                {sortedCharacters(data.characters).map((character) => (
                  <option key={character.id} value={character.id}>
                    {characterLabel(character)}
                  </option>
                ))}
              </select>
            </div>
            <button className="btn danger" type="button" onClick={() => ask('刪除整毛項目？', '角色卡片上的同一項也會刪除。', () => deleteChecklistItem(item.id))}>
              刪除
            </button>
          </article>
        ))}
      </div>
      {unscheduled.length > 0 ? (
        <details className="list-block">
          <summary>未排月份的整毛</summary>
          <div className="stack">
            {unscheduled.map((item) => (
              <div className="split" key={item.id}>
                <span>{item.label} · {characterName(data.characters, item.characterId)}</span>
                <button
                  className="btn quiet"
                  type="button"
                  onClick={() =>
                    void saveChecklistItem(
                      {
                        characterId: item.characterId,
                        listType: 'handmade',
                        category: 'wig',
                        label: item.label,
                        done: item.done,
                        scheduleMonth: month,
                        priority: item.priority,
                      },
                      item,
                    )
                  }
                >
                  排入{formatDisplayMonth(month)}
                </button>
              </div>
            ))}
          </div>
        </details>
      ) : null}
      {editing ? (
        <LensForm
          initial={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSubmit={async (draft) => {
            const current = editing === 'new' ? null : editing
            await saveLens(
              {
                ...draft,
                condition: current?.condition ?? 'ok',
                lastCheckedOn: current?.lastCheckedOn ?? '',
              },
              current ?? undefined,
            )
            setEditing(null)
          }}
        />
      ) : null}
      {dialog}
    </>
  )
}

function lensDraft(lens: Lens, patch: Partial<{ condition: LensCondition; lastCheckedOn: string }>) {
  return {
    colour: lens.colour,
    cycleDays: lens.cycleDays,
    openedOn: lens.openedOn,
    notes: lens.notes,
    condition: patch.condition ?? lens.condition,
    lastCheckedOn: patch.lastCheckedOn ?? lens.lastCheckedOn,
  }
}

function WigForm({ month }: { month: string }) {
  const { data, saveChecklistItem } = useStudio()
  const [label, setLabel] = useState('')
  const [characterId, setCharacterId] = useState('')
  const [priority, setPriority] = useState(2)
  const [error, setError] = useState<string | null>(null)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    try {
      await saveChecklistItem({
        characterId: characterId || null,
        listType: 'handmade',
        category: 'wig',
        label,
        done: false,
        scheduleMonth: month,
        priority,
      })
      setLabel('')
    } catch (caught) {
      setError(messageOf(caught))
    }
  }

  return (
    <form className="card stack" onSubmit={(event) => void submit(event)}>
      <h3>加入{formatDisplayMonth(month)}的整毛</h3>
      {error ? <p className="form-error">{error}</p> : null}
      <div className="add-row">
        <input value={label} onChange={(event) => setLabel(event.target.value)} placeholder="例如：修剪空氣劉海" aria-label="整毛項目" required />
        <select value={characterId} aria-label="角色" onChange={(event) => setCharacterId(event.target.value)}>
          <option value="">不連結角色</option>
          {sortedCharacters(data.characters).map((character) => (
            <option key={character.id} value={character.id}>
              {characterLabel(character)}
            </option>
          ))}
        </select>
        <select value={priority} aria-label="優先" onChange={(event) => setPriority(Number(event.target.value))}>
          <option value={1}>高</option>
          <option value={2}>中</option>
          <option value={3}>低</option>
        </select>
        <button className="btn gold" type="submit">加入整毛</button>
      </div>
    </form>
  )
}

function LensForm({
  initial,
  onClose,
  onSubmit,
}: {
  initial: Lens | null
  onClose: () => void
  onSubmit: (draft: { colour: string; cycleDays: number; openedOn: string; notes: string }) => Promise<void>
}) {
  const [colour, setColour] = useState(initial?.colour ?? '')
  const [cycleDays, setCycleDays] = useState(initial?.cycleDays ?? 30)
  const [custom, setCustom] = useState(initial ? !knownCycle(initial.cycleDays) : false)
  const [openedOn, setOpenedOn] = useState(initial?.openedOn ?? '')
  const [notes, setNotes] = useState(initial?.notes ?? '')
  const [error, setError] = useState<string | null>(null)
  const preview = lensExpiry({ openedOn, cycleDays })

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    try {
      await onSubmit({ colour, cycleDays, openedOn, notes })
    } catch (caught) {
      setError(messageOf(caught))
    }
  }

  return (
    <Modal title={initial ? '編輯美瞳' : '新增美瞳'} onClose={onClose}>
      <form onSubmit={(event) => void submit(event)}>
        {error ? <p className="form-error">{error}</p> : null}
        <Field label="顏色">
          <input required value={colour} onChange={(event) => setColour(event.target.value)} placeholder="例如：蜜糖棕" autoFocus />
        </Field>
        <p className="muted">佩戴週期</p>
        <div className="pill-row" style={{ margin: '8px 0 12px' }}>
          {LENS_CYCLES.map((cycle) => (
            <button
              key={cycle.days}
              className={!custom && cycleDays === cycle.days ? 'pill on' : 'pill'}
              type="button"
              onClick={() => {
                setCustom(false)
                setCycleDays(cycle.days)
              }}
            >
              {cycle.label}
            </button>
          ))}
          <button className={custom ? 'pill on' : 'pill'} type="button" onClick={() => setCustom(true)}>
            自訂
          </button>
        </div>
        {custom ? (
          <Field label="自訂日數">
            <input type="number" min={1} max={3650} value={cycleDays} onChange={(event) => setCycleDays(Number(event.target.value))} />
          </Field>
        ) : null}
        <Field label="開封日期（未開封可留空）">
          <input type="date" value={openedOn} onChange={(event) => setOpenedOn(event.target.value)} />
        </Field>
        <p className="muted">到期日：{preview ? formatDisplayDate(preview) : '未開封，暫不計算'}</p>
        <Field label="備註">
          <textarea value={notes} onChange={(event) => setNotes(event.target.value)} />
        </Field>
        <div className="row-actions" style={{ marginTop: 12 }}>
          <button className="btn quiet" type="button" onClick={onClose}>取消</button>
          <button className="btn primary" type="submit">儲存美瞳</button>
        </div>
      </form>
    </Modal>
  )
}
