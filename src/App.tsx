import { useEffect, useState } from 'react'
import { StudioProvider, useStudio } from './context/StudioContext'
import type { TabId } from './types'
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
  const [tab, setTab] = useState<TabId>(() => initialTab())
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
      {tab === 'dashboard' && <Dashboard onOpen={setTab} />}
      {tab === 'characters' && <Characters />}
      {tab === 'ig' && <IgStudio />}
      {tab === 'gear' && <Gear />}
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
