import { useState, type FormEvent } from 'react'
import { useStudio } from '../context/StudioContext'
import type { Character, CharacterDraft, CharacterStatus, HandmadeCategory, ShoppingCategory } from '../types'
import { HANDMADE_CATEGORIES, PLAN_MONTHS, SHOPPING_CATEGORIES, VERSION_SUGGESTIONS, handmadeLabel, priorityLabel, shoppingLabel } from '../lib/constants'
import { hkMonth, hkYear, monthControlValue, monthFieldValue, normalizePlanDay } from '../lib/dates'
import { monthYear, planMonth, planWhenLabel, planYearChoices, prepChecklist, prepPercent } from '../lib/domain'
import { CharacterMedia } from './CharacterMedia'
import { messageOf, ProgressBar, useConfirm } from './ui'

const STATUS_LABEL: Record<CharacterStatus, string> = {
  wishlist: '靈感池',
  preparing: '籌備中',
  cosplayed: '已出待出片',
  archived: '已完結',
}

export function CharacterCard({ character }: { character: Character }) {
  const { data, saveChecklistItem, deleteChecklistItem, deleteCharacter } = useStudio()
  const { ask, dialog } = useConfirm()
  const items = data.checklistItems
    .filter((item) => item.characterId === character.id)
    .slice()
    .sort((left, right) => left.sortOrder - right.sortOrder)
  const shopping = items.filter((item) => item.listType === 'shopping')
  const handmade = items.filter((item) => item.listType === 'handmade')
  const publish = items.filter((item) => item.listType === 'publish')
  const prep = prepChecklist(items)
  const percent = prepPercent(prep)
  const doneCount = prep.filter((item) => item.done).length

  return (
    <article className="card">
      <div className="split">
        <div>
          <h3>{character.name}</h3>
          <p className="muted">{character.series || '未填作品'}</p>
        </div>
        <span className="tag">{STATUS_LABEL[character.status]}</span>
      </div>
      <div className="meta">
        <span className="tag">{planWhenLabel(character)}</span>
        {character.version ? <span className="tag">{character.version}</span> : <span className="tag">未填版本</span>}
        <span className="tag">{character.gender === 'female' ? 'Female' : 'Male'}</span>
        <span className="tag">{character.venue || '未定場地'}</span>
        {character.isCollab ? <span className="tag gold">雙人合作 with frd</span> : null}
      </div>
      <ProgressBar value={percent ?? 0} label={percent === null ? '籌備完成度 · 尚未加入清單' : `籌備完成度 · ${doneCount}/${items.length}`} />
      <ChecklistBlock
        title={`🛒 購物清單 ${countLabel(shopping)}`}
        items={shopping}
        kind="shopping"
        character={character}
        onSave={saveChecklistItem}
        onDelete={(id) => ask('刪除清單項目？', '此項目會從角色卡片移除。', () => deleteChecklistItem(id))}
      />
      <ChecklistBlock
        title={`✂️ 手作／整毛 ${countLabel(handmade)}`}
        items={handmade}
        kind="handmade"
        character={character}
        onSave={saveChecklistItem}
        onDelete={(id) => ask('刪除清單項目？', '此項目會從角色卡片和整毛月曆移除。', () => deleteChecklistItem(id))}
      />
      <ChecklistBlock
        title={`出片清單 ${countLabel(publish)}`}
        items={publish}
        kind="publish"
        character={character}
        onSave={saveChecklistItem}
        onDelete={(id) => ask('刪除清單項目？', '此項目會從角色卡片移除，唔會改年度出片目標。', () => deleteChecklistItem(id))}
      />
      <CharacterMedia character={character} />
      <div className="row-actions" style={{ marginTop: 12 }}>
        <EditCharacter character={character} />
        <button
          className="btn danger"
          type="button"
          onClick={() =>
            ask(
              '刪除角色？',
              '會一併刪除購物、手作／整毛、出片清單同參考相片。已連結的 post 和舊出角紀錄會保留，但不再綁定此角色。',
              () => deleteCharacter(character.id),
            )
          }
        >
          刪除
        </button>
      </div>
      {dialog}
    </article>
  )
}

function countLabel(items: { done: boolean }[]): string {
  if (items.length === 0) return '0'
  return `${items.filter((item) => item.done).length}/${items.length}`
}

