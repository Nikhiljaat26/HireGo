import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Bell, BriefcaseBusiness, FileText, Mail, Phone, ShieldCheck, Trash2, Upload } from 'lucide-react'
import { call, downloadFile } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { Avatar, Badge, EmptyState, Field, Modal, PanelHead, Pager, SearchBox, usePaged, useUrlQuery } from '../components/ui'
import { ExpiryBadge, JobDetailModal, isExpired } from '../components/JobDetail'
import { LevelBadge, RequirementTable, SkillCards } from '../components/SkillResults'

const msgOf = (e: unknown, d: string) => e instanceof Error ? e.message : d
const when = (iso?: string) => iso ? new Date(iso).toLocaleDateString() : '—'
function ago(iso: string) {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000)
  if (m < 1) return 'Just now'; if (m < 60) return `${m} min ago`; if (m < 1440) return `${Math.round(m / 60)} h ago`
  return `${Math.round(m / 1440)} d ago`
}
const Row = ({ k, v }: { k: string; v: any }) => v ? <div className="kv"><span>{k}</span><b>{String(v)}</b></div> : null

export function NotificationsModule() {
  const { token } = useAuth(); const [items, setItems] = useState<any[]>([])
  const load = () => call<any>('/api/v1/notifications', {}, token!).then(d => setItems(d.items)).catch(() => {})
  useEffect(() => { load(); const t = setInterval(load, 20000); return () => clearInterval(t) }, [token])
  const pg = usePaged(items, 10)
  return <section className="panel"><PanelHead title="Notifications" text="Updates about your jobs, applications and assessments.">
    <button className="btn btn-outline btn-sm" disabled={!items.some(n => !n.read)} onClick={() => call('/api/v1/notifications/read-all', { method: 'POST' }, token!).then(load)}>Mark all as read</button>
    <button className="btn btn-outline btn-sm danger" disabled={!items.length} onClick={() => confirm('Delete all notifications?') && call('/api/v1/notifications', { method: 'DELETE' }, token!).then(load)}>Clear all</button></PanelHead>
    {pg.items.length ? <ul className="notif-list">{pg.items.map(n => <li key={n.id} className={n.read ? '' : 'unread'}><span className="dot" /><div><b>{n.message}</b><small>{ago(n.createdAt)}</small></div>
      <button className="icon-btn" aria-label="Delete notification" onClick={() => call('/api/v1/notifications/' + n.id, { method: 'DELETE' }, token!).then(load)}><Trash2 size={15} /></button></li>)}</ul>
      : <EmptyState icon={<Bell size={22} />} title="You’re all caught up" text="New notifications will appear here." />}
    <Pager {...pg} /></section>
}

export function ResumeCard() {
  const { token } = useAuth(); const [r, setR] = useState<any>(null); const [msg, setMsg] = useState(''); const [err, setErr] = useState(''); const ref = useRef<HTMLInputElement>(null)
  const load = () => call<any>('/api/v1/candidate/resume', {}, token!).then(setR).catch(() => {})
  useEffect(() => { load() }, [token])
  async function up(f?: File) { if (!f) return; setErr(''); setMsg(''); const fd = new FormData(); fd.append('file', f)
    try { await call('/api/v1/candidate/resume', { method: 'POST', body: fd }, token!); setMsg('Resume uploaded.'); load() } catch (x) { setErr(msgOf(x, 'Upload failed.')) } }
  return <section className="panel"><PanelHead title="Resume" text="PDF, DOC or DOCX, up to 5 MB. Only recruiters of jobs you apply to can open it.">
    <input ref={ref} type="file" accept=".pdf,.doc,.docx" hidden onChange={e => up(e.target.files?.[0])} />
    <button className="btn btn-primary btn-sm" onClick={() => ref.current?.click()}><Upload size={14} /> {r ? 'Replace resume' : 'Upload resume'}</button></PanelHead>
    {err && <div className="form-error">{err}</div>}{msg && <div className="form-success">{msg}</div>}
    {r ? <div className="file-card"><span className="file-icon"><FileText size={20} /></span><div><b>{r.fileName}</b><small>{Math.round(r.size / 1024)} KB · uploaded {when(r.uploadedAt)}</small></div>
      <button className="btn btn-outline btn-sm" onClick={() => downloadFile('/api/v1/candidate/resume/file', token!, r.fileName).catch(e => setErr(e.message))}>Download</button></div>
      : <EmptyState icon={<FileText size={22} />} title="No resume uploaded" text="Upload your resume so recruiters can review it when you apply." />}</section>
}

