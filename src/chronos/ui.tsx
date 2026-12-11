import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowUpRight, ChevronRight, Database, LockKeyhole, X, Search, Files } from 'lucide-react'
import { Link } from '@tanstack/react-router'
import { sources, pathOf } from './model'

export const SourceContext = createContext<(ids: string[]) => void>(() => {})
export function Source({ ids = [], label = 'Sources' }: { ids?: string[]; label?: string }) {
  const open = useContext(SourceContext)
  return (
    <button className="source" onClick={() => open(ids)}>
      <Database size={15} />
      {label}
      <ArrowUpRight size={14} />
    </button>
  )
}
export function Dialog({
  close,
  title,
  children,
}: {
  close: () => void
  title: string
  children: ReactNode
}) {
  const el = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = el.current!
    dialog.showModal()
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      dialog.close()
      document.body.style.overflow = previous
    }
  }, [])
  return (
    <dialog
      ref={el}
      onCancel={close}
      aria-label={title}
      onClick={(e) => {
        if (e.target === el.current) close()
      }}
    >
      <div className="dialog-body">
        <div className="flex items-center justify-between gap-3 mb-5">
          <h2>{title}</h2>
          <button className="iconBtn" onClick={close} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
export function Receipts({ ids, close }: { ids: string[]; close: () => void }) {
  const [term, setTerm] = useState('')
  const list = Object.entries(sources).filter(
    ([id, v]) =>
      (!ids.length || ids.includes(id)) &&
      (v.label + ' ' + v.hash).toLowerCase().includes(term.toLowerCase()),
  )
  return (
    <Dialog close={close} title="Source register">
      <p className="muted">
        Each SHA-256 fingerprint identifies the exact input file used in the export. The local provenance
        log maps fingerprints to file paths.
      </p>
      <label className="input my-4">
        <Search size={17} />
        <input
          type="search"
          placeholder="Find a source or hash"
          value={term}
          onChange={(e) => setTerm(e.target.value)}
        />
      </label>
      {list.map(([id, s]) => (
        <div key={id} className="receipt">
          <b>
            <Files size={15} />
            {s.label}
          </b>
          <code>{s.hash}</code>
        </div>
      ))}
      {!list.length && <p>No matching sources.</p>}
    </Dialog>
  )
}
export function Segments<T extends string>({
  items,
  value,
  onChange,
  label,
}: {
  items: readonly T[]
  value: T
  onChange: (v: T) => void
  label: string
}) {
  return (
    <div className="segments" role="group" aria-label={label}>
      {items.map((i) => (
        <button key={i} aria-pressed={i === value} onClick={() => onChange(i)}>
          {i}
        </button>
      ))}
    </div>
  )
}
export function Heading({
  tag,
  title,
  children,
  action,
}: {
  tag: string
  title: string
  children: ReactNode
  action?: ReactNode
}) {
  return (
    <section className="heading flex flex-wrap gap-5 justify-between items-end">
      <div>
        <div className="kicker">{tag}</div>
        <h1>{title}</h1>
        <div className="muted">{children}</div>
      </div>
      {action}
    </section>
  )
}
export function Pending() {
  return (
    <span className="pending">
      <i />
      Pending final lock
    </span>
  )
}
export function Locked() {
  return (
    <span className="locked">
      <LockKeyhole size={12} />
      Locked
    </span>
  )
}
export function Next({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link className="cta" to={pathOf(href)}>
      {children} <ChevronRight size={16} />
    </Link>
  )
}
