import { useEffect, useState, type FormEvent } from 'react'
import { useStudio } from '../context/StudioContext'
import type { LensPhoto } from '../types'
import { LENS_BUCKET } from '../lib/constants'
import { messageOf, useConfirm } from './ui'

export function LensPhotoStrip({ lensId }: { lensId: string }) {
  const { data, saveLensPhoto, deleteLensPhoto } = useStudio()
  const { ask, dialog } = useConfirm()
  const [url, setUrl] = useState('')
  const [label, setLabel] = useState('')
  const [error, setError] = useState<string | null>(null)
  const photos = data.lensPhotos
    .filter((photo) => photo.lensId === lensId)
    .slice()
    .sort((left, right) => left.createdAt.localeCompare(right.createdAt))

  async function addUrl(event: FormEvent) {
    event.preventDefault()
    setError(null)
    try {
      await saveLensPhoto({ lensId, label, url, file: null })
      setUrl('')
      setLabel('')
    } catch (caught) {
      setError(messageOf(caught))
    }
  }

  async function addFiles(files: FileList | null) {
    if (!files || files.length === 0) return
    setError(null)
    try {
      for (const file of Array.from(files)) {
        await saveLensPhoto({ lensId, label, url: '', file })
      }
      setLabel('')
    } catch (caught) {
      setError(messageOf(caught))
    }
  }

  return (
    <div className="stack">
      <p className="muted">訂購／產品相片</p>
      {photos.length === 0 ? <p className="photo-empty">未有相片。可以上傳訂單截圖，方便對照盒子。</p> : null}
      <div className="thumb-row">
        {photos.map((photo) => (
          <figure className="asset-card" key={photo.id}>
            <LensPicture photo={photo} />
            <figcaption>{photo.label || '訂購相片'}</figcaption>
            <button
              className="btn quiet"
              type="button"
              onClick={() => ask('刪除這張相片？', '美瞳紀錄會保留，只移除圖片。', () => deleteLensPhoto(photo.id))}
            >
              刪除
            </button>
          </figure>
        ))}
      </div>
      <form className="stack" onSubmit={(event) => void addUrl(event)}>
        <input value={label} onChange={(event) => setLabel(event.target.value)} placeholder="相片備註（可留空）" aria-label="相片備註" />
        <div className="add-row">
          <input value={url} onChange={(event) => setUrl(event.target.value)} placeholder="圖片網址 https://" aria-label="美瞳圖片網址" />
          <button className="btn quiet" type="submit">
            連結相片
          </button>
        </div>
        <label className="btn quiet" style={{ width: 'fit-content' }}>
          上傳相片
          <input
            type="file"
            accept="image/*"
            multiple
            hidden
            onChange={(event) => {
              const files = event.target.files
              event.target.value = ''
              void addFiles(files)
            }}
          />
        </label>
      </form>
      {error ? <p className="form-error">{error}</p> : null}
      {dialog}
    </div>
  )
}

export function LensPicture({ photo, featured = false }: { photo: LensPhoto; featured?: boolean }) {
  const { resolveStoredUrl } = useStudio()
  const [src, setSrc] = useState('')
  useEffect(() => {
    let live = true
    void resolveStoredUrl(photo, LENS_BUCKET).then((next) => {
      if (live) setSrc(next)
    })
    return () => {
      live = false
    }
    // Signed URLs are resolved through a ref-backed client. Don't refetch on each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [photo.id, photo.url, photo.storagePath])

  if (!src) return <div className={featured ? 'lens-hero' : 'thumb'} aria-hidden="true" />
  return <img className={featured ? 'lens-hero' : 'thumb'} src={src} alt={photo.label || 'Colour Con 相片'} />
}

export function LensCover({ lensId }: { lensId: string }) {
  const { data } = useStudio()
  const photos = data.lensPhotos
    .filter((photo) => photo.lensId === lensId)
    .slice()
    .sort((left, right) => left.createdAt.localeCompare(right.createdAt))
  const first = photos[0]
  if (!first) return null
  return (
    <div className="lens-cover">
      <LensPicture photo={first} featured />
      {photos.length > 1 ? <span className="tag">{photos.length} 張</span> : null}
    </div>
  )
}