export function CandidateView({ appId, onClose }: { appId: string; onClose: () => void }) {
  const { token } = useAuth(); const [d, setD] = useState<any>(null); const [err, setErr] = useState('')
  useEffect(() => { setD(null); call<any>(`/api/v1/recruiter/applicants/${appId}/profile`, {}, token!).then(setD).catch(e => setErr(msgOf(e, 'Could not load profile.'))) }, [appId, token])
  const p = d?.profile || {}
  return <Modal onClose={onClose}><div className="modal-head"><Avatar name={d?.name} size={52} /><div><h3>{d?.name || 'Candidate profile'}</h3><p>{d?.email}</p></div></div>
    <p className="muted-small">Shared with you because this candidate applied to your job.</p>{err && <div className="form-error">{err}</div>}
    {d && <><div className="kv-grid"><Row k="Phone" v={p.phone} /><Row k="Location" v={[p.city, p.state].filter(Boolean).join(', ')} /><Row k="College" v={p.college} /><Row k="Degree" v={[p.degree, p.branch].filter(Boolean).join(', ')} />
      <Row k="Graduation year" v={p.graduationYear} /><Row k="CGPA / percentage" v={p.cgpa} /><Row k="Experience (years)" v={p.experienceYears} /><Row k="LinkedIn" v={p.linkedin} /><Row k="GitHub" v={p.github} /><Row k="Portfolio" v={p.portfolio} /></div>
      {p.about && <><h4 className="modal-h">About</h4><p className="modal-text">{p.about}</p></>}
      {d.requirements?.length > 0 && <><h4 className="modal-h">Assessment results for {d.jobTitle}</h4><RequirementTable rows={d.requirements} /></>}
      <h4 className="modal-h">All verified skills</h4>{d.skillScores.length ? <SkillCards scores={d.skillScores} /> : <p className="muted-small">No assessments taken yet.</p>}
      {p.skills?.length > 0 && <><h4 className="modal-h">Skills listed</h4><div className="chips">{p.skills.map((s: string) => <span className="chip" key={s}>{s}</span>)}</div></>}
      {!d.profile && <p className="muted-small">This candidate has not filled in their profile yet.</p>}</>}</Modal>
}

export function AdminUsers() {
  const { token } = useAuth(); const [rows, setRows] = useState<any[]>([]); const [q, setQ] = useUrlQuery(); const [err, setErr] = useState(''); const [view, setView] = useState('')
  const load = () => call<any[]>('/api/admin/users?role=CANDIDATE', {}, token!).then(setRows).catch(e => setErr(msgOf(e, 'Could not load.')))
  useEffect(() => { load() }, [token])
  const set = (id: string, status: string) => call(`/api/admin/users/${id}/status`, { method: 'POST', body: JSON.stringify({ status }) }, token!).then(load).catch(e => setErr(e.message))
  const remove = (r: any) => { if (confirm(`Delete ${r.name}'s account and all their data (profile, resume, applications and scores)? This cannot be undone.`)) call(`/api/admin/users/${r.id}`, { method: 'DELETE' }, token!).then(load).catch(e => setErr(e.message)) }
  const list = rows.filter(r => (r.name + r.email).toLowerCase().includes(q.toLowerCase())); const pg = usePaged(list, 8)
  return <section className="panel"><PanelHead title="Candidates" text={`${rows.length} registered. Suspended accounts cannot sign in.`}><SearchBox value={q} onChange={setQ} placeholder="Search name or email" /></PanelHead>
    {err && <div className="form-error">{err}</div>}
    {pg.items.length ? <div className="table-wrap"><table className="dtable"><thead><tr><th>Candidate</th><th>Joined</th><th>Status</th><th /></tr></thead><tbody>
      {pg.items.map(r => <tr key={r.id}><td><div className="cell-user"><Avatar name={r.name} /><div><b className="link" onClick={() => setView(r.id)}>{r.name}</b><small>{r.email}</small></div></div></td><td>{when(r.createdAt)}</td><td><Badge>{r.status === 'APPROVED' ? 'Active' : r.status}</Badge></td>
        <td><div className="row-actions wrap right"><button className="btn btn-outline btn-sm" onClick={() => setView(r.id)}>View profile</button>
          <button className="btn btn-outline btn-sm" onClick={() => downloadFile('/api/admin/resume?email=' + encodeURIComponent(r.email), token!, 'resume').catch(e => setErr(e.message))}>Resume</button>
          {r.status === 'SUSPENDED' ? <button className="btn btn-primary btn-sm" onClick={() => set(r.id, 'APPROVED')}>Activate</button> : <button className="btn btn-outline btn-sm danger" onClick={() => set(r.id, 'SUSPENDED')}>Suspend</button>}
          <button className="btn btn-outline btn-sm danger" onClick={() => remove(r)}>Delete</button></div></td></tr>)}</tbody></table></div>
      : <EmptyState title="No candidates found" text="Registered candidates will appear here." />}
    <Pager {...pg} />{view && <AdminCandidateView id={view} onClose={() => setView('')} />}</section>
}

