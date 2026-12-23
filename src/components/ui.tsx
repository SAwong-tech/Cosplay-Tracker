import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Feather } from './Icons'

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ')
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  )
}

export function ProgressBar({ value, label }: { value: number | null; label: string }) {
  const shown = value === null ? 0 : Math.max(0, Math.min(100, value))
  const text = value === null ? '—' : `${Math.round(value)}%`
  return (
    <div className="progress-block">
      <div className="progress-meta">
        <span>{label}</span>
        <span>{text}</span>
      </div>
      <div className="bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={shown} aria-label={label}>
        <div className={shown === 100 ? 'bar-fill done' : 'bar-fill'} style={{ width: `${shown}%` }} />
      </div>
    </div>
  )
}

export function EmptyState({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div className="empty">
      <Feather className="feather feather-sm" />
      <h3>{title}</h3>
      <p className="muted">{body}</p>
      {action}
    </div>
  )
}

export function Modal({
  title,
  onClose,
  children,
}: {
  title: string
  onClose: () => void
  children: ReactNode
}) {
  const backdropRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  useEffect(() => {
    const viewport = window.visualViewport
    const backdrop = backdropRef.current
    if (!viewport || !backdrop) return

    const sync = () => {
      backdrop.style.top = `${viewport.offsetTop}px`
      backdrop.style.height = `${viewport.height}px`
      backdrop.style.bottom = 'auto'
      const keyboardOpen = window.innerHeight - viewport.height > 120 || viewport.height < 560
      backdrop.classList.toggle('keyboard-open', keyboardOpen)
    }

    sync()
    viewport.addEventListener('resize', sync)
    viewport.addEventListener('scroll', sync)
    window.addEventListener('resize', sync)
    return () => {
      viewport.removeEventListener('resize', sync)
      viewport.removeEventListener('scroll', sync)
      window.removeEventListener('resize', sync)
      backdrop.style.top = ''
      backdrop.style.height = ''
      backdrop.style.bottom = ''
      backdrop.classList.remove('keyboard-open')
    }
  }, [])

  return (
    <div className="modal-backdrop" ref={backdropRef} onMouseDown={onClose}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="dialog-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <h2 id="dialog-title">{title}</h2>
        {children}
      </div>
    </div>
  )
}

export function useConfirm() {
  const [pending, setPending] = useState<null | { title: string; body: string; confirmLabel: string; run: () => Promise<void> }>(null)
  const [busy, setBusy] = useState(false)

  function ask(title: string, body: string, run: () => Promise<void>, confirmLabel = '確認刪除') {
    setPending({ title, body, confirmLabel, run })
  }

  async function confirm(event?: FormEvent) {
    event?.preventDefault()
    if (!pending) return
    setBusy(true)
    try {
      await pending.run()
      setPending(null)
    } catch {
      // Callers surface the message. Keep the dialog open.
    } finally {
      setBusy(false)
    }
  }

  const dialog = pending ? (
    <Modal title={pending.title} onClose={() => (busy ? undefined : setPending(null))}>
      <p>{pending.body}</p>
      <div className="row-actions" style={{ marginTop: 16 }}>
        <button className="btn quiet" type="button" onClick={() => setPending(null)} disabled={busy}>
          取消
        </button>
        <button className="btn danger" type="button" onClick={() => void confirm()} disabled={busy}>
          {pending.confirmLabel}
        </button>
      </div>
    </Modal>
  ) : null

  return { ask, dialog }
}

export function FormError({ message }: { message: string | null }) {
  if (!message) return null
  return <p className="form-error">{message}</p>
}

export function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : '未能完成。'
}
