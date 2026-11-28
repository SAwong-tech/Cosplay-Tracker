import { useState } from 'react'
import { useStudio } from '../context/StudioContext'
import type { CharacterStatus, Gender } from '../types'
import { CHARACTER_STATUSES } from '../lib/constants'
import { matchesCharacterFilters } from '../lib/domain'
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

  const filters = { genders, missingShopping, missingHandmade, collabOnly }
  const visible = data.characters
    .filter((character) => character.status === status && matchesCharacterFilters(character, data.checklistItems, filters))
    .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt) || left.name.localeCompare(right.name, 'zh-Hant'))

  function toggleGender(gender: Gender) {
    setGenders((current) => (current.includes(gender) ? current.filter((item) => item !== gender) : [...current, gender]))
  }

  return (
    <>
      <PageIntro title="角色管理中心" lede="由靈感到完結。每張卡片收着版本、場地、購物、手作整毛，以及 IG 素材。" />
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
    </>
  )
}