function AdminCandidateView({ id, onClose }: { id: string; onClose: () => void }) {
  const { token } = useAuth(); const [d, setD] = useState<any>(null); const [err, setErr] = useState('')
  useEffect(() => { setD(null); call<any>('/api/admin/candidates/' + id, {}, token!).then(setD).catch(e => setErr(msgOf(e, 'Could not load.'))) }, [id, token])
  const p = d?.profile || {}
  return <Modal onClose={onClose} wide><div className="modal-head"><Avatar name={d?.name} size={52} /><div><h3>{d?.name || 'Candidate'}</h3><p>{d?.email}</p></div>
    {d && <div className="row-actions"><Badge tone={d.emailVerified ? 'green' : 'red'}>{d.emailVerified ? 'Email verified' : 'Email not verified'}</Badge><Badge>{d.status === 'APPROVED' ? 'Active' : d.status}</Badge></div>}</div>
    {err && <div className="form-error">{err}</div>}
    {d && <><div className="kv-grid"><Row k="Phone" v={p.phone} /><Row k="Location" v={[p.city, p.state].filter(Boolean).join(', ')} /><Row k="College" v={p.college} /><Row k="Degree" v={[p.degree, p.branch].filter(Boolean).join(', ')} /><Row k="Graduation year" v={p.graduationYear} /><Row k="CGPA / percentage" v={p.cgpa} /><Row k="Experience (years)" v={p.experienceYears} /><Row k="LinkedIn" v={p.linkedin} /><Row k="GitHub" v={p.github} /><Row k="Portfolio" v={p.portfolio} /><Row k="Joined" v={when(d.createdAt)} /></div>
      {p.about && <><h4 className="modal-h">About</h4><p className="modal-text">{p.about}</p></>}
      <h4 className="modal-h">Assessment results</h4>{d.skillScores.length ? <SkillCards scores={d.skillScores} /> : <p className="muted-small">None yet.</p>}
      <h4 className="modal-h">Applications ({d.applications.length})</h4>{d.applications.length ? <div className="table-wrap"><table className="dtable"><tbody>{d.applications.map((a: any, i: number) => <tr key={i}><td>{a.job}</td><td>{when(a.appliedAt)}</td><td><Badge>{a.status}</Badge></td></tr>)}</tbody></table></div> : <p className="muted-small">No applications.</p>}
      <div className="modal-actions">{d.resume && <button className="btn btn-outline btn-sm" onClick={() => downloadFile('/api/admin/resume?email=' + encodeURIComponent(d.email), token!, d.resume.fileName).catch(e => setErr(e.message))}>Download resume</button>}<button className="btn btn-primary btn-sm" onClick={onClose}>Close</button></div></>}</Modal>
}

export function AdminRecruiters() {
  const { token } = useAuth(); const [rows, setRows] = useState<any[]>([]); const [err, setErr] = useState(''); const [view, setView] = useState(''); const [q, setQ] = useUrlQuery()
  const load = () => call<any[]>('/api/admin/users?role=RECRUITER', {}, token!).then(setRows).catch(e => setErr(msgOf(e, 'Could not load.')))
  useEffect(() => { load() }, [token])
  const act = (p: string, body?: any) => call(p, { method: 'POST', body: body && JSON.stringify(body) }, token!).then(load).catch(e => setErr(e.message))
  const list = rows.filter(r => `${r.name} ${r.email} ${r.company}`.toLowerCase().includes(q.toLowerCase())); const pg = usePaged(list, 8)
  return <section className="panel"><PanelHead title="Recruiters" text="Approve a company only after its email is verified."><SearchBox value={q} onChange={setQ} placeholder="Search company or recruiter" /></PanelHead>{err && <div className="form-error">{err}</div>}
    {pg.items.length ? <div className="table-wrap"><table className="dtable"><thead><tr><th>Company</th><th>Contact</th><th>Applied</th><th>Status</th><th /></tr></thead><tbody>
      {pg.items.map(r => <tr key={r.id}><td><div className="cell-user"><Avatar name={r.company || r.name} square /><div><b className="link" onClick={() => setView(r.id)}>{r.company}</b><small>{r.name}</small></div></div></td>
        <td><div className="contact"><span><Mail size={12} /> {r.email} <Badge tone={r.emailVerified ? 'green' : 'red'}>{r.emailVerified ? 'Verified' : 'Not verified'}</Badge></span><span><Phone size={12} /> {r.phone}</span></div></td>
        <td>{when(r.createdAt)}</td><td><Badge>{r.status}</Badge></td>
        <td><div className="row-actions wrap right"><button className="btn btn-outline btn-sm" onClick={() => setView(r.id)}>View</button>
          {r.status === 'PENDING' && <><button className="btn btn-primary btn-sm" disabled={!r.emailVerified} title={!r.emailVerified ? 'The email must be verified first' : ''} onClick={() => act(`/api/admin/recruiters/${r.id}/approve`)}>Approve</button><button className="btn btn-outline btn-sm danger" onClick={() => act(`/api/admin/recruiters/${r.id}/reject`)}>Reject</button></>}
          {r.status === 'APPROVED' && <button className="btn btn-outline btn-sm danger" onClick={() => act(`/api/admin/users/${r.id}/status`, { status: 'SUSPENDED' })}>Suspend</button>}
          {r.status === 'SUSPENDED' && <button className="btn btn-primary btn-sm" onClick={() => act(`/api/admin/users/${r.id}/status`, { status: 'APPROVED' })}>Reactivate</button>}
          <button className="btn btn-outline btn-sm danger" onClick={() => confirm(`Delete ${r.company}'s recruiter account, all of its job posts and their applications? This cannot be undone.`) && call(`/api/admin/users/${r.id}`, { method: 'DELETE' }, token!).then(load).catch(e => setErr(e.message))}>Delete</button></div></td></tr>)}</tbody></table></div>
      : <EmptyState icon={<ShieldCheck size={22} />} title="No recruiter requests" text="New recruiter applications will appear here." />}
    <Pager {...pg} />{view && <AdminRecruiterView id={view} onClose={() => setView('')} />}</section>
}

