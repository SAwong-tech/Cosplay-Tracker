import { useEffect, useState } from 'react'
import { StudioProvider, useStudio } from './context/StudioContext'
import type { TabId } from './types'
import { readOpenTarget, type OpenTarget } from './lib/push'
import type { StudioReminder } from './lib/reminders'
import { Feather } from './components/Icons'
import { Layout } from './components/Layout'
import { Characters } from './views/Characters'
import { Dashboard } from './views/Dashboard'
import { Gear } from './views/Gear'
import { IgStudio } from './views/IgStudio'
import { Settings } from './views/Settings'

export function App() {
  return (
    <StudioProvider>
      <Shell />
    </StudioProvider>
  )
}

function Shell() {
  const { ready } = useStudio()
  const [focus, setFocus] = useState<OpenTarget | null>(() => readOpenTarget(window.location.search))
  const [tab, setTab] = useState<TabId>(() => readOpenTarget(window.location.search)?.tab ?? initialTab())
  useEffect(() => {
    const open = readOpenTarget(window.location.search)
    if (!open) return
    const url = new URL(window.location.href)
    url.searchParams.delete('open')
    url.searchParams.delete('lens')
    url.searchParams.delete('focus')
    window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`)
  }, [])
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type !== 'ccs-open' || typeof event.data.url !== 'string') return
      const open = readOpenTarget(new URL(event.data.url, window.location.origin).search)
      if (!open) return
      setTab(open.tab)
      setFocus({ ...open })
    }
    navigator.serviceWorker.addEventListener('message', onMessage)
    return () => navigator.serviceWorker.removeEventListener('message', onMessage)
  }, [])
  function openPlace(next: TabId, reminder?: StudioReminder) {
    setTab(next)
    if (!reminder) return
    setFocus({
      tab: reminder.tab,
      lensId: reminder.lensId ?? '',
      focus: reminder.focus ?? '',
    })
  }
  useEffect(() => {
    try {
      sessionStorage.setItem('ccs-tab', tab)
    } catch {
      // Ignore private-mode storage failures.
    }
  }, [tab])

  if (!ready) {
    return (
      <div className="boot">
        <Feather className="feather feather-lg" />
        <p>正在整理工作室…</p>
      </div>
    )
  }

  return (
    <Layout tab={tab} onTab={setTab}>
      {tab === 'dashboard' && <Dashboard onOpen={openPlace} focus={focus} />}
      {tab === 'characters' && <Characters />}
      {tab === 'ig' && <IgStudio />}
      {tab === 'gear' && <Gear onOpen={openPlace} focus={focus} />}
      {tab === 'settings' && <Settings />}
    </Layout>
  )
}

function initialTab(): TabId {
  try {
    const value = sessionStorage.getItem('ccs-tab')
    if (value === 'dashboard' || value === 'characters' || value === 'ig' || value === 'gear' || value === 'settings') return value
  } catch {
    // Ignore private-mode storage failures.
  }
  return 'dashboard'
}
