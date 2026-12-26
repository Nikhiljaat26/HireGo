import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search } from 'lucide-react'
import { api, call } from '../services/api'
import { useAuth } from '../context/AuthContext'

type Item = { label: string; sub: string; to: string; kind: string }

export default function GlobalSearch({ pages }: { pages: { to: string; label: string }[] }) {
  const { user, token } = useAuth(); const navigate = useNavigate()
  const [q, setQ] = useState(''); const [open, setOpen] = useState(false); const [data, setData] = useState<Item[]>([]); const [hi, setHi] = useState(0); const loaded = useRef(false)
  const role = user?.role || 'CANDIDATE'; const base = `/${role.toLowerCase()}`

  async function load() {
    if (loaded.current || !token) return
    loaded.current = true
    const items: Item[] = []
    const job = (j: any) => items.push({ label: j.title, sub: [j.companyName, j.location].filter(Boolean).join(' · '), to: `${base}/jobs?q=${encodeURIComponent(j.title)}`, kind: 'Job' })
    try {
      if (role === 'CANDIDATE') (await api.jobs()).forEach(job)
      if (role === 'RECRUITER') (await call<any[]>('/api/v1/recruiter/jobs', {}, token)).forEach(job)
      if (role === 'ADMIN') {
        const [jobs, cands, recs] = await Promise.all([call<any[]>('/api/admin/jobs', {}, token), call<any[]>('/api/admin/users?role=CANDIDATE', {}, token), call<any[]>('/api/admin/users?role=RECRUITER', {}, token)])
        jobs.forEach(job)
        cands.forEach(c => items.push({ label: c.name, sub: c.email, to: `${base}/candidates?q=${encodeURIComponent(c.email)}`, kind: 'Candidate' }))
        recs.forEach(r => items.push({ label: r.company || r.name, sub: r.email, to: `${base}/recruiters?q=${encodeURIComponent(r.email)}`, kind: 'Recruiter' }))
      }
    } catch { loaded.current = false }
    setData(items)
  }

  const results = useMemo(() => {
    const t = q.trim().toLowerCase(); if (!t) return []
    const pg: Item[] = pages.filter(p => p.label.toLowerCase().includes(t)).map(p => ({ label: p.label, sub: 'Go to page', to: `${base}/${p.to}`, kind: 'Page' }))
    return [...pg, ...data.filter(d => `${d.label} ${d.sub}`.toLowerCase().includes(t))].slice(0, 8)
  }, [q, data, pages, base])
  useEffect(() => { setHi(0) }, [q])

  function go(r: Item) { navigate(r.to); setOpen(false); setQ('') }
  function key(e: React.KeyboardEvent) {
    if (e.key === 'ArrowDown') { e.preventDefault(); setHi(h => Math.min(h + 1, results.length - 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setHi(h => Math.max(h - 1, 0)) }
    else if (e.key === 'Enter' && results[hi]) go(results[hi])
    else if (e.key === 'Escape') { setOpen(false); (e.target as HTMLInputElement).blur() }
  }
  return <div className="topbar-search gsearch"><Search size={17} />
    <input value={q} placeholder="Search pages, jobs and people" aria-label="Search" onFocus={() => { setOpen(true); load() }} onBlur={() => setOpen(false)} onChange={e => { setQ(e.target.value); setOpen(true) }} onKeyDown={key} />
    {open && q.trim() && <div className="gsearch-results" role="listbox">{results.length ? results.map((r, i) =>
      <button key={r.kind + r.to + i} role="option" aria-selected={i === hi} className={i === hi ? 'on' : ''} onMouseDown={e => { e.preventDefault(); go(r) }} onMouseEnter={() => setHi(i)}>
        <span className="kind">{r.kind}</span><span><b>{r.label}</b><small>{r.sub}</small></span></button>) : <div className="gsearch-none">No matches for “{q.trim()}”</div>}</div>}</div>
}