function AdminRecruiterView({ id, onClose }: { id: string; onClose: () => void }) {
  const { token } = useAuth(); const [d, setD] = useState<any>(null); const [err, setErr] = useState(''); const [sel, setSel] = useState<any>(null)
  useEffect(() => { setD(null); call<any>(`/api/admin/recruiters/${id}/overview`, {}, token!).then(setD).catch(e => setErr(msgOf(e, 'Could not load.'))) }, [id, token])
  return <><Modal onClose={onClose} wide><div className="modal-head"><Avatar name={d?.company || d?.name} square size={52} /><div><h3>{d?.company || 'Recruiter'}</h3><p>Company profile and job posts</p></div>{d && <Badge>{d.status}</Badge>}</div>
    {err && <div className="form-error">{err}</div>}
    {d && <><div className="kv-grid"><Row k="Recruiter" v={d.name} /><Row k="Email" v={`${d.email} (${d.emailVerified ? 'verified' : 'not verified'})`} /><Row k="Phone" v={d.phone} /><Row k="Applied on" v={when(d.createdAt)} /></div>
      <h4 className="modal-h">Job posts ({d.jobs.length})</h4>
      {d.jobs.length ? <div className="table-wrap"><table className="dtable"><thead><tr><th>Job</th><th>Applicants</th><th>Closes</th><th /></tr></thead><tbody>{d.jobs.map((j: any) => <tr key={j.id}><td><b className="link" onClick={() => setSel(j)}>{j.title}</b><small className="block">{j.location}</small></td><td>{j.applicants}</td><td>{when(j.expiresAt)}</td><td><ExpiryBadge j={j} /></td></tr>)}</tbody></table></div> : <p className="muted-small">This recruiter has not posted any jobs.</p>}
      <div className="modal-actions"><button className="btn btn-primary btn-sm" onClick={onClose}>Close</button></div></>}</Modal>
    {sel && <JobDetailModal j={sel} onClose={() => setSel(null)} />}</>
}

export function AdminJobs() {
  const { token } = useAuth(); const [rows, setRows] = useState<any[]>([]); const [sel, setSel] = useState<any>(null); const [q, setQ] = useUrlQuery(); const [st, setSt] = useState('')
  const load = () => call<any[]>('/api/admin/jobs', {}, token!).then(setRows).catch(() => {})
  useEffect(() => { load() }, [token])
  const list = rows.filter(j => `${j.title} ${j.companyName} ${j.recruiterEmail}`.toLowerCase().includes(q.toLowerCase()) && (!st || (st === 'expired') === !!isExpired(j))); const pg = usePaged(list, 8)
  return <section className="panel"><PanelHead title="All jobs" text="Includes expired jobs. Remove anything inappropriate.">
    <SearchBox value={q} onChange={setQ} placeholder="Search job, company or recruiter" /><select className="control select" value={st} onChange={e => setSt(e.target.value)} aria-label="Status"><option value="">All</option><option value="active">Active</option><option value="expired">Expired</option></select></PanelHead>
    {pg.items.length ? <div className="table-wrap"><table className="dtable"><thead><tr><th>Job</th><th>Recruiter</th><th>Posted</th><th>Status</th><th /></tr></thead><tbody>
      {pg.items.map(j => <tr key={j.id}><td><div className="cell-user"><Avatar name={j.companyName || j.title} square /><div><b className="link" onClick={() => setSel(j)}>{j.title}</b><small>{j.companyName}</small></div></div></td><td>{j.recruiterEmail}</td><td>{when(j.publishedAt)}</td><td><ExpiryBadge j={j} /></td>
        <td><div className="row-actions right"><button className="btn btn-outline btn-sm" onClick={() => setSel(j)}>Details</button><button className="btn btn-outline btn-sm danger" onClick={() => confirm('Remove this job?') && call('/api/admin/jobs/' + j.id, { method: 'DELETE' }, token!).then(load)}>Remove</button></div></td></tr>)}</tbody></table></div>
      : <EmptyState icon={<BriefcaseBusiness size={22} />} title="No jobs found" text="Jobs published by recruiters will appear here." />}
    <Pager {...pg} />{sel && <JobDetailModal j={sel} onClose={() => setSel(null)} />}</section>
}

function Bars({ title, labels, data }: { title: string; labels: string[]; data: number[] }) {
  const max = Math.max(1, ...data); const total = data.reduce((a, b) => a + b, 0)
  return <div className="chart-card"><div><span>{title}</span><b>{total}</b></div>
    <div className="bars">{data.map((v, i) => <i key={i} title={`${labels[i]}: ${v}`} className={v ? 'on' : ''} style={{ height: `${Math.max(v ? 12 : 4, (v / max) * 100)}%` }} />)}</div></div>
}

