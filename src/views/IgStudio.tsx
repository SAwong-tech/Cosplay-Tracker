import { useState, type FormEvent } from 'react'
import { useStudio } from '../context/StudioContext'
import type { ContentType, IgPost } from '../types'
import { CONTENT_TYPES, POST_LIST_STATES, contentLabel } from '../lib/constants'
import { hkDate } from '../lib/dates'
import { characterLabel, isPublishedPost, matchesPostList, sortedCharacters, statusForListState } from '../lib/domain'
import { PageIntro } from '../components/Layout'
import { EmptyState, Field, Modal, messageOf, useConfirm } from '../components/ui'

type ListFilter = 'all' | 'unpublished' | 'published'

export function IgStudio() {
  const { data } = useStudio()
  const [filter, setFilter] = useState<ListFilter>('all')
  const [creating, setCreating] = useState(false)
  const posts = data.igPosts
    .filter((post) => matchesPostList(post, filter))
    .slice()
    .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))
  const unpublished = data.igPosts.filter((post) => !isPublishedPost(post)).length
  const published = data.igPosts.filter((post) => isPublishedPost(post)).length

  return (
    <>
      <PageIntro
        title="出 post 清單"
        lede="一則一則列出要出的 post。可以連結角色，也可以不連結，用來放合作相。只有標成 ✅ 已發佈先會計入年度目標。角色卡的出片清單不會加到這裡，也不會改角色狀態。"
      />
      <div className="pill-row" style={{ marginBottom: 14 }} role="tablist" aria-label="出 post 狀態">
        <button className={filter === 'all' ? 'pill on' : 'pill'} type="button" role="tab" aria-selected={filter === 'all'} onClick={() => setFilter('all')}>
          全部 {data.igPosts.length}
        </button>
        <button className={filter === 'unpublished' ? 'pill on' : 'pill'} type="button" role="tab" aria-selected={filter === 'unpublished'} onClick={() => setFilter('unpublished')}>
          未發佈 {unpublished}
        </button>
        <button className={filter === 'published' ? 'pill on' : 'pill'} type="button" role="tab" aria-selected={filter === 'published'} onClick={() => setFilter('published')}>
          ✅ 已發佈 {published}
        </button>
      </div>
      <div className="row-actions" style={{ marginBottom: 14 }}>
        <button className="btn primary" type="button" onClick={() => setCreating(true)}>
          新增 post
        </button>
      </div>
      {posts.length === 0 ? (
        <EmptyState title="這張清單未有 post" body={filter === 'all' ? '新增一則，就會留在這裡。' : '改看其他狀態，或新增一則。'} />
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

function characterOption(character: { name: string; version: string; planYear: string }): string {
  return `${characterLabel(character)} · ${character.planYear || '待定'}`
}

function IgCard({ post }: { post: IgPost }) {
  const { data, savePost, deletePost } = useStudio()
  const { ask, dialog } = useConfirm()
  const [error, setError] = useState<string | null>(null)
  const published = isPublishedPost(post)

  async function patch(partial: Partial<IgPost>) {
    setError(null)
    try {
      await savePost(
        {
          characterId: partial.characterId === undefined ? post.characterId : partial.characterId,
          title: partial.title ?? post.title,
          status: partial.status ?? post.status,
          contentTypes: partial.contentTypes ?? post.contentTypes,
          caption: post.caption,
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
        <input
          className="inline-label title-input"
          aria-label="post 標題"
          defaultValue={post.title}
          key={`${post.id}-${post.updatedAt}`}
          onBlur={(event) => {
            const next = event.target.value.trim()
            if (!next || next === post.title) {
              event.target.value = post.title
              return
            }
            void patch({ title: next })
          }}
        />
        <span className="tag">{published ? '✅ 已發佈' : '未發佈'}</span>
      </div>
      <label className="field">
        <span>角色（可留空）</span>
        <select
          aria-label="連結角色"
          value={post.characterId ?? ''}
          onChange={(event) => void patch({ characterId: event.target.value || null })}
        >
          <option value="">不連結角色</option>
          {sortedCharacters(data.characters).map((character) => (
            <option key={character.id} value={character.id}>
              {characterOption(character)}
            </option>
          ))}
        </select>
      </label>
      <div className="pill-row" role="group" aria-label="發佈狀態">
        {POST_LIST_STATES.map((state) => {
          const on = state.id === 'published' ? published : !published
          return (
            <button
              key={state.id}
              className={on ? 'pill on' : 'pill'}
              type="button"
              aria-pressed={on}
              onClick={() => {
                const status = statusForListState(state.id, post.status)
                if (status === post.status) return
                void patch({ status })
              }}
            >
              {state.label}
            </button>
          )
        })}
      </div>
      <div className="pill-row" role="group" aria-label="內容類型">
        {CONTENT_TYPES.map((type) => (
          <button
            key={type.id}
            className={post.contentTypes.includes(type.id) ? 'pill on' : 'pill'}
            type="button"
            aria-pressed={post.contentTypes.includes(type.id)}
            onClick={() => toggleType(type.id)}
          >
            {type.label}
          </button>
        ))}
      </div>
      {post.contentTypes.length > 0 ? <p className="muted">{post.contentTypes.map(contentLabel).join(' · ')}</p> : null}
      {published ? (
        <label className="field">
          <span>發佈日期</span>
          <input
            type="date"
            value={post.publishedOn || hkDate()}
            onChange={(event) => void patch({ publishedOn: event.target.value })}
          />
        </label>
      ) : null}
      {error ? <p className="form-error">{error}</p> : null}
      <button
        className="btn danger"
        type="button"
        onClick={() => ask('刪除這則 post？', '會從出 post 清單移除。連結住、已經不再顯示的圖片紀錄會一併刪除。', () => deletePost(post.id))}
      >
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
  const [published, setPublished] = useState(false)
  const [publishedOn, setPublishedOn] = useState(hkDate())
  const [types, setTypes] = useState<ContentType[]>([])
  const [error, setError] = useState<string | null>(null)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    try {
      await savePost({
        characterId: characterId || null,
        title,
        status: published ? 'published' : 'unshot',
        contentTypes: types,
        caption: '',
        publishedOn: published ? publishedOn : '',
      })
      onClose()
    } catch (caught) {
      setError(messageOf(caught))
    }
  }

  return (
    <Modal title="新增 post" onClose={onClose}>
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
                {characterOption(character)}
              </option>
            ))}
          </select>
        </Field>
        <div className="pill-row" style={{ marginBottom: 12 }} role="group" aria-label="發佈狀態">
          <button className={!published ? 'pill on' : 'pill'} type="button" aria-pressed={!published} onClick={() => setPublished(false)}>
            未發佈
          </button>
          <button className={published ? 'pill on' : 'pill'} type="button" aria-pressed={published} onClick={() => setPublished(true)}>
            ✅ 已發佈
          </button>
        </div>
        <div className="pill-row" style={{ marginBottom: 12 }} role="group" aria-label="內容類型">
          {CONTENT_TYPES.map((type) => (
            <button
              key={type.id}
              className={types.includes(type.id) ? 'pill on' : 'pill'}
              type="button"
              aria-pressed={types.includes(type.id)}
              onClick={() => setTypes((current) => (current.includes(type.id) ? current.filter((item) => item !== type.id) : [...current, type.id]))}
            >
              {type.label}
            </button>
          ))}
        </div>
        {published ? (
          <Field label="發佈日期">
            <input type="date" value={publishedOn} onChange={(event) => setPublishedOn(event.target.value)} />
          </Field>
        ) : null}
        <div className="row-actions">
          <button className="btn quiet" type="button" onClick={onClose}>
            取消
          </button>
          <button className="btn primary" type="submit">
            加入清單
          </button>
        </div>
      </form>
    </Modal>
  )
}
