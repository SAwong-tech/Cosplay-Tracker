import { useId } from 'react'

export function Feather({ className = 'feather' }: { className?: string }) {
  const raw = useId().replace(/:/g, '')
  const gold = `gold-${raw}`
  const glow = `glow-${raw}`
  return (
    <svg className={className} viewBox="0 0 160 240" aria-hidden="true">
      <defs>
        <linearGradient id={gold} x1="20%" y1="0%" x2="80%" y2="100%">
          <stop offset="0%" stopColor="#fbf6e8" />
          <stop offset="45%" stopColor="#e4d7ae" />
          <stop offset="100%" stopColor="#d2c296" />
        </linearGradient>
        <radialGradient id={glow} cx="50%" cy="42%" r="52%">
          <stop offset="0%" stopColor="#fff8e4" stopOpacity="0.95" />
          <stop offset="70%" stopColor="#d2c296" stopOpacity="0.2" />
          <stop offset="100%" stopColor="#d2c296" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="80" cy="112" rx="64" ry="82" fill={`url(#${glow})`} />
      <path fill={`url(#${gold})`} d="M80 16c22 34 36 70 31 112-4 32-18 62-31 88-13-26-27-56-31-88C44 86 58 50 80 16z" />
      <path d="M80 34c0 50 0 100 0 158" stroke="#ab9b8e" strokeWidth="1.4" fill="none" />
      <path
        d="M80 58c-16 8-24 14-30 22M80 80c-18 8-28 16-36 26M80 104c-16 6-26 14-34 24M80 128c-14 6-22 12-28 20M80 58c16 8 24 14 30 22M80 80c18 8 28 16 36 26M80 104c16 6 26 14 34 24M80 128c14 6 22 12 28 20"
        stroke="#f7f3e6"
        strokeWidth="1.3"
        fill="none"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function IconOverview() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <path d="M5 16V8M12 16V5M19 16v-4" strokeLinecap="round" />
      <path d="M4 19h16" strokeLinecap="round" />
    </svg>
  )
}

export function IconCharacters() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <circle cx="12" cy="8" r="3" />
      <path d="M6 19c1.2-3 3.2-4.5 6-4.5S16.8 16 18 19" strokeLinecap="round" />
    </svg>
  )
}

export function IconIg() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <rect x="4" y="4" width="16" height="16" rx="4" />
      <circle cx="12" cy="12" r="3.2" />
      <circle cx="17" cy="7" r="0.8" fill="currentColor" />
    </svg>
  )
}

export function IconGear() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <circle cx="12" cy="12" r="6.5" />
      <circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none" />
    </svg>
  )
}

export function Swatches() {
  return (
    <div className="swatches" aria-hidden="true">
      <span className="swatch cocoa-veil" />
      <span className="swatch veil-gold" />
      <span className="swatch mint-milk" />
    </div>
  )
}