export function AdminReports() {
  const { token } = useAuth(); const [days, setDays] = useState(30); const [r, setR] = useState<any>(null); const [s, setS] = useState<any>({}); const [err, setErr] = useState('')
  useEffect(() => { call<any>('/api/admin/stats', {}, token!).then(setS).catch(() => {}) }, [token])
  useEffect(() => { setErr(''); call<any>('/api/admin/reports?days=' + days, {}, token!).then(setR).catch(e => setErr(msgOf(e, 'Could not load the report.'))) }, [token, days])
  const items: [string, string][] = [['candidates', 'Candidates'], ['recruiters', 'Approved recruiters'], ['pendingRecruiters', 'Pending requests'], ['rejectedRecruiters', 'Rejected recruiters'], ['activeJobs', 'Active jobs'], ['expiredJobs', 'Expired jobs'], ['applications', 'Applications'], ['assessmentsCompleted', 'Assessments completed']]
  function exportCsv() {
    const names = Object.keys(r.series); const rows = [['Date', ...names].join(',')]
    r.days.forEach((d: string, i: number) => rows.push([d, ...names.map(n => r.series[n][i])].join(',')))
    const url = URL.createObjectURL(new Blob([rows.join('\n')], { type: 'text/csv' })); const a = document.createElement('a'); a.href = url; a.download = `hireai-report-${days}-days.csv`; a.click(); URL.revokeObjectURL(url)
  }
  const fTotal = r ? (Object.values(r.funnel) as number[]).reduce((a, b) => a + b, 0) : 0
  return <><div className="stats-grid four">{items.map(([k, l]) => <div className="stat-card" key={k}><div className="stat-top"><span>{l}</span></div><strong>{String(s[k] ?? '—')}</strong></div>)}</div>
    <section className="panel"><PanelHead title="Activity report" text="Daily counts for the selected period.">
      <select className="control select" value={days} onChange={e => setDays(Number(e.target.value))} aria-label="Period"><option value={7}>Last 7 days</option><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option></select>
      <button className="btn btn-outline btn-sm" disabled={!r} onClick={exportCsv}>Export CSV</button></PanelHead>{err && <div className="form-error">{err}</div>}
      {r && <div className="chart-grid">{Object.keys(r.series).map(k => <Bars key={k} title={k} labels={r.days} data={r.series[k]} />)}</div>}</section>
    {r && <div className="two-col"><section className="panel"><PanelHead title="Hiring funnel" text={`Conversion: ${fTotal ? Math.round(((r.funnel['Selected'] || 0) / fTotal) * 100) : 0}% of applications selected.`} />
      {Object.entries(r.funnel).map(([k, v]) => <div className="funnel-row" key={k}><span>{k}</span><div className="meter"><i style={{ width: `${fTotal ? ((v as number) / fTotal) * 100 : 0}%` }} /></div><b>{String(v)}</b></div>)}</section>
      <section className="panel"><PanelHead title="Company verification" text="Recruiter accounts by status." />
        {Object.keys(r.recruitersByStatus).length ? Object.entries(r.recruitersByStatus).map(([k, v]) => <div className="funnel-row" key={k}><span><Badge>{k}</Badge></span><div className="meter"><i style={{ width: '100%', opacity: .25 }} /></div><b>{String(v)}</b></div>) : <EmptyState title="No recruiters yet" text="Recruiter applications will be counted here." />}</section></div>}</>
}

const LEVELS = ['Beginner', 'Intermediate', 'Advanced']