function ChecklistBlock({
  title,
  items,
  kind,
  character,
  onSave,
  onDelete,
}: {
  title: string
  items: ReturnType<typeof useStudio>['data']['checklistItems']
  kind: 'shopping' | 'handmade' | 'publish'
  character: Character
  onSave: ReturnType<typeof useStudio>['saveChecklistItem']
  onDelete: (id: string) => void
}) {
  const [label, setLabel] = useState('')
  const [category, setCategory] = useState(kind === 'shopping' ? 'costume' : 'craft')
  const [month, setMonth] = useState(() => monthFieldValue(character.expectedMonth || hkMonth()))
  const [priority, setPriority] = useState(2)
  const [error, setError] = useState<string | null>(null)

  async function add(event: FormEvent) {
    event.preventDefault()
    setError(null)
    try {
      await onSave({
        characterId: character.id,
        listType: kind,
        category: kind === 'publish' ? 'look' : category,
        label,
        done: false,
        scheduleMonth: kind === 'handmade' && category === 'wig' ? month : '',
        priority: kind === 'handmade' ? priority : 2,
      })
      setLabel('')
    } catch (caught) {
      setError(messageOf(caught))
    }
  }

  return (
    <details className="list-block" open>
      <summary>{title}</summary>
      <div className="stack">
        {items.length === 0 ? <p className="muted">尚未加入項目。</p> : null}
        {items.map((item) => (
          <div className="check-row" key={item.id}>
            <input
              type="checkbox"
              checked={item.done}
              aria-label={`完成 ${item.label}`}
              onChange={() =>
                void onSave(
                  {
                    characterId: item.characterId,
                    listType: item.listType,
                    category: item.category,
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
              aria-label="項目名稱"
              defaultValue={item.label}
              key={`${item.id}-${item.updatedAt}`}
              onBlur={(event) => {
                const next = event.target.value.trim()
                if (!next || next === item.label) {
                  event.target.value = item.label
                  return
                }
                void onSave(
                  {
                    characterId: item.characterId,
                    listType: item.listType,
                    category: item.category,
                    label: next,
                    done: item.done,
                    scheduleMonth: item.scheduleMonth,
                    priority: item.priority,
                  },
                  item,
                )
              }}
            />
            <div className="inline-actions">
              {kind === 'shopping' ? <span className="tag">{shoppingLabel(item.category)}</span> : null}
              {kind === 'handmade' ? <span className="tag">{handmadeLabel(item.category)}</span> : null}
              {item.category === 'wig' && kind === 'handmade' ? <span className="tag">{item.scheduleMonth || '未排月'} · {priorityLabel(item.priority)}</span> : null}
              <button className="btn quiet" type="button" onClick={() => onDelete(item.id)}>
                刪除
              </button>
            </div>
          </div>
        ))}
        <form className="add-row" onSubmit={(event) => void add(event)}>
          {kind === 'shopping' ? (
            <select value={category} aria-label="購物分類" onChange={(event) => setCategory(event.target.value as ShoppingCategory)}>
              {SHOPPING_CATEGORIES.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
          ) : null}
          {kind === 'handmade' ? (
            <select value={category} aria-label="手作或整毛" onChange={(event) => setCategory(event.target.value as HandmadeCategory)}>
              {HANDMADE_CATEGORIES.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
          ) : null}
          <input
            value={label}
            onChange={(event) => setLabel(event.target.value)}
            placeholder={kind === 'shopping' ? '例如：雲肩' : kind === 'publish' ? '例如：同行任務' : '例如：修剪劉海'}
            aria-label="新項目"
          />
          {kind === 'handmade' && category === 'wig' ? (
            <>
              <input
                type="month"
                value={month}
                aria-label="整毛月份"
                onChange={(event) => setMonth(monthControlValue(event.target.value))}
                onBlur={(event) => setMonth(monthFieldValue(event.target.value))}
              />
              <select value={priority} aria-label="優先" onChange={(event) => setPriority(Number(event.target.value))}>
                <option value={1}>高</option>
                <option value={2}>中</option>
                <option value={3}>低</option>
              </select>
            </>
          ) : null}
          <button className="btn quiet" type="submit">
            加入
          </button>
        </form>
        {error ? <p className="form-error">{error}</p> : null}
      </div>
    </details>
  )
}

function EditCharacter({ character }: { character: Character }) {
  const { saveCharacter } = useStudio()
  const [open, setOpen] = useState(false)
  return (
    <>
      <button className="btn quiet" type="button" onClick={() => setOpen(true)}>
        編輯
      </button>
      {open ? (
        <CharacterForm
          title="編輯角色"
          initial={character}
          onClose={() => setOpen(false)}
          onSubmit={async (draft) => {
            await saveCharacter(draft, character.id)
            setOpen(false)
          }}
        />
      ) : null}
    </>
  )
}

export function CharacterForm({
  title,
  initial,
  onClose,
  onSubmit,
}: {
  title: string
  initial: CharacterDraft
  onClose: () => void
  onSubmit: (draft: CharacterDraft) => Promise<void>
}) {
  const { data } = useStudio()
  const [draft, setDraft] = useState(initial)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const todayYear = hkYear()
  const yearOptions = planYearChoices(draft.planYear, todayYear, [
    monthYear(draft.expectedMonth),
    ...data.characters.flatMap((character) => [character.planYear, monthYear(character.expectedMonth)]),
  ])

  function changeYear(planYear: string) {
    setError(null)
    setDraft((current) => {
      const month = planMonth(current.expectedMonth)
      const expectedMonth = planYear && month ? `${planYear}-${month}` : ''
      return {
        ...current,
        planYear,
        expectedMonth,
        planDay: planYear && month ? current.planDay : '',
      }
    })
  }

  function changePlanMonth(month: string) {
    setError(null)
    setDraft((current) => {
      if (!month) return { ...current, expectedMonth: '', planDay: '' }
      const year = current.planYear || String(todayYear)
      return { ...current, planYear: year, expectedMonth: `${year}-${month}` }
    })
  }

  function commitDay(value: string) {
    if (!value.trim()) {
      setDraft((current) => ({ ...current, planDay: '' }))
      setError(null)
      return
    }
    try {
      const planDay = normalizePlanDay(value, draft.planYear, draft.expectedMonth)
      setDraft((current) => ({ ...current, planDay }))
      setError(null)
    } catch (caught) {
      setError(messageOf(caught))
    }
  }

  const datePreview = (() => {
    try {
      return planWhenLabel({
        ...draft,
        planDay: normalizePlanDay(draft.planDay, draft.planYear, draft.expectedMonth),
      })
    } catch {
      return planWhenLabel({ ...draft, planDay: '' })
    }
  })()

  async function submit(event: FormEvent) {
    event.preventDefault()
    setSaving(true)
    setError(null)
    try {
      await onSubmit(draft)
    } catch (caught) {
      setError(messageOf(caught))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <form className="modal" onSubmit={(event) => void submit(event)} onMouseDown={(event) => event.stopPropagation()}>
        <h2>{title}</h2>
        {error ? <p className="form-error">{error}</p> : null}
        <label className="field">
          <span>角色名稱</span>
          <input required value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} autoFocus />
        </label>
        <label className="field">
          <span>作品</span>
          <input value={draft.series} onChange={(event) => setDraft({ ...draft, series: event.target.value })} />
        </label>
        <label className="field">
          <span>版本（私服 / 古風 / 性轉，或自訂）</span>
          <input value={draft.version} onChange={(event) => setDraft({ ...draft, version: event.target.value })} />
        </label>
        <div className="pill-row" style={{ marginBottom: 12 }}>
          {VERSION_SUGGESTIONS.map((version) => (
            <button key={version} className={draft.version === version ? 'pill on' : 'pill'} type="button" onClick={() => setDraft({ ...draft, version })}>
              {version}
            </button>
          ))}
        </div>
        <div className="pill-row" style={{ marginBottom: 12 }}>
          <button className={draft.gender === 'female' ? 'pill on' : 'pill'} type="button" onClick={() => setDraft({ ...draft, gender: 'female' })}>
            Female
          </button>
          <button className={draft.gender === 'male' ? 'pill on' : 'pill'} type="button" onClick={() => setDraft({ ...draft, gender: 'male' })}>
            Male
          </button>
        </div>
        <label className="field">
          <span>狀態</span>
          <select value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value as CharacterStatus })}>
            <option value="wishlist">靈感池 Wishlist</option>
            <option value="preparing">籌備中 Preparing</option>
            <option value="cosplayed">已出待出片 Cosplayed</option>
            <option value="archived">已完結 Archived</option>
          </select>
        </label>
        <label className="field">
          <span>年份</span>
          <select value={draft.planYear} onChange={(event) => changeYear(event.target.value)}>
            <option value="">待定</option>
            {yearOptions.map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>月份</span>
          <select value={planMonth(draft.expectedMonth)} onChange={(event) => changePlanMonth(event.target.value)}>
            <option value="">待定</option>
            {PLAN_MONTHS.map((month) => (
              <option key={month.id} value={month.id}>
                {month.label}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>日子（可留空）</span>
          <input
            type="text"
            inputMode="numeric"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="done"
            maxLength={10}
            placeholder="例如 15"
            aria-label="日子"
            value={draft.planDay}
            onChange={(event) => {
              const value = event.target.value
              setDraft((current) => ({ ...current, planDay: value }))
              setError(null)
            }}
            onBlur={(event) => commitDay(event.target.value)}
          />
        </label>
        <p className="muted">未確定日子可以留空。清除日子唔會清走年份同月份。顯示：{datePreview}</p>
        {draft.planDay ? (
          <div className="row-actions">
            <button className="btn quiet" type="button" onClick={() => commitDay('')}>
              清除日子
            </button>
          </div>
        ) : null}
        <label className="field">
          <span>場地</span>
          <input value={draft.venue} onChange={(event) => setDraft({ ...draft, venue: event.target.value })} />
        </label>
        <label className="check-line">
          <input type="checkbox" checked={draft.isCollab} onChange={(event) => setDraft({ ...draft, isCollab: event.target.checked })} />
          <span>雙人合作 with frd</span>
        </label>
        <div className="row-actions">
          <button className="btn quiet" type="button" onClick={onClose}>
            取消
          </button>
          <button className="btn primary" type="submit" disabled={saving}>
            儲存角色
          </button>
        </div>
      </form>
    </div>
  )
}
