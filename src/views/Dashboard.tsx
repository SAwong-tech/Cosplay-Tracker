import { useEffect, useState, type FormEvent } from 'react'
import { useStudio } from '../context/StudioContext'
import type { TabId } from '../types'
import { conditionLabel, cycleLabel } from '../lib/constants'
import { countdownLabel, expiryState, formatDisplayDate, formatDisplayMonth, hkDate, hkMonth, hkYear, lensExpiry } from '../lib/dates'
import {
  appearanceCountdown,
  characterName,
  compareLenses,
  goalForYear,
  isWigTask,
  publishedInYear,
  residualAppearances,
  sortWigTasks,
  upcomingRoles,
} from '../lib/domain'
import { lensCheckDue, type StudioReminder } from '../lib/reminders'
import { PageIntro } from '../components/Layout'
import { LensCover } from '../components/LensMedia'
import { ReminderBoard } from '../components/Reminders'
import { EmptyState, Field, ProgressBar, cx, messageOf, useConfirm } from '../components/ui'

export function Dashboard({
  onOpen,
  focus,
}: {
  onOpen: (tab: TabId, reminder?: StudioReminder) => void
  focus: { lensId: string; focus: '' | 'wig' | 'appearance' } | null
}) {
  const { data, saveGoal, saveChecklistItem, deleteAppearance } = useStudio()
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
  const upcoming = upcomingRoles(data.characters, today)
  const residual = residualAppearances(data.appearances, data.characters)
  const { ask, dialog } = useConfirm()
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

        <section className="span-2" id="appearance-board">
          <div className="section-head">
            <h2>即將出角</h2>
          </div>
          <p className="muted">角色卡寫低年份、月份同日子之後，就會自動出現。過去嘅日子唔會留喺呢度。</p>
          {upcoming.length === 0 ? <p className="muted">未有已定日子嘅出角。</p> : null}
          {upcoming.length > 0 ? (
            <div className="appearance-grid">
              {upcoming.map((item) => (
                <article className="card appearance-card" key={item.characterId}>
                  <h3>{item.name}</h3>
                  <p className="appearance-count">{appearanceCountdown(item.days)}</p>
                </article>
              ))}
            </div>
          ) : null}
          {residual.length > 0 ? (
            <details className="list-block">
              <summary>舊出角紀錄</summary>
              <p className="muted">
                呢啲係以前手動新增、而角色卡未有相同完整日期嘅紀錄。唔會出現喺即將出角，亦唔會再提醒。資料仍然保留，可以喺度刪除。
              </p>
              <div className="stack">
                {residual.map((item) => (
                  <article key={item.id}>
                    <strong>{item.title}</strong>
                    <p className="muted">
                      {formatDisplayDate(item.eventDate)}
                      {item.characterId ? ` · ${characterName(data.characters, item.characterId)}` : ''}
                    </p>
                    <div className="row-actions">
                      <button
                        className="btn danger"
                        type="button"
                        onClick={() => ask('刪除舊出角紀錄？', '呢筆手動紀錄會從備份入面移除。角色卡唔會受影響。', () => deleteAppearance(item.id))}
                      >
                        刪除
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </details>
          ) : null}
        </section>
      </div>
      {dialog}
    </>
  )
}