export function AdminAssessments() {
  const { token } = useAuth()
  const [cfg, setCfg] = useState<any>(null); const [skills, setSkills] = useState<any[]>([]); const [att, setAtt] = useState<any[]>([]); const [sum, setSum] = useState<any[]>([])
  const [sel, setSel] = useState(''); const [qs, setQs] = useState<any[]>([]); const [qLevel, setQLevel] = useState('')
  const [addOpen, setAddOpen] = useState(false); const [skill, setSkill] = useState(''); const [level, setLevel] = useState('Intermediate'); const [lines, setLines] = useState('')
  const [msg, setMsg] = useState(''); const [err, setErr] = useState(''); const [skipped, setSkipped] = useState<string[]>([])
  const [conf, setConf] = useState<any>(null); const [confErr, setConfErr] = useState(''); const [confMsg, setConfMsg] = useState(''); const [genLevel, setGenLevel] = useState('Intermediate'); const [genCount, setGenCount] = useState(20); const [busy, setBusy] = useState(false)
  const [edit, setEdit] = useState<any>(null); const [editErr, setEditErr] = useState('')
  const load = () => {
    call<any>('/api/admin/assessments/config', {}, token!).then(setCfg).catch(() => {}); call<any[]>('/api/admin/assessments/skills', {}, token!).then(setSkills).catch(() => {})
    call<any[]>('/api/admin/assessments/attempts', {}, token!).then(setAtt).catch(() => {}); call<any[]>('/api/admin/assessments/summary', {}, token!).then(setSum).catch(() => {})
  }
  const loadQ = (k: string) => { setSel(k); call<any[]>('/api/admin/assessments/questions?skill=' + encodeURIComponent(k), {}, token!).then(setQs).catch(() => {}) }
  useEffect(() => { load() }, [token])
  const attPg = usePaged(att, 6)
  const setDefault = (mode: string) => call('/api/admin/assessments/default-mode', { method: 'PUT', body: JSON.stringify({ mode }) }, token!).then(load).catch(e => alert(e.message))
  async function saveConf() {
    setConfErr(''); setConfMsg('')
    try { await call('/api/admin/assessments/skill-settings', { method: 'PUT', body: JSON.stringify({ skill: conf.skill, mode: conf.mode === 'DEFAULT' ? null : conf.mode, levels: conf.levels }) }, token!); setConfMsg('Saved.'); load() }
    catch (x) { setConfErr(msgOf(x, 'Could not save.')) }
  }
  async function generate() {
    setConfErr(''); setConfMsg(''); setBusy(true)
    try { const r = await call<any>('/api/admin/assessments/generate', { method: 'POST', body: JSON.stringify({ skill: conf.skill, level: genLevel, count: genCount }) }, token!); setConfMsg(`The AI added ${r.added} ${r.level} questions to ${r.skill}. Review them under Questions.`); load() }
    catch (x) { setConfErr(msgOf(x, 'Could not generate questions.')) } finally { setBusy(false) }
  }
  async function add(e: FormEvent) {
    e.preventDefault(); setMsg(''); setErr(''); setSkipped([])
    try { const r = await call<any>('/api/admin/assessments/questions', { method: 'POST', body: JSON.stringify({ skill, level, lines }) }, token!); setMsg(`Added ${r.added} ${r.level} question(s) to ${r.skill}. This level now has ${r.totalNow} (it needs 20 to be offered in manual mode).`); setSkipped(r.skipped || []); if (r.added) setLines(''); load(); if (sel === r.skill) loadQ(r.skill) }
    catch (x) { setErr(msgOf(x, 'Could not add questions.')) }
  }
  async function createAi() {
    setErr(''); setMsg('')
    try { await call('/api/admin/assessments/skill-settings', { method: 'PUT', body: JSON.stringify({ skill, mode: 'AUTO', levels: LEVELS }) }, token!); setMsg(`${skill} was created. The AI will write its questions when candidates start it.`); load() }
    catch (x) { setErr(msgOf(x, 'Could not create the skill.')) }
  }
  const src = (k: any) => k.mode === 'AUTO' ? (cfg?.aiEnabled ? <Badge tone="indigo">Auto · AI</Badge> : <Badge tone="amber">Auto · AI not set up</Badge>) : <Badge tone="gray">Own questions</Badge>
  const shown = qs.filter(q => !qLevel || q.level === qLevel)
  return <>
    <section className="panel"><PanelHead title="Question source" text="Choose how assessments are created. You can override this for each skill below." />
      <div className="source-grid">
        <button className={`source-card ${cfg?.defaultMode === 'AUTO' ? 'on' : ''}`} onClick={() => setDefault('AUTO')}><b>Auto: the AI writes the questions</b><span>A fresh set is generated for every attempt, at the level the candidate picks. Questions are saved here so you can review them.</span></button>
        <button className={`source-card ${cfg?.defaultMode !== 'AUTO' ? 'on' : ''}`} onClick={() => setDefault('MANUAL')}><b>Manual: my own questions</b><span>Candidates get questions from your question bank. Each level needs at least 20 questions to be offered.</span></button></div>
      <div className="ai-status">{cfg?.aiEnabled ? <Badge tone="green">AI connected · {cfg.model}</Badge> : <Badge tone="amber">AI is not set up</Badge>}
        <small>{cfg?.aiEnabled ? 'Auto mode is ready to use.' : 'Add ANTHROPIC_API_KEY on the server and restart it. Until then, Auto falls back to your own questions.'}</small></div>
      <p className="muted-small">Levels: Beginner results count 70%, Intermediate 85% and Advanced 100% toward job requirements.</p></section>
    <section className="panel"><PanelHead title="Skills" text="Source, levels and question counts for every skill."><button className="btn btn-primary btn-sm" onClick={() => { setMsg(''); setErr(''); setAddOpen(true) }}>Add skill or questions</button></PanelHead>
      <div className="table-wrap"><table className="dtable"><thead><tr><th>Skill</th><th>Source</th><th>Levels offered</th><th>Questions (B / I / A)</th><th>Status</th><th /></tr></thead><tbody>
        {skills.map(k => <tr key={k.skill}><td><b>{k.skill}</b></td><td>{src(k)}{k.modeIsDefault && <small className="block">platform default</small>}</td>
          <td><div className="chips">{k.levels.map((l: string) => <span className="chip" key={l}>{l}</span>)}</div></td>
          <td>{LEVELS.map(l => k.byLevel[l]).join(' / ')}</td><td><Badge tone={k.available ? 'green' : 'amber'}>{k.available ? 'Available' : 'Needs questions'}</Badge></td>
          <td><div className="row-actions right"><button className="btn btn-outline btn-sm" onClick={() => { setConfErr(''); setConfMsg(''); setConf({ skill: k.skill, mode: k.modeIsDefault ? 'DEFAULT' : k.mode, levels: k.levels }) }}>Configure</button><button className="btn btn-outline btn-sm" onClick={() => { setQLevel(''); loadQ(k.skill) }}>Questions</button></div></td></tr>)}</tbody></table></div></section>
    <div className="two-col"><section className="panel"><PanelHead title="Recent attempts" text="Latest completed assessments." />
      {attPg.items.length ? attPg.items.map(a => <div className="funnel-row" key={a.id}><span><b>{a.skill}</b> <LevelBadge level={a.level} /><small className="block">{a.candidateEmail}{a.status === 'TIMED_OUT' ? ' · timed out' : ''}{a.source === 'AI' ? ' · AI questions' : ''}</small></span><span /><b>{a.percent}%</b></div>) : <EmptyState title="No attempts yet" text="Completed assessments will be listed here." />}<Pager {...attPg} /></section>
      <section className="panel"><PanelHead title="Analytics" text="Average score per skill." />
        {sum.length ? sum.map(r => <div className="funnel-row" key={r.skill}><span><b>{r.skill}</b><small className="block">{r.attempts} attempts</small></span><div className="meter"><i style={{ width: r.averagePercent + '%' }} /></div><b>{r.averagePercent}%</b></div>) : <EmptyState title="No data yet" text="Analytics appear after candidates complete assessments." />}</section></div>

    {conf && <Modal onClose={() => setConf(null)}><h3 className="modal-title">Configure {conf.skill}</h3><p className="muted-small">Choose where this skill's questions come from and which levels candidates can take.</p>
      <h4 className="modal-h">Question source</h4>
      {[['DEFAULT', 'Use the platform default', cfg?.defaultMode === 'AUTO' ? 'Currently: Auto (AI)' : 'Currently: Manual (own questions)'], ['AUTO', 'Auto: the AI writes the questions', 'Fresh questions for every attempt'], ['MANUAL', 'Manual: my own questions', 'Uses the question bank']].map(([v, t, s]) =>
        <label className={`radio-row ${conf.mode === v ? 'on' : ''}`} key={v}><input type="radio" checked={conf.mode === v} onChange={() => setConf({ ...conf, mode: v })} /><span><b>{t}</b><small>{s}</small></span></label>)}
      <h4 className="modal-h">Levels offered</h4>
      <div className="chips">{LEVELS.map(l => <label className={`level-pick ${conf.levels.includes(l) ? 'on' : ''}`} key={l}><input type="checkbox" checked={conf.levels.includes(l)} onChange={e => setConf({ ...conf, levels: e.target.checked ? [...conf.levels, l] : conf.levels.filter((x: string) => x !== l) })} />{l}</label>)}</div>
      {confErr && <div className="form-error">{confErr}</div>}{confMsg && <div className="form-success">{confMsg}</div>}
      <div className="modal-actions"><button className="btn btn-outline btn-sm" onClick={() => setConf(null)}>Close</button><button className="btn btn-primary btn-sm" disabled={!conf.levels.length} onClick={saveConf}>Save settings</button></div>
      <h4 className="modal-h">Generate questions with AI now</h4>
      {cfg?.aiEnabled ? <><p className="muted-small">Adds reviewed-by-you questions to this skill's bank. You can edit or delete any of them later.</p>
        <div className="form-grid"><Field label="Level"><select className="control" value={genLevel} onChange={e => setGenLevel(e.target.value)}>{LEVELS.map(l => <option key={l}>{l}</option>)}</select></Field><Field label="How many (5 to 50)"><input className="control" type="number" min={5} max={50} value={genCount} onChange={e => setGenCount(Number(e.target.value))} /></Field></div>
        <button className="btn btn-outline btn-sm" disabled={busy} onClick={generate}>{busy ? 'Generating… this can take a minute' : 'Generate with AI'}</button></>
        : <p className="muted-small">AI is not set up on the server, so this is not available yet.</p>}</Modal>}

    {sel && <Modal onClose={() => setSel('')} wide><h3 className="modal-title">{sel} questions ({shown.length})</h3><p className="muted-small">Correct answers and explanations are shown to Admin only.</p>
      <div className="toolbar"><select className="control select" value={qLevel} onChange={e => setQLevel(e.target.value)} aria-label="Level"><option value="">All levels</option>{LEVELS.map(l => <option key={l}>{l}</option>)}</select></div>
      {shown.map((q, i) => <div className="q-admin" key={q.id || i}><div><b>{q.text}</b><small className="block ok">Correct: {q.correct}</small><small className="block">Wrong: {q.wrong.join(' · ')}</small>{q.explanation && <small className="block">Why: {q.explanation}</small>}</div>
        <div className="row-actions wrap"><LevelBadge level={q.level} /><Badge>{q.source}</Badge>
          <button className="btn btn-outline btn-sm" onClick={() => { setEditErr(''); setEdit({ id: q.id, text: q.text, correct: q.correct, w1: q.wrong[0], w2: q.wrong[1], w3: q.wrong[2], level: q.level, explanation: q.explanation || '' }) }}>Edit</button>
          <button className="btn btn-outline btn-sm danger" onClick={() => confirm('Delete this question? Candidates will no longer see it.') && call('/api/admin/assessments/questions/' + q.id, { method: 'DELETE' }, token!).then(() => { load(); loadQ(sel) }).catch(e => alert(e.message))}>Delete</button></div></div>)}</Modal>}

    {edit && <Modal onClose={() => setEdit(null)}><h3 className="modal-title">Edit question</h3><p className="muted-small">Changes apply to future attempts. Past results stay as they are.</p>
      <Field label="Question"><textarea className="control" rows={3} value={edit.text} onChange={e => setEdit({ ...edit, text: e.target.value })} /></Field>
      <Field label="Level"><select className="control" value={edit.level} onChange={e => setEdit({ ...edit, level: e.target.value })}>{LEVELS.map(l => <option key={l}>{l}</option>)}</select></Field>
      <Field label="Correct answer"><input className="control" value={edit.correct} onChange={e => setEdit({ ...edit, correct: e.target.value })} /></Field>
      <Field label="Wrong answer 1"><input className="control" value={edit.w1} onChange={e => setEdit({ ...edit, w1: e.target.value })} /></Field>
      <Field label="Wrong answer 2"><input className="control" value={edit.w2} onChange={e => setEdit({ ...edit, w2: e.target.value })} /></Field>
      <Field label="Wrong answer 3"><input className="control" value={edit.w3} onChange={e => setEdit({ ...edit, w3: e.target.value })} /></Field>
      <Field label="Explanation (shown to the candidate after the test)"><input className="control" value={edit.explanation} onChange={e => setEdit({ ...edit, explanation: e.target.value })} /></Field>
      {editErr && <div className="form-error">{editErr}</div>}
      <div className="modal-actions"><button className="btn btn-outline btn-sm" onClick={() => setEdit(null)}>Cancel</button>
        <button className="btn btn-primary btn-sm" onClick={async () => { setEditErr(''); try { await call('/api/admin/assessments/questions/' + edit.id, { method: 'PUT', body: JSON.stringify({ text: edit.text, correct: edit.correct, wrong: [edit.w1, edit.w2, edit.w3], level: edit.level, explanation: edit.explanation }) }, token!); setEdit(null); loadQ(sel); load() } catch (x) { setEditErr(msgOf(x, 'Could not save.')) } }}>Save changes</button></div></Modal>}

    {addOpen && <Modal onClose={() => setAddOpen(false)} wide><h3 className="modal-title">Add a skill or questions</h3><p className="muted-small">Type a new skill name to create it, or an existing one to add more questions. One question per line.</p>
      <form onSubmit={add}><div className="form-grid"><Field label="Skill name"><input className="control" list="skill-names" value={skill} onChange={e => setSkill(e.target.value)} placeholder="e.g. Node.js" required /></Field>
        <Field label="Level of these questions"><select className="control" value={level} onChange={e => setLevel(e.target.value)}>{LEVELS.map(l => <option key={l}>{l}</option>)}</select></Field></div><datalist id="skill-names">{skills.map(k => <option key={k.skill} value={k.skill} />)}</datalist>
        <Field label="Questions" hint="Format: question|correct answer|wrong 1|wrong 2|wrong 3|explanation (the explanation is optional)"><textarea className="control" rows={7} value={lines} onChange={e => setLines(e.target.value)} placeholder="Which keyword declares a constant?|const|var|let|static|const cannot be reassigned" /></Field>
        {err && <div className="form-error">{err}</div>}{msg && <div className="form-success">{msg}</div>}{skipped.map((x, i) => <div className="form-error" key={i}>{x}</div>)}
        <div className="modal-actions"><button type="button" className="btn btn-outline btn-sm" onClick={() => setAddOpen(false)}>Close</button>
          <button type="button" className="btn btn-outline btn-sm" disabled={!skill.trim()} onClick={createAi} title="Creates the skill and lets the AI write its questions">Create skill, AI writes questions</button>
          <button className="btn btn-primary btn-sm" disabled={!lines.trim()}>Add questions</button></div></form></Modal>}</>
}

