import type { TabId } from '../types'

export interface OpenTarget {
  tab: TabId
  lensId: string
  focus: '' | 'wig' | 'appearance'
}

export function readOpenTarget(search: string): OpenTarget | null {
  const params = new URLSearchParams(search)
  const open = params.get('open')
  if (open !== 'dashboard' && open !== 'characters' && open !== 'ig' && open !== 'gear' && open !== 'settings') return null
  const focus = params.get('focus')
  return {
    tab: open,
    lensId: params.get('lens') ?? '',
    focus: focus === 'wig' || focus === 'appearance' ? focus : '',
  }
}

export function isIos(): boolean {
  if (typeof navigator === 'undefined') return false
  const agent = navigator.userAgent
  return /iPad|iPhone|iPod/.test(agent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
}

export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false
  const ios = navigator as Navigator & { standalone?: boolean }
  return window.matchMedia('(display-mode: standalone)').matches || ios.standalone === true
}

export function urlBase64ToUint8Array(value: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (value.length % 4)) % 4)
  const base64 = (value + padding).replace(/-/g, '+').replace(/_/g, '/')
  const raw = atob(base64)
  const bytes = new Uint8Array(new ArrayBuffer(raw.length))
  for (let index = 0; index < raw.length; index += 1) bytes[index] = raw.charCodeAt(index)
  return bytes
}

export function looksLikeVapidPublicKey(value: string): boolean {
  return /^[A-Za-z0-9_-]{80,200}$/.test(value.trim())
}
