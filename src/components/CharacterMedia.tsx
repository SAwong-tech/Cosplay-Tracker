import { useEffect, useState } from 'react'
import { useStudio } from '../context/StudioContext'
import type { Character, CharacterDraft, CharacterPhoto } from '../types'
import { CHARACTER_BUCKET } from '../lib/constants'
import { messageOf, useConfirm } from './ui'

export function CharacterMedia({ character }: { character: Character }) {
  const { data, saveCharacter, saveCharacterPhoto, deleteCharacterPhoto } = useStudio()
  const { ask, dialog } = useConfirm()
  const [drive, setDrive] = useState(character.driveUrl)
  const [error, setError] = useState<string | null>(null)
  const photos = data.characterPhotos
    .filter((photo) => photo.characterId === character.id)
    .slice()
    .sort((left, right) => left.createdAt.localeCompare(right.createdAt) || left.id.localeCompare(right.id))

  useEffect(() => {
    setDrive(character.driveUrl)
  }, [character.driveUrl])

  async function addFiles(files: File[]) {
    if (files.length === 0) return
    setError(null)
    try {
      for (const file of files) {
        await saveCharacterPhoto({ characterId: character.id, label: '', url: '', file })
      }
    } catch (caught) {
      setError(messageOf(caught))
    }
  }

  async function commitDrive() {
    const next = drive.trim()
    if (next === character.driveUrl) return
    setError(null)
    try {
      await saveCharacter(draftFrom(character, next), character.id)
    } catch (caught) {
      setError(messageOf(caught))
    }
  }

  return (
    <div className="character-media">
      {photos.length > 0 ? (
        <div className="character-thumbs">
          {photos.map((photo) => (
            <figure className="asset-card" key={photo.id}>
              <CharacterPicture photo={photo} />
              <button
                className="btn quiet"
                type="button"
                onClick={() => ask('刪除這張相片？', '角色卡會保留，只移除圖片。', () => deleteCharacterPhoto(photo.id))}
              >
                刪除
              </button>
            </figure>
          ))}
        </div>
      ) : null}
      <div className="drive-line">
        <label className="btn quiet">
          加入參考相片
          <input
            type="file"
            accept="image/*"
            multiple
            hidden
            onChange={(event) => {
              const files = Array.from(event.target.files ?? [])
              event.target.value = ''
              void addFiles(files)
            }}
          />
        </label>
        {character.driveUrl ? (
          <a className="drive-link" href={character.driveUrl} target="_blank" rel="noopener noreferrer">
            開啟 Google Drive
          </a>
        ) : null}
      </div>
      <label className="field drive-field">
        <span>Google Drive 檔案或資料夾</span>
        <input
          value={drive}
          inputMode="url"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          placeholder="貼上 https://drive.google.com 連結"
          aria-label="Google Drive 連結"
          onChange={(event) => {
            setDrive(event.target.value)
            setError(null)
          }}
          onBlur={() => void commitDrive()}
        />
      </label>
      {error ? <p className="form-error">{error}</p> : null}
      {dialog}
    </div>
  )
}

function CharacterPicture({ photo }: { photo: CharacterPhoto }) {
  const { resolveStoredUrl } = useStudio()
  const [src, setSrc] = useState('')
  useEffect(() => {
    let live = true
    void resolveStoredUrl(photo, CHARACTER_BUCKET).then((next) => {
      if (live) setSrc(next)
    })
    return () => {
      live = false
    }
    // Signed URLs are resolved through a ref-backed client. Don't refetch on each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [photo.id, photo.url, photo.storagePath])

  if (!src) return <div className="thumb character-thumb" aria-hidden="true" />
  return <img className="thumb character-thumb" src={src} alt={photo.label || '參考相片'} />
}

function draftFrom(character: Character, driveUrl: string): CharacterDraft {
  return {
    name: character.name,
    series: character.series,
    version: character.version,
    gender: character.gender,
    status: character.status,
    expectedMonth: character.expectedMonth,
    planYear: character.planYear,
    planDay: character.planDay,
    driveUrl,
    venue: character.venue,
    isCollab: character.isCollab,
  }
}
