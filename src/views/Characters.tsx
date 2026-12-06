import { useEffect, useState } from 'react'
import { useStudio } from '../context/StudioContext'
import type { Character, CharacterStatus, Gender } from '../types'
import { CHARACTER_STATUSES } from '../lib/constants'
import { hkYear } from '../lib/dates'
import {
  characterLabel,
  groupCharactersByStatus,
  listedCharacters,
  listedPlanYears,
  matchesDirectoryQuery,
  matchesPlanYear,
  planWhenLabel,
  type CharacterFilters,
  type CharacterScope,
} from '../lib/domain'
import { PageIntro } from '../components/Layout'
import { CharacterCard, CharacterForm } from '../components/CharacterCard'
import { EmptyState } from '../components/ui'

export function Characters() {
  const { data, saveCharacter } = useStudio()
  const [status, setStatus] = useState<CharacterScope>('preparing')
  const [genders, setGenders] = useState<Gender[]>([])
  const [missingShopping, setMissingShopping] = useState(false)
  const [missingHandmade, setMissingHandmade] = useState(false)
  const [collabOnly, setCollabOnly] = useState(false)
  const [creating, setCreating] = useState(false)
  const [openedId, setOpenedId] = useState<string | null>(null)
  const [year, setYear] = useState<'all' | 'unset' | string>('all')

  const filters: CharacterFilters = { genders, missingShopping, missingHandmade, collabOnly }
  const inYear = data.characters.filter((character) => matchesPlanYear(character, year))
  const listed = listedCharacters(data.characters, data.checklistItems, status, year, filters)
  const opened = data.characters.find((character) => character.id === openedId) ?? null
  const yearLabel = year === 'all' ? '全部年份' : year === 'unset' ? '待定' : year
  const createStatus: CharacterStatus = status === 'all' ? 'preparing' : status

  function toggleGender(gender: Gender) {
    setGenders((current) => (current.includes(gender) ? current.filter((item) => item !== gender) : [...current, gender]))
  }

  return (
    <>
      <PageIntro title="角色管理中心" lede="由靈感到完結。揀「全部」就一次過睇靈感池、籌備中、已出待出片同已完結。角色名單跟住目前嘅狀態、年份同篩選，搜尋只喺呢批名稱入面找。每張卡片可以揀年份同月份，卡片同名單都由最近的年份月份排起，待定放在後面。點名稱打開完整卡片。" />
      <YearSwitch year={year} onYear={setYear} characters={data.characters} />
      <div className="segment" role="tablist" aria-label="角色狀態">
        <button
          className={status === 'all' ? 'pill on' : 'pill'}
          type="button"
          role="tab"
          aria-selected={status === 'all'}
          onClick={() => setStatus('all')}
        >
          全部 All {inYear.length}
        </button>
        {CHARACTER_STATUSES.map((item) => {
          const count = inYear.filter((character) => character.status === item.id).length
          return (
            <button
              key={item.id}
              className={status === item.id ? 'pill on' : 'pill'}
              type="button"
              role="tab"
              aria-selected={status === item.id}
              onClick={() => setStatus(item.id)}
            >
              {item.label} {item.hint} {count}
            </button>
          )
        })}
      </div>
      <div className="pill-row" style={{ marginBottom: 14 }}>
        <button className={genders.includes('female') ? 'pill on' : 'pill'} type="button" aria-pressed={genders.includes('female')} onClick={() => toggleGender('female')}>
          Female
        </button>
        <button className={genders.includes('male') ? 'pill on' : 'pill'} type="button" aria-pressed={genders.includes('male')} onClick={() => toggleGender('male')}>
          Male
        </button>
        <button className={missingShopping ? 'pill on' : 'pill'} type="button" aria-pressed={missingShopping} onClick={() => setMissingShopping((value) => !value)}>
          尚欠購物
        </button>
        <button className={missingHandmade ? 'pill on' : 'pill'} type="button" aria-pressed={missingHandmade} onClick={() => setMissingHandmade((value) => !value)}>
          尚欠手作/整毛
        </button>
        <button className={collabOnly ? 'pill on' : 'pill'} type="button" aria-pressed={collabOnly} onClick={() => setCollabOnly((value) => !value)}>
          雙人合作 with frd
        </button>
      </div>
      <div className="row-actions" style={{ marginBottom: 14 }}>
        <button className="btn primary" type="button" onClick={() => setCreating(true)}>
          新增角色
        </button>
      </div>
      {data.characters.length > 0 ? (
        <CharacterDirectory
          key={status}
          characters={listed}
          view={status}
          yearLabel={yearLabel}
          filters={filters}
          onOpen={setOpenedId}
        />
      ) : null}
      {listed.length === 0 ? (
        <EmptyState
          title="這格還是空白的"
          body={
            data.characters.length === 0
              ? '先建立第一個角色，清單和進度會留在卡片上。'
              : year === 'unset'
                ? '沒有待定年份的角色。可以改去全部，或在卡片上揀回待定。'
                : year !== 'all'
                  ? '這一年未有符合的角色。可以改年份或清走篩選。'
                  : status === 'all'
                    ? '沒有符合篩選的角色。可以清走篩選。'
                    : '沒有符合篩選的角色。可以改狀態或清走篩選。'
          }
        />
      ) : status === 'all' ? (
        <div className="status-groups">
          {groupCharactersByStatus(listed).map((group) => {
            const meta = CHARACTER_STATUSES.find((item) => item.id === group.status)
            const label = meta?.label ?? group.status
            const hint = meta?.hint ?? ''
            return (
              <section key={group.status} className="status-group" aria-label={`${label} ${hint}`}>
                <h2 className="status-group-title">
                  {label} <span className="muted">{hint}</span>
                  <span className="tag">{group.characters.length}</span>
                </h2>
                {group.characters.length === 0 ? (
                  <p className="muted">這格未有符合的角色。</p>
                ) : (
                  <div className="card-grid">
                    {group.characters.map((character) => (
                      <CharacterCard key={character.id} character={character} />
                    ))}
                  </div>
                )}
              </section>
            )
          })}
        </div>
      ) : (
        <div className="card-grid">
          {listed.map((character) => (
            <CharacterCard key={character.id} character={character} />
          ))}
        </div>
      )}
      {creating ? (
        <CharacterForm
          title="新增角色"
          initial={{ name: '', series: '', version: '', gender: 'female', status: createStatus, expectedMonth: '', planYear: String(hkYear()), planDay: '', driveUrl: '', venue: '', isCollab: false }}
          onClose={() => setCreating(false)}
          onSubmit={async (draft) => {
            await saveCharacter(draft)
            setCreating(false)
          }}
        />
      ) : null}
      {opened ? <CharacterSheet character={opened} onClose={() => setOpenedId(null)} /> : null}
    </>
  )
}

