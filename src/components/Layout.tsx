import type { ReactNode } from 'react'
import type { TabId } from '../types'
import { useStudio } from '../context/StudioContext'
import { Feather, IconCharacters, IconGear, IconIg, IconOverview, Swatches } from './Icons'

const NAV: { id: Exclude<TabId, 'settings'>; short: string; label: string; icon: ReactNode }[] = [
  { id: 'dashboard', short: '總覽', label: '總覽儀表板', icon: <IconOverview /> },
  { id: 'characters', short: '角色', label: '角色管理中心', icon: <IconCharacters /> },
  { id: 'ig', short: 'IG', label: 'IG 內容排程', icon: <IconIg /> },
  { id: 'gear', short: '管家', label: '美瞳與假髮管家', icon: <IconGear /> },
]

export function Layout({
  tab,
  onTab,
  children,
}: {
  tab: TabId
  onTab: (tab: TabId) => void
  children: ReactNode
}) {
  const { mode, email, syncError, clearSyncError, realtimeNotice } = useStudio()
  const status = mode === 'local' ? '本機' : email ? '雲端' : '未登入'

  return (
    <div className="app-shell">
      <aside className="side-nav">
        <div>
          <Brand />
          <Swatches />
        </div>
        <nav aria-label="主要">
          {NAV.map((item) => (
            <button
              key={item.id}
              className="nav-btn"
              type="button"
              aria-current={tab === item.id ? 'page' : undefined}
              onClick={() => onTab(item.id)}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </nav>
        <div className="side-spacer">
          <p className="muted">
            <span className={mode === 'local' ? 'status-dot' : email ? 'status-dot remote' : 'status-dot wait'} /> {status}
          </p>
          <button className="nav-btn" type="button" aria-current={tab === 'settings' ? 'page' : undefined} onClick={() => onTab('settings')}>
            設定
          </button>
        </div>
      </aside>
      <div>
        <header className="mobile-topbar">
          <Brand />
          <button className="btn quiet" type="button" onClick={() => onTab('settings')}>
            設定
          </button>
          <Swatches />
        </header>
        <main className="main">
          <div className="main-inner">
            {mode === 'remote' && !email ? (
              <div className="notice">
                <p>已填寫 Supabase 連線。請到設定登入，iPhone、iPad 與電腦就會即時同步。</p>
              </div>
            ) : null}
            {realtimeNotice ? <div className="notice"><p>{realtimeNotice}</p></div> : null}
            {children}
          </div>
        </main>
      </div>
      <nav className="bottom-nav" aria-label="主要">
        {NAV.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-label={item.label}
            aria-current={tab === item.id ? 'page' : undefined}
            onClick={() => onTab(item.id)}
          >
            {item.icon}
            <span>{item.short}</span>
          </button>
        ))}
      </nav>
      {syncError ? (
        <div className="toast" role="alert">
          <p>{syncError}</p>
          <div className="row-actions">
            <button className="btn quiet" type="button" onClick={clearSyncError}>
              關閉
            </button>
            <button className="btn primary" type="button" onClick={() => window.location.reload()}>
              重新載入
            </button>
          </div>
        </div>
      ) : null}
    </div>
  )
}

function Brand() {
  return (
    <div className="brand">
      <Feather />
      <div className="brand-copy">
        <p className="eyebrow">微睡みの天使</p>
        <p className="brand-name">
          <span className="ink-cocoa">Cosplay </span>
          <span className="ink-veil">Control </span>
          <span className="ink-gold">Studio</span>
        </p>
      </div>
    </div>
  )
}

export function PageIntro({ title, lede }: { title: string; lede: string }) {
  return (
    <header className="page-intro">
      <h1>{title}</h1>
      <p>{lede}</p>
    </header>
  )
}
