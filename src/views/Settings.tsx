import { useEffect, useState, type FormEvent } from 'react'
import { useStudio } from '../context/StudioContext'
import type { ReminderPrefs } from '../types'
import { parseBackup } from '../lib/backup'
import { hkDate } from '../lib/dates'
import { countRecords } from '../lib/domain'
import { isIos, isStandalone } from '../lib/push'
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
  const [vapid, setVapid] = useState(studio.vapidPublicKey)
  const [pushNote, setPushNote] = useState<string | null>(null)
  const [pushError, setPushError] = useState<string | null>(null)
  const { ask, dialog } = useConfirm()
  const permission = typeof Notification === 'undefined' ? 'unsupported' : Notification.permission

  useEffect(() => {
    void studio.refreshVapidKey().then((key) => {
      if (key) setVapid(key)
    })
    // The refresher reads the current session through refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studio.mode, studio.email])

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

  async function togglePref(key: keyof ReminderPrefs) {
    setPushError(null)
    setPushNote(null)
    try {
      await studio.saveReminderPrefs({ ...studio.reminderPrefs, [key]: !studio.reminderPrefs[key] })
    } catch (caught) {
      setPushError(messageOf(caught))
    }
  }

  async function runPush(action: 'enable' | 'test' | 'disable') {
    setPushError(null)
    setPushNote(null)
    try {
      if (action === 'enable') setPushNote(await studio.enableBackgroundPush())
      if (action === 'test') setPushNote(await studio.sendTestNotification())
      if (action === 'disable') setPushNote(await studio.disableBackgroundPush())
    } catch (caught) {
      setPushError(messageOf(caught))
    }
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

function permissionLabel(permission: NotificationPermission | 'unsupported'): string {
  if (permission === 'unsupported') return '這部瀏覽器未支援'
  if (permission === 'granted') return '已允許'
  if (permission === 'denied') return '已拒絕'
  return '尚未決定'
}

  return (
    <>
      <PageIntro title="設定" lede="留空即用這部瀏覽器的 localStorage。填上 Supabase URL 與 anon key 後，登入的裝置會即時同步。" />
      <div className="card-grid">
        <section className="card stack span-2">
          <h2>提醒</h2>
          <p className="muted">打開 App 就會看到未處理的提醒。本機模式和雲端模式都會顯示，不需要推送伺服器。</p>
          <label className="check-line">
            <input type="checkbox" checked={studio.reminderPrefs.lensExpiry} onChange={() => void togglePref('lensExpiry')} />
            <span>Colour Con 到期：進入 30 日提醒時通知一次，過期再通知一次。</span>
          </label>
          <label className="check-line">
            <input type="checkbox" checked={studio.reminderPrefs.appearance} onChange={() => void togglePref('appearance')} />
            <span>即將出角：出角前 7 日，以及前 1 日。</span>
          </label>
          <label className="check-line">
            <input type="checkbox" checked={studio.reminderPrefs.wig} onChange={() => void togglePref('wig')} />
            <span>本月整毛：每月開始和月中，如果這個月仍有未完成的整毛。</span>
          </label>
          <label className="check-line">
            <input type="checkbox" checked={studio.reminderPrefs.lensCheck} onChange={() => void togglePref('lensCheck')} />
            <span>Colour Con 狀況：每 14 日檢查護理液和鏡片有沒有乾涸。按下「已檢查」就重新計時。</span>
          </label>
          <h3>iPhone / iPad 通知</h3>
          <p>
            請用 Safari 的「分享」→「加入主畫面」，再從主畫面開啟這個 App，然後允許通知。在 Safari 分頁裡面不能收到背景推送。
            {isIos() && !isStandalone() ? ' 目前似乎不是從主畫面開啟。' : ''}
            {isStandalone() ? ' 目前是從主畫面開啟。' : ''}
          </p>
          <p className="muted">
            背景推送需要雲端連線（已儲存 Supabase URL 與 anon / publishable key，並且已登入），以及已部署並排程 send-reminders。登入後會向伺服器讀取公開金鑰；私鑰只留在伺服器。本機模式仍然會在打開 App 時顯示提醒。
          </p>
          <p className="muted">通知權限：{permissionLabel(permission)}。如果之前按了不允許，請到系統設定 → 通知 → Cosplay Studio 重新開啟。</p>
          <Field label="VAPID 公開金鑰（可留空，登入後會向雲端讀取）">
            <input
              value={vapid}
              spellCheck={false}
              autoComplete="off"
              placeholder="公開金鑰，不是 private key"
              onChange={(event) => setVapid(event.target.value)}
            />
          </Field>
          <div className="row-actions">
            <button
              className="btn quiet"
              type="button"
              onClick={() => {
                studio.saveVapidKey(vapid)
                setPushError(null)
                setPushNote('已儲存這部裝置的公開金鑰。')
              }}
            >
              儲存公開金鑰
            </button>
            <button className="btn primary" type="button" onClick={() => void runPush('enable')}>
              允許通知並登記
            </button>
            <button className="btn gold" type="button" onClick={() => void runPush('test')}>
              傳送測試通知
            </button>
            <button className="btn quiet" type="button" onClick={() => void runPush('disable')}>
              關閉這部裝置的背景推送
            </button>
          </div>
          {pushError ? <p className="form-error">{pushError}</p> : null}
          {pushNote ? <p>{pushNote}</p> : null}
        </section>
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