function statusLabel(status: CharacterStatus): string {
  return CHARACTER_STATUSES.find((item) => item.id === status)?.label ?? status
}

function YearSwitch({
  year,
  onYear,
  characters,
}: {
  year: 'all' | 'unset' | string
  onYear: (year: 'all' | 'unset' | string) => void
  characters: Character[]
}) {
  const years = listedPlanYears(characters, hkYear())
  const unset = characters.filter((character) => character.planYear === '').length
  return (
    <div className="pill-row" role="tablist" aria-label="角色年份" style={{ marginBottom: 14 }}>
      <button className={year === 'all' ? 'pill on' : 'pill'} type="button" role="tab" aria-selected={year === 'all'} onClick={() => onYear('all')}>
        全部 {characters.length}
      </button>
      {years.map((item) => (
        <button key={item} className={year === item ? 'pill on' : 'pill'} type="button" role="tab" aria-selected={year === item} onClick={() => onYear(item)}>
          {item} {characters.filter((character) => character.planYear === item).length}
        </button>
      ))}
      <button className={year === 'unset' ? 'pill on' : 'pill'} type="button" role="tab" aria-selected={year === 'unset'} onClick={() => onYear('unset')}>
        待定 {unset}
      </button>
    </div>
  )
}

function CharacterDirectory({
  characters,
  view,
  yearLabel,
  filters,
  onOpen,
}: {
  characters: Character[]
  view: CharacterScope
  yearLabel: string
  filters: CharacterFilters
  onOpen: (id: string) => void
}) {
  const [query, setQuery] = useState('')
  const matched = characters.filter((character) => matchesDirectoryQuery(character, query))
  const groups = groupCharactersByStatus(matched).filter((group) => group.characters.length > 0)

  return (
    <section className="directory" aria-label="角色名單">
      <h2 className="directory-title">角色名單</h2>
      <p className="muted directory-lede">{directoryLede(view, yearLabel, filters, characters.length)}</p>
      <label className="field">
        <span>搜尋名稱或版本</span>
        <input
          type="search"
          value={query}
          placeholder="例如：夏以畫 或 古風"
          aria-label="搜尋角色"
          onChange={(event) => setQuery(event.target.value)}
        />
      </label>
      {groups.length === 0 ? (
        <p className="muted">沒有符合的角色。</p>
      ) : (
        <div className="directory-scroll">
          {groups.map((group) => {
            const label = statusLabel(group.status)
            return (
              <section key={group.status} className="directory-group" aria-label={label}>
                <h3>
                  {label} {CHARACTER_STATUSES.find((item) => item.id === group.status)?.hint}
                </h3>
                <ul className="directory-list">
                  {group.characters.map((character) => (
                    <li key={character.id}>
                      <button type="button" className="directory-row" onClick={() => onOpen(character.id)}>
                        <span className="directory-name">{characterLabel(character)}</span>
                        <span className="tag">{planWhenLabel(character)}</span>
                        <span className="tag">{label}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )
          })}
        </div>
      )}
    </section>
  )
}

function directoryLede(view: CharacterScope, yearLabel: string, filters: CharacterFilters, count: number): string {
  const scope =
    view === 'all' ? '全部' : `${statusLabel(view)} ${CHARACTER_STATUSES.find((item) => item.id === view)?.hint ?? ''}`
  const parts = [scope, yearLabel]
  if (filters.genders.length === 1) parts.push(filters.genders[0] === 'female' ? 'Female' : 'Male')
  else if (filters.genders.length > 1) parts.push('Female · Male')
  if (filters.missingShopping) parts.push('尚欠購物')
  if (filters.missingHandmade) parts.push('尚欠手作/整毛')
  if (filters.collabOnly) parts.push('雙人合作')
  return `${parts.join(' · ')} · ${count} 個角色，由最近的年份月份開始。點名稱打開卡片。`
}

function CharacterSheet({ character, onClose }: { character: Character; onClose: () => void }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div
        className="modal character-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={`${characterLabel(character)} 角色卡片`}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="sheet-close">
          <button className="btn quiet" type="button" onClick={onClose}>
            關閉
          </button>
        </div>
        <CharacterCard character={character} />
      </div>
    </div>
  )
}
