import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Search, X } from 'lucide-react'

function plain(n: ReactNode): string {
  if (n == null || typeof n === 'boolean') return ''
  if (typeof n === 'string' || typeof n === 'number') return String(n)
  if (Array.isArray(n)) return n.map(plain).join('')
  if (typeof n === 'object' && 'props' in n) return plain((n as { props?: { children?: ReactNode } }).props?.children)
  return ''
}

export function toneOf(text: string): string {
  if (/reject|expired|suspend|timed|not verified|not eligible|below|failed/i.test(text)) return 'red'
  if (/pending|review|needs|waiting|draft/i.test(text)) return 'amber'
  if (/interview|shortlist|built-in|added by admin/i.test(text)) return 'indigo'
  if (/approved|active|available|selected|verified|submitted|eligible|yes|completed/i.test(text)) return 'green'
  return 'gray'
}

export function Badge({ children, tone }: { children: ReactNode; tone?: string }) {
  return <span className={`badge ${tone || toneOf(plain(children))}`}>{children}</span>
}

const PALETTE = ['#5b5ce2', '#0e9f9a', '#d97706', '#db2777', '#2563eb', '#7c3aed', '#059669']
export function Avatar({ name, square = false, size = 40 }: { name?: string; square?: boolean; size?: number }) {
  const t = (name || '?').trim()
  const color = PALETTE[[...t].reduce((a, c) => a + c.charCodeAt(0), 0) % PALETTE.length]
  const initials = t.replace(/\(.*?\)/g, '').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '?'
  return <span className="avatar-i" style={{ width: size, height: size, background: color + '1a', color, borderRadius: square ? 11 : '50%', fontSize: size * 0.36 }}>{initials}</span>
}

export function Modal({ children, onClose, wide }: { children: ReactNode; onClose: () => void; wide?: boolean }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', h); document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', h); document.body.style.overflow = '' }
  }, [onClose])
  return <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}>
    <div className="modal" role="dialog" aria-modal="true" style={wide ? { width: 'min(980px,100%)' } : undefined}>
      <button className="modal-x" aria-label="Close" onClick={onClose}><X size={18} /></button>{children}</div></div>
}

/** A search text that starts from ?q= in the address, so the top search bar can send people to a pre-filtered page. */
export function useUrlQuery() {
  const { search } = useLocation()
  const [q, setQ] = useState(new URLSearchParams(search).get('q') || '')
  useEffect(() => { setQ(new URLSearchParams(search).get('q') || '') }, [search])
  return [q, setQ] as const
}

export function usePaged<T>(list: T[], size = 8) {
  const [page, setPage] = useState(1)
  const pages = Math.max(1, Math.ceil(list.length / size)); const p = Math.min(page, pages)
  return { page: p, setPage, pages, total: list.length, size, items: list.slice((p - 1) * size, p * size) }
}

export function Pager({ page, pages, total, size, setPage }: { page: number; pages: number; total: number; size: number; setPage: (n: number) => void }) {
  if (total <= size) return null
  const from = (page - 1) * size + 1, to = Math.min(total, page * size)
  const nums = Array.from({ length: pages }, (_, i) => i + 1).filter(n => n === 1 || n === pages || Math.abs(n - page) <= 1)
  return <div className="pager"><span>Showing {from}–{to} of {total}</span><div>
    <button aria-label="Previous page" disabled={page === 1} onClick={() => setPage(page - 1)}><ChevronLeft size={15} /></button>
    {nums.map((n, i) => <span key={n}>{i > 0 && n - nums[i - 1] > 1 && <em>…</em>}<button className={n === page ? 'on' : ''} onClick={() => setPage(n)}>{n}</button></span>)}
    <button aria-label="Next page" disabled={page === pages} onClick={() => setPage(page + 1)}><ChevronRight size={15} /></button></div></div>
}

export function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return <label className="search-input"><Search size={16} /><input value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} /></label>
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return <div className="fgroup"><label>{label}</label>{children}{hint && <small>{hint}</small>}</div>
}

export function EmptyState({ icon, title, text }: { icon?: ReactNode; title: string; text: string }) {
  return <div className="empty-state">{icon && <div className="empty-icon">{icon}</div>}<b>{title}</b><p>{text}</p></div>
}

export function PanelHead({ title, text, children }: { title: string; text?: string; children?: ReactNode }) {
  return <div className="panel-head"><div><h3>{title}</h3>{text && <p>{text}</p>}</div>{children && <div className="row-actions">{children}</div>}</div>
}
