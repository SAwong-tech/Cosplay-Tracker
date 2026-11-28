import { useEffect, useState, type FormEvent } from 'react'
import { useStudio } from '../context/StudioContext'
import type { IgAsset } from '../types'
import { messageOf, useConfirm } from './ui'

export function AssetList({
  characterId,
  igPostId,
  match,
}: {
  characterId: string | null
  igPostId: string | null
  match: 'character' | 'post'
}) {
  const { data, saveAsset, deleteAsset } = useStudio()
  const { ask, dialog } = useConfirm()
  const [url, setUrl] = useState('')
  const [label, setLabel] = useState('')
  const [error, setError] = useState<string | null>(null)
  const assets = data.igAssets.filter((asset) =>
    match === 'character' ? asset.characterId === characterId : asset.igPostId === igPostId,
  )

  async function addUrl(event: FormEvent) {
    event.preventDefault()
    setError(null)
    try {
      await saveAsset({ characterId, igPostId, label, url, file: null })
      setUrl('')
      setLabel('')
    } catch (caught) {
      setError(messageOf(caught))
    }
  }

  async function addFile(file: File | null) {
    if (!file) return
    setError(null)
    try {
      await saveAsset({ characterId, igPostId, label, url: '', file })
      setLabel('')
    } catch (caught) {
      setError(messageOf(caught))
    }
  }

  return (
    <div className="stack">
      {assets.length === 0 ? <p className="muted">未有 IG 素材。</p> : null}
      <div className="thumb-row">
        {assets.map((asset) => (
          <figure className="asset-card" key={asset.id}>
            <AssetThumb asset={asset} />
            <figcaption>{asset.label || '未命名素材'}</figcaption>
            <button
              className="btn quiet"
              type="button"
              onClick={() => ask('刪除素材？', '這張圖片會從角色和 IG 內容移除。', () => deleteAsset(asset.id))}
            >
              刪除
            </button>
          </figure>
        ))}
      </div>
      <form className="stack" onSubmit={(event) => void addUrl(event)}>
        <input value={label} onChange={(event) => setLabel(event.target.value)} placeholder="素材備註（可留空）" aria-label="素材備註" />
        <div className="add-row">
          <input value={url} onChange={(event) => setUrl(event.target.value)} placeholder="圖片網址 https://" aria-label="圖片網址" />
          <button className="btn quiet" type="submit">
            連結素材
          </button>
        </div>
        <label className="btn quiet" style={{ width: 'fit-content' }}>
          上傳圖片
          <input
            type="file"
            accept="image/*"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0] ?? null
              event.target.value = ''
              void addFile(file)
            }}
          />
        </label>
      </form>
      {error ? <p className="form-error">{error}</p> : null}
      {dialog}
    </div>
  )
}

function AssetThumb({ asset }: { asset: IgAsset }) {
  const { resolveAssetUrl } = useStudio()
  const [src, setSrc] = useState('')
  useEffect(() => {
    let live = true
    void resolveAssetUrl(asset).then((next) => {
      if (live) setSrc(next)
    })
    return () => {
      live = false
    }
    // resolveAssetUrl is stable via refs; signed URLs must not retrigger this effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asset.id, asset.url, asset.storagePath])

  if (!src) return <div className="thumb" aria-hidden="true" />
  return <img className="thumb" src={src} alt={asset.label || 'IG 素材'} />
}