export function PlatformSettingsModule() {
  const { token } = useAuth(); const [s, setS] = useState<any>(null); const [msg, setMsg] = useState(''); const [err, setErr] = useState('')
  useEffect(() => { call<any>('/api/admin/settings', {}, token!).then(setS).catch(e => setErr(msgOf(e, 'Could not load settings.'))) }, [token])
  async function save(e: FormEvent) { e.preventDefault(); setMsg(''); setErr(''); try { setS(await call<any>('/api/admin/settings', { method: 'PUT', body: JSON.stringify(s) }, token!)); setMsg('Settings saved.') } catch (x) { setErr(msgOf(x, 'Could not save.')) } }
  if (!s) return <section className="panel">{err ? <div className="form-error">{err}</div> : <p className="muted-small">Loading settings…</p>}</section>
  const t = (label: string, k: string, type = 'text', hint?: string) => <Field label={label} hint={hint}><input className="control" type={type} value={s[k] ?? ''} onChange={e => setS({ ...s, [k]: type === 'number' ? Number(e.target.value) : e.target.value })} /></Field>
  return <section className="panel"><PanelHead title="Platform settings" text="Changes apply to the whole platform." />
    <form className="form-grid" onSubmit={save}>{t('Site name', 'siteName')}{t('Support email', 'supportEmail')}{t('Maximum job duration (days)', 'jobMaxDays', 'number', '1 to 10. Never more than 10.')}{t('Assessment duration (minutes)', 'assessmentMinutes', 'number', '5 to 120')}{t('Questions per assessment', 'questionCount', 'number', '20 to 50')}
      <div className="span2">{t('Announcement', 'announcement')}</div>
      <label className="toggle span2"><input type="checkbox" checked={s.registrationOpen} onChange={e => setS({ ...s, registrationOpen: e.target.checked })} /> Allow new registrations</label>
      {err && <div className="form-error span2">{err}</div>}{msg && <div className="form-success span2">{msg}</div>}<div className="span2"><button className="btn btn-primary btn-sm">Save settings</button></div></form></section>
}

export function AuditLogModule() {
  const { token } = useAuth(); const [rows, setRows] = useState<any[]>([])
  useEffect(() => { call<any[]>('/api/admin/audit', {}, token!).then(setRows).catch(() => {}) }, [token])
  const pg = usePaged(rows, 8)
  return <section className="panel"><PanelHead title="Audit log" text="Latest admin and recruiter actions." />
    {pg.items.length ? <div className="table-wrap"><table className="dtable"><thead><tr><th>When</th><th>Who</th><th>Action</th><th>Target</th></tr></thead><tbody>{pg.items.map(r => <tr key={r.id}><td>{new Date(r.at).toLocaleString()}</td><td>{r.actor}</td><td><Badge tone="indigo">{String(r.action).replace(/_/g, ' ')}</Badge></td><td>{r.target}</td></tr>)}</tbody></table></div> : <EmptyState title="No activity yet" text="Actions will be listed here." />}<Pager {...pg} /></section>
}
