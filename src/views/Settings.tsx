import { useState, type FormEvent } from 'react'
import { useStudio } from '../context/StudioContext'
import { parseBackup } from '../lib/backup'
import { hkDate } from '../lib/dates'
import { countRecords } from '../lib/domain'
import { PageIntro } from '../components/Layout'
import { Field, messageOf, useConfirm } from '../components/ui'

export function Settings() {
  const studio = useStudio()
  const [url, setUrl] = useState(studio.settings.url)
  const [anonKey, setAnonKey] = useState(studio.settings.anonKey)
  const [showKey, setShowKey] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [raw, setRaw] = useState('')
  const [summary, setSummary] = useState('')
  const { ask, dialog } = useConfirm()

  function saveConnection(event: FormEvent) {
    event.preventDefault()
    setError(null)
    setNotice(null)
    try {
      studio.saveConnection({ url, anonKey })
      setNotice(url.trim() && anonKey.trim() ? '已儲存連線。請在下方登入以開始同步。' : '已改回本機模式。資料留在這部瀏覽器。')
    } catch (caught) {
      setError(messageOf(caught))
    }
  }

  async function authenticate(mode: 'in' | 'up') {
    setError(null)
    setNotice(null)
    try {
      if (mode === 'in') {
        await studio.signIn(email, password)
        setNotice('已登入。')
        setPassword('')
      } else {
        setNotice(await studio.signUp(email, password))
        setPassword('')
      }
    } catch (caught) {
      setError(messageOf(caught))
    }
  }

  function readFile(file: File | null) {
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      const text = String(reader.result ?? '')
      try {
        const data = parseBackup(text)
        setRaw(text)
        setSummary(`可匯入 ${data.characters.length} 個角色、${data.igPosts.length} 則 IG、${data.lenses.length} 對美瞳、${data.checklistItems.length} 個清單項目。`)
        setError(null)
      } catch (caught) {
        setRaw('')
        setSummary('')
        setError(messageOf(caught))
      }
    }
    reader.readAsText(file)
  }

  function download() {
    const blob = new Blob([studio.exportJson()], { type: 'application/json' })
    const href = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = href
    link.download = `cosplay-control-studio-${hkDate()}.json`
    link.click()
    URL.revokeObjectURL(href)
  }

  const modeLabel = studio.mode === 'local' ? '本機模式' : studio.email ? `已登入 ${studio.email}` : '雲端未登入'

  return (
    <>
      <PageIntro title="設定" lede="留空即用這部瀏覽器的 localStorage。填上 Supabase URL 與 anon key 後，登入的裝置會即時同步。" />
      <div className="card-grid">
        <form className="card" onSubmit={saveConnection}>
          <h2>雲端連線</h2>
          <p className="muted">{modeLabel}</p>
          <Field label="SUPABASE_URL">
            <input
              value={url}
              autoComplete="off"
              spellCheck={false}
              placeholder="https://xxxxxxxx.supabase.co"
              onChange={(event) => setUrl(event.target.value)}
            />
          </Field>
          <Field label="SUPABASE_ANON_KEY">
            <input
              value={anonKey}
              autoComplete="off"
              spellCheck={false}
              type={showKey ? 'text' : 'password'}
              placeholder="publishable / anon key"
              onChange={(event) => setAnonKey(event.target.value)}
            />
          </Field>
          <label className="check-line">
            <input type="checkbox" checked={showKey} onChange={(event) => setShowKey(event.target.checked)} />
            <span>顯示 anon key</span>
          </label>
          <p className="muted">只儲存在這部瀏覽器。請使用 publishable / anon key，不要貼上 service role。</p>
          {error ? <p className="form-error">{error}</p> : null}
          {notice ? <p>{notice}</p> : null}
          <button className="btn primary" type="submit">儲存連線</button>
        </form>

        <section className="card stack">
          <h2>登入</h2>
          {studio.mode === 'local' ? <p className="muted">本機預覽不需要登入。</p> : null}
          {studio.email ? (
            <>
              <p>目前帳號：{studio.email}</p>
              <button className="btn quiet" type="button" onClick={() => void studio.signOut().catch((caught) => setError(messageOf(caught)))}>
                登出
              </button>
            </>
          ) : (
            <>
              <Field label="電郵">
                <input type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} disabled={studio.mode === 'local'} />
              </Field>
              <Field label="密碼">
                <input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} disabled={studio.mode === 'local'} />
              </Field>
              <div className="row-actions">
                <button className="btn primary" type="button" disabled={studio.mode === 'local'} onClick={() => void authenticate('in')}>
                  登入
                </button>
                <button className="btn quiet" type="button" disabled={studio.mode === 'local'} onClick={() => void authenticate('up')}>
                  註冊
                </button>
              </div>
            </>
          )}
          {studio.mode === 'remote' && studio.email && studio.localBackupCount > 0 ? (
            <button className="btn gold" type="button" onClick={() => void studio.uploadLocalToCloud().then(() => setNotice('已把本機資料合併到雲端。本機副本仍然保留。')).catch((caught) => setError(messageOf(caught)))}>
              上傳本機資料到雲端
            </button>
          ) : null}
        </section>

        <section className="card stack">
          <h2>備份</h2>
          <p className="muted">匯出目前畫面上的工作室資料。不會包含 Supabase key。</p>
          <button className="btn gold" type="button" onClick={download}>
            匯出 JSON 備份
          </button>
          <label className="btn quiet" style={{ width: 'fit-content' }}>
            匯入 JSON 資料
            <input
              type="file"
              accept="application/json,.json"
              hidden
              onChange={(event) => {
                const file = event.target.files?.[0] ?? null
                event.target.value = ''
                readFile(file)
              }}
            />
          </label>
          {summary ? <p>{summary}</p> : null}
          <div className="row-actions">
            <button
              className="btn quiet"
              type="button"
              disabled={!raw}
              onClick={() => void studio.importData(raw, 'merge').then(() => setNotice('已合併匯入。')).catch((caught) => setError(messageOf(caught)))}
            >
              合併匯入
            </button>
            <button
              className="btn danger"
              type="button"
              disabled={!raw}
              onClick={() =>
                ask('取代全部資料？', '目前的角色、IG、美瞳和行程會被這份 JSON 取代。', async () => {
                  await studio.importData(raw, 'replace')
                  setNotice('已取代為匯入的資料。')
                }, '確認取代')
              }
            >
              取代全部
            </button>
          </div>
        </section>

        <section className="card stack">
          <h2>這部裝置</h2>
          <p>畫面資料 {countRecords(studio.data)} 項。</p>
          <p className="muted">本機備份鍵名是 ccs-data-v1。連線鍵名是 ccs-settings-v1。日期以 Asia/Hong_Kong 計算。</p>
        </section>
      </div>
      {dialog}
    </>
  )
}
