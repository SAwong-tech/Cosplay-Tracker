import { useEffect, useState } from 'react'
import { useStudio } from '../context/StudioContext'
import type { Character, CharacterStatus, Gender } from '../types'
import { CHARACTER_STATUSES } from '../lib/constants'
import { characterLabel, directoryCharacters, matchesCharacterFilters } from '../lib/domain'
import { PageIntro } from '../components/Layout'
import { CharacterCard, CharacterForm } from '../components/CharacterCard'
import { EmptyState } from '../components/ui'

export function Characters() {
  const { data, saveCharacter } = useStudio()
  const [status, setStatus] = useState<CharacterStatus>('preparing')
  const [genders, setGenders] = useState<Gender[]>([])
  const [missingShopping, setMissingShopping] = useState(false)
  const [missingHandmade, setMissingHandmade] = useState(false)
  const [collabOnly, setCollabOnly] = useState(false)
  const [creating, setCreating] = useState(false)
  const [openedId, setOpenedId] = useState<string | null>(null)

  const filters = { genders, missingShopping, missingHandmade, collabOnly }
  const visible = data.characters
    .filter((character) => character.status === status && matchesCharacterFilters(character, data.checklistItems, filters))
    .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt) || left.name.localeCompare(right.name, 'zh-Hant'))
  const opened = data.characters.find((character) => character.id === openedId) ?? null

  function toggleGender(gender: Gender) {
    setGenders((current) => (current.includes(gender) ? current.filter((item) => item !== gender) : [...current, gender]))
  }

  return (
    <>
      <PageIntro title="角色管理中心" lede="由靈感到完結。名單可以一次搜尋全部角色；點名稱打開完整卡片。每張卡片收着版本、場地、購物、手作整毛、出片清單，以及 IG 素材。" />
      <div className="segment" role="tablist" aria-label="角色狀態">
        {CHARACTER_STATUSES.map((item) => {
          const count = data.characters.filter((character) => character.status === item.id).length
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
      {data.characters.length > 0 ? <CharacterDirectory characters={data.characters} onOpen={setOpenedId} /> : null}
      {visible.length === 0 ? (
        <EmptyState
          title="這格還是空白的"
          body={data.characters.length === 0 ? '先建立第一個角色，清單和進度會留在卡片上。' : '沒有符合篩選的角色。可以改狀態或清走篩選。'}
        />
      ) : (
        <div className="card-grid">
          {visible.map((character) => (
            <CharacterCard key={character.id} character={character} />
          ))}
        </div>
      )}
      {creating ? (
        <CharacterForm
          title="新增角色"
          initial={{ name: '', series: '', version: '', gender: 'female', status, expectedMonth: '', venue: '', isCollab: false }}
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

function CharacterDirectory({ characters, onOpen }: { characters: Character[]; onOpen: (id: string) => void }) {
  const [query, setQuery] = useState('')
  const needle = query.trim().toLocaleLowerCase('zh-Hant')
  const listed = directoryCharacters(characters).filter((character) => {
    if (!needle) return true
    const haystack = `${character.name} ${character.version} ${statusLabel(character.status)}`.toLocaleLowerCase('zh-Hant')
    return haystack.includes(needle)
  })
  const groups = CHARACTER_STATUSES.map((status) => ({
    ...status,
    rows: listed.filter((character) => character.status === status.id),
  })).filter((group) => group.rows.length > 0)

  return (
    <section className="directory" aria-label="角色名單">
      <h2 className="directory-title">角色名單</h2>
      <p className="muted directory-lede">全部 {characters.length} 個角色，依狀態排列。點名稱打開卡片。</p>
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
      {listed.length === 0 ? (
        <p className="muted">沒有符合的角色。</p>
      ) : (
        <div className="directory-scroll">
          {groups.map((group) => (
            <section key={group.id} className="directory-group" aria-label={group.label}>
              <h3>{group.label}</h3>
              <ul className="directory-list">
                {group.rows.map((character) => (
                  <li key={character.id}>
                    <button type="button" className="directory-row" onClick={() => onOpen(character.id)}>
                      <span className="directory-name">{characterLabel(character)}</span>
                      <span className="tag">{group.label}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </section>
  )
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
