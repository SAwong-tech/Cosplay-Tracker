import { useState, type FormEvent } from 'react'
import { useStudio } from '../context/StudioContext'
import type { Character, ContentType, IgPost } from '../types'
import { CONTENT_TYPES, contentLabel } from '../lib/constants'
import { hkDate } from '../lib/dates'
import { characterLabel, charactersForPostLink, isPublishedPost, postListWhen, sortedIgPosts, statusForListState } from '../lib/domain'
import { PageIntro } from '../components/Layout'
import { EmptyState, Field, Modal, messageOf, useConfirm } from '../components/ui'

type ListFilter = 'all' | 'unpublished' | 'published'

export function IgStudio() {
  const { data, savePost } = useStudio()
  const [filter, setFilter] = useState<ListFilter>('all')
  const [creating, setCreating] = useState(false)
  const [openedId, setOpenedId] = useState<string | null>(null)
  const [listError, setListError] = useState<string | null>(null)
  const posts = sortedIgPosts(data.igPosts, data.characters, filter)
  const unpublished = data.igPosts.filter((post) => !isPublishedPost(post)).length
  const published = data.igPosts.filter((post) => isPublishedPost(post)).length
  const opened = data.igPosts.find((post) => post.id === openedId) ?? null

  async function setPosted(post: IgPost, nextPublished: boolean) {
    const status = statusForListState(nextPublished ? 'published' : 'unpublished', post.status)
    if (status === post.status) return
    setListError(null)
    try {
      await savePost(
        {
          characterId: post.characterId,
          title: post.title,
          status,
          contentTypes: post.contentTypes,
          caption: post.caption,
          publishedOn: post.publishedOn,
        },
        post,
      )
    } catch (caught) {
      setListError(messageOf(caught))
    }
  }

  return (
    <>
      <PageIntro title="出 post 清單" lede="每一行顯示標題同出 cos 日期。綠色剔表示已經出 post，灰色表示未出。清單跟角色卡嘅出 cos 日期由新到舊排列，未有日期嘅放後面。撳一行先睇角色同類型。" />
      <div className="pill-row" style={{ marginBottom: 14 }} role="tablist" aria-label="出 post 狀態">
        <button className={filter === 'all' ? 'pill on' : 'pill'} type="button" role="tab" aria-selected={filter === 'all'} onClick={() => setFilter('all')}>
          全部 {data.igPosts.length}
        </button>
        <button className={filter === 'unpublished' ? 'pill on' : 'pill'} type="button" role="tab" aria-selected={filter === 'unpublished'} onClick={() => setFilter('unpublished')}>
          未出 {unpublished}
        </button>
        <button className={filter === 'published' ? 'pill on' : 'pill'} type="button" role="tab" aria-selected={filter === 'published'} onClick={() => setFilter('published')}>
          已出 {published}
        </button>
      </div>
      <div className="row-actions" style={{ marginBottom: 14 }}>
        <button className="btn primary" type="button" onClick={() => setCreating(true)}>
          新增 post
        </button>
      </div>
      {listError ? <p className="form-error">{listError}</p> : null}
      {posts.length === 0 ? (
        <EmptyState title="這張清單未有 post" body={filter === 'all' ? '新增一則，就會留在這裡。' : '改看其他狀態，或新增一則。'} />
      ) : (
        <ul className="post-list">
          {posts.map((post) => (
            <PostRow
              key={post.id}
              post={post}
              when={postListWhen(post, data.characters).label}
              onOpen={() => setOpenedId(post.id)}
              onToggle={(next) => void setPosted(post, next)}
            />
          ))}
        </ul>
      )}
      {creating ? <PostForm onClose={() => setCreating(false)} /> : null}
      {opened ? <PostDetail post={opened} onClose={() => setOpenedId(null)} onToggle={(next) => void setPosted(opened, next)} /> : null}
    </>
  )
}

