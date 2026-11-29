import { useState, type FormEvent } from 'react'
import { useStudio } from '../context/StudioContext'
import type { ContentType, IgPost, IgStatus } from '../types'
import { CONTENT_TYPES, IG_STATUSES, contentLabel } from '../lib/constants'
import { hkDate } from '../lib/dates'
import { characterLabel, characterName, sortedCharacters } from '../lib/domain'
import { AssetList } from '../components/AssetList'
import { PageIntro } from '../components/Layout'
import { EmptyState, Field, Modal, messageOf, useConfirm } from '../components/ui'

export function IgStudio() {
  const { data } = useStudio()
  const [filter, setFilter] = useState<IgStatus | 'all'>('all')
  const [creating, setCreating] = useState(false)
  const posts = data.igPosts
    .filter((post) => filter === 'all' || post.status === filter)
    .slice()
    .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))

  return (
    <>
      <PageIntro title="IG 內容排程" lede="每則內容可以連結自己的角色，也可以不連結，用來放合作相。由未拍攝走到已發佈，文案靈感寫在卡片上。" />
      <div className="pill-row" style={{ marginBottom: 14 }}>
        <button className={filter === 'all' ? 'pill on' : 'pill'} type="button" onClick={() => setFilter('all')}>
          全部 {data.igPosts.length}
        </button>
        {IG_STATUSES.map((status) => (
          <button key={status.id} className={filter === status.id ? 'pill on' : 'pill'} type="button" onClick={() => setFilter(status.id)}>
            {status.label} {data.igPosts.filter((post) => post.status === status.id).length}
          </button>
        ))}
      </div>
      <div className="row-actions" style={{ marginBottom: 14 }}>
        <button className="btn primary" type="button" onClick={() => setCreating(true)}>
          新增內容
        </button>
      </div>
      {posts.length === 0 ? (
        <EmptyState title="這個狀態未有內容" body="新增一則，或改看其他狀態。" />
      ) : (
        <div className="card-grid">
          {posts.map((post) => (
            <IgCard key={post.id} post={post} />
          ))}
        </div>
      )}
      {creating ? <PostForm onClose={() => setCreating(false)} /> : null}
    </>
  )
}

function IgCard({ post }: { post: IgPost }) {
  const { data, savePost, deletePost } = useStudio()
  const { ask, dialog } = useConfirm()
  const [caption, setCaption] = useState(post.caption)
  const [error, setError] = useState<string | null>(null)

  async function patch(partial: Partial<IgPost>) {
    setError(null)
    try {
      await savePost(
        {
          characterId: partial.characterId === undefined ? post.characterId : partial.characterId,
          title: partial.title ?? post.title,
          status: partial.status ?? post.status,
          contentTypes: partial.contentTypes ?? post.contentTypes,
          caption: partial.caption ?? post.caption,
          publishedOn: partial.publishedOn ?? post.publishedOn,
        },
        post,
      )
    } catch (caught) {
      setError(messageOf(caught))
    }
  }

  function toggleType(type: ContentType) {
    const contentTypes = post.contentTypes.includes(type)
      ? post.contentTypes.filter((item) => item !== type)
      : [...post.contentTypes, type]
    void patch({ contentTypes })
  }

  return (
    <article className="card stack">
      <div className="split">
        <h3>{post.title}</h3>
        <span className="tag">{IG_STATUSES.find((item) => item.id === post.status)?.label}</span>
      </div>
      <p className="muted">{characterName(data.characters, post.characterId)}</p>
      <label className="field">
        <span>角色</span>
        <select
          value={post.characterId ?? ''}
          onChange={(event) => void patch({ characterId: event.target.value || null })}
        >
          <option value="">不連結角色</option>
          {sortedCharacters(data.characters).map((character) => (
            <option key={character.id} value={character.id}>
              {characterLabel(character)}
            </option>
          ))}
        </select>
      </label>
      <div className="pill-row">
        {IG_STATUSES.map((status) => (
          <button key={status.id} className={post.status === status.id ? 'pill on' : 'pill'} type="button" onClick={() => void patch({ status: status.id })}>
            {status.label}
          </button>
        ))}
      </div>
      <div className="pill-row">
        {CONTENT_TYPES.map((type) => (
          <button key={type.id} className={post.contentTypes.includes(type.id) ? 'pill on' : 'pill'} type="button" aria-pressed={post.contentTypes.includes(type.id)} onClick={() => toggleType(type.id)}>
            {type.label}
          </button>
        ))}
      </div>
      {post.contentTypes.length > 0 ? <p className="muted">{post.contentTypes.map(contentLabel).join(' · ')}</p> : null}
      <label className="field">
        <span>Caption 文案靈感</span>
        <textarea
          value={caption}
          onChange={(event) => setCaption(event.target.value)}
          onBlur={() => {
            if (caption !== post.caption) void patch({ caption })
          }}
        />
      </label>
      {post.status === 'published' ? (
        <label className="field">
          <span>發佈日期</span>
          <input type="date" value={post.publishedOn || hkDate()} onChange={(event) => void patch({ publishedOn: event.target.value })} />
        </label>
      ) : null}
      <AssetList characterId={post.characterId} igPostId={post.id} match="post" />
      {error ? <p className="form-error">{error}</p> : null}
      <button className="btn danger" type="button" onClick={() => ask('刪除 IG 內容？', '會一併刪除此內容的圖片素材。', () => deletePost(post.id))}>
        刪除
      </button>
      {dialog}
    </article>
  )
}

function PostForm({ onClose }: { onClose: () => void }) {
  const { data, savePost } = useStudio()
  const [title, setTitle] = useState('')
  const [characterId, setCharacterId] = useState('')
  const [status, setStatus] = useState<IgStatus>('unshot')
  const [types, setTypes] = useState<ContentType[]>([])
  const [caption, setCaption] = useState('')
  const [error, setError] = useState<string | null>(null)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    try {
      await savePost({ characterId: characterId || null, title, status, contentTypes: types, caption, publishedOn: '' })
      onClose()
    } catch (caught) {
      setError(messageOf(caught))
    }
  }

  return (
    <Modal title="新增 IG 內容" onClose={onClose}>
      <form onSubmit={(event) => void submit(event)}>
        {error ? <p className="form-error">{error}</p> : null}
        <Field label="標題">
          <input required value={title} onChange={(event) => setTitle(event.target.value)} autoFocus />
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
        <div className="pill-row" style={{ marginBottom: 12 }}>
          {IG_STATUSES.map((item) => (
            <button key={item.id} className={status === item.id ? 'pill on' : 'pill'} type="button" onClick={() => setStatus(item.id)}>
              {item.label}
            </button>
          ))}
        </div>
        <div className="pill-row" style={{ marginBottom: 12 }}>
          {CONTENT_TYPES.map((type) => (
            <button
              key={type.id}
              className={types.includes(type.id) ? 'pill on' : 'pill'}
              type="button"
              onClick={() => setTypes((current) => (current.includes(type.id) ? current.filter((item) => item !== type.id) : [...current, type.id]))}
            >
              {type.label}
            </button>
          ))}
        </div>
        <Field label="Caption 文案靈感">
          <textarea value={caption} onChange={(event) => setCaption(event.target.value)} />
        </Field>
        <div className="row-actions">
          <button className="btn quiet" type="button" onClick={onClose}>取消</button>
          <button className="btn primary" type="submit">儲存內容</button>
        </div>
      </form>
    </Modal>
  )
}