function PostRow({
  post,
  when,
  onOpen,
  onToggle,
}: {
  post: IgPost
  when: string
  onOpen: () => void
  onToggle: (published: boolean) => void
}) {
  const published = isPublishedPost(post)
  return (
    <li className="post-row">
      <button
        className={published ? 'post-tick done' : 'post-tick'}
        type="button"
        aria-pressed={published}
        aria-label={published ? `標成未出 ${post.title}` : `標成已出 ${post.title}`}
        onClick={() => onToggle(!published)}
      >
        <TickIcon />
      </button>
      <button className="post-open" type="button" onClick={onOpen}>
        <span className="post-title">{post.title}</span>
        <span className="tag post-when">{when}</span>
      </button>
    </li>
  )
}

function TickIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 12.5 9.2 17 19 7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function characterOption(character: { name: string; version: string; planYear: string }): string {
  return `${characterLabel(character)} · ${character.planYear || '待定'}`
}

function PostDetail({ post, onClose, onToggle }: { post: IgPost; onClose: () => void; onToggle: (published: boolean) => void }) {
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
    <Modal title="post 詳情" onClose={onClose}>
      {error ? <p className="form-error">{error}</p> : null}
      <Field label="標題">
        <input
          aria-label="post 標題"
          defaultValue={post.title}
          key={`${post.id}-${post.title}-${post.updatedAt}`}
          onBlur={(event) => {
            const next = event.target.value.trim()
            if (!next || next === post.title) {
              event.target.value = post.title
              return
            }
            void patch({ title: next })
          }}
        />
      </Field>
      <div className="post-row" style={{ marginBottom: 12 }}>
        <button
          className={published ? 'post-tick done' : 'post-tick'}
          type="button"
          aria-pressed={published}
          aria-label={published ? '標成未出' : '標成已出'}
          onClick={() => onToggle(!published)}
        >
          <TickIcon />
        </button>
        <p className="muted" style={{ margin: 0 }}>{published ? '已出 post' : '未出 post'}</p>
      </div>
      <CharacterLinkField
        characters={data.characters}
        value={post.characterId ?? ''}
        onChange={(characterId) => void patch({ characterId: characterId || null })}
      />
      <div className="pill-row" style={{ marginBottom: 12 }} role="group" aria-label="內容類型">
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
        <Field label="發佈日期">
          <input type="date" value={post.publishedOn || hkDate()} onChange={(event) => void patch({ publishedOn: event.target.value })} />
        </Field>
      ) : null}
      <div className="row-actions">
        <button className="btn quiet" type="button" onClick={onClose}>
          關閉
        </button>
        <button
          className="btn danger"
          type="button"
          onClick={() =>
            ask('刪除這則 post？', '會從出 post 清單移除。連結住、已經不再顯示的圖片紀錄會一併刪除。', async () => {
              await deletePost(post.id)
              onClose()
            })
          }
        >
          刪除
        </button>
      </div>
      {dialog}
    </Modal>
  )
}

function CharacterLinkField({
  characters,
  value,
  onChange,
}: {
  characters: Character[]
  value: string
  onChange: (characterId: string) => void
}) {
  return (
    <Field label="角色（可留空）">
      <select aria-label="連結角色" value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">不連結角色</option>
        {charactersForPostLink(characters, value || null).map((character) => (
          <option key={character.id} value={character.id}>
            {characterOption(character)}
          </option>
        ))}
      </select>
    </Field>
  )
}

function PostForm({ onClose }: { onClose: () => void }) {
  const { data, savePost } = useStudio()
  const [title, setTitle] = useState('')
  const [characterId, setCharacterId] = useState('')
  const [error, setError] = useState<string | null>(null)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    try {
      await savePost({
        characterId: characterId || null,
        title,
        status: 'unshot',
        contentTypes: [],
        caption: '',
        publishedOn: '',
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
        <CharacterLinkField characters={data.characters} value={characterId} onChange={setCharacterId} />
        <p className="muted">可以不連結角色，用來放合作相。類型可以之後撳這一行再揀。</p>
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
