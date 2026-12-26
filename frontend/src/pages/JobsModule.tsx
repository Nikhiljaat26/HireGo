import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { BriefcaseBusiness, FileText, MapPin, Pencil, Plus, Wallet } from 'lucide-react'
import { api, call, downloadFile } from '../services/api'
import { useAuth } from '../context/AuthContext'
import type { Job } from '../types'
import { Avatar, Badge, EmptyState, Field, Modal, PanelHead, Pager, SearchBox, usePaged, useUrlQuery } from '../components/ui'
import { ExpiryBadge, JobDetailModal, SkillChips, isExpired } from '../components/JobDetail'
import { CandidateView } from './Modules3'
import { AssessmentChips } from '../components/SkillResults'

const EMPTY = { title: '', location: '', skills: 'Java:70', days: '10', description: '', education: '', minExp: '0', maxExp: '10', workMode: 'On-site', employmentType: 'Full-time', openings: '1', salary: '' }

function parseSkills(t: string): Record<string, number> | null {
  const out: Record<string, number> = {}
  for (const part of t.split(',').map(x => x.trim()).filter(Boolean)) {
    const [k, v] = part.split(':').map(x => x.trim()); const n = Number(v)
    if (!k || v === undefined || v === '' || Number.isNaN(n) || n < 0 || n > 100) return null
    out[k] = n
  }
  return out
}

export function JobsModule({ role, jobs, reload }: { role: string; jobs: Job[]; reload: () => void }) {
  const { token } = useAuth()
  const [mine, setMine] = useState<any[]>([]); const [applied, setApplied] = useState<string[]>([])
  const [form, setForm] = useState(false); const [editId, setEditId] = useState(''); const [f, setF] = useState(EMPTY)
  const [detail, setDetail] = useState<any>(null); const [elig, setElig] = useState<any>(null)
  const [msg, setMsg] = useState(''); const [formErr, setFormErr] = useState(''); const [applyErr, setApplyErr] = useState('')
  const [q, setQ] = useUrlQuery(); const [mode, setMode] = useState('')
  const load = () => { if (!token) return; if (role === 'RECRUITER') api.myJobs(token).then(setMine).catch(() => {}); else api.myApplications(token).then(a => setApplied(a.map(x => x.jobId))).catch(() => {}) }
  useEffect(() => { load() }, [role, token])
  useEffect(() => { setElig(null); setApplyErr(''); if (detail && role === 'CANDIDATE' && token) call<any>(`/api/v1/candidate/jobs/${detail.id}/eligibility`, {}, token).then(setElig).catch(() => {}) }, [detail?.id])

  const all: any[] = role === 'RECRUITER' ? mine : jobs
  const filtered = all.filter(j => (!q || `${j.title} ${j.companyName || ''} ${j.location || ''} ${Object.keys(j.requiredSkills || {}).join(' ')}`.toLowerCase().includes(q.toLowerCase())) && (!mode || j.workMode === mode))
  const pg = usePaged(filtered, 6)

  function startEdit(j: any) {
    setEditId(j.id); setFormErr(''); setDetail(null)
    setF({ title: j.title || '', location: j.location || '', skills: Object.entries(j.requiredSkills || {}).map(([k, v]) => `${k}:${v}`).join(', '), days: '10', description: j.description || '', education: j.education || '', minExp: String(j.minExperience ?? 0), maxExp: String(j.maxExperience ?? 10), workMode: j.workMode || 'On-site', employmentType: j.employmentType || 'Full-time', openings: String(j.openings ?? 1), salary: j.salaryRange || '' })
    setForm(true)
  }
  function startCreate() { setEditId(''); setFormErr(''); setF(EMPTY); setForm(true) }
  async function save(e: FormEvent) {
    e.preventDefault(); setFormErr('')
    const skills = parseSkills(f.skills)
    if (!skills) { setFormErr('Write skills like Java:80, Spring Boot:75 (scores from 0 to 100).'); return }
    const body = { title: f.title, location: f.location, description: f.description, education: f.education || null, workMode: f.workMode, employmentType: f.employmentType, openings: Number(f.openings) || 1, salaryRange: f.salary || null, minExperience: Number(f.minExp), maxExperience: Number(f.maxExp), requiredSkills: skills }
    try {
      if (editId) await call('/api/v1/recruiter/jobs/' + editId, { method: 'PUT', body: JSON.stringify(body) }, token!)
      else await api.createJob(token!, { ...body, expiryDays: Number(f.days) })
      setMsg(editId ? 'Job updated.' : 'Job published.'); setForm(false); setEditId(''); load(); reload()
    } catch (x) { setFormErr(x instanceof Error ? x.message : 'Could not save the job.') }
  }
  async function apply(id: string) {
    setApplyErr('')
    try { await api.apply(token!, id); setMsg('Application sent. Track it under My applications.'); setDetail(null); load() }
    catch (x) { setApplyErr(x instanceof Error ? x.message : 'Could not apply.') }
  }

  return <>
    <section className="panel">
      <PanelHead title={role === 'RECRUITER' ? 'Your job posts' : 'Open opportunities'} text="Every job closes automatically within 10 days.">
        {role === 'RECRUITER' && <button className="btn btn-primary btn-sm" onClick={startCreate}><Plus size={15} /> Create a job</button>}</PanelHead>
      {msg && <div className="form-success" onClick={() => setMsg('')}>{msg}</div>}
      <div className="toolbar"><SearchBox value={q} onChange={setQ} placeholder="Search by title, company, location or skill" />
        <select className="control select" value={mode} onChange={e => setMode(e.target.value)} aria-label="Work mode"><option value="">All work modes</option><option>On-site</option><option>Hybrid</option><option>Remote</option></select></div>
      {pg.items.length ? <div className="job-grid">{pg.items.map(j => <article className="job-card" key={j.id}>
        <div className="job-card-top"><Avatar name={j.companyName || j.title} square /><div><h4 onClick={() => setDetail(j)}>{j.title}</h4><small>{j.companyName || 'Company'}</small></div><ExpiryBadge j={j} /></div>
        <div className="chips">{j.location && <span className="chip"><MapPin size={11} /> {j.location}</span>}{j.workMode && <span className="chip">{j.workMode}</span>}{j.employmentType && <span className="chip">{j.employmentType}</span>}{j.salaryRange && <span className="chip"><Wallet size={11} /> {j.salaryRange}</span>}</div>
        <SkillChips req={j.requiredSkills} />
        <div className="job-card-foot"><small>Posted {j.publishedAt ? new Date(j.publishedAt).toLocaleDateString() : ''}</small><div className="row-actions">
          {role === 'RECRUITER' && <button className="btn btn-outline btn-sm" onClick={() => startEdit(j)}><Pencil size={13} /> Edit</button>}
          {role === 'CANDIDATE' && (applied.includes(j.id) ? <Badge tone="green">Applied</Badge> : <button className="btn btn-primary btn-sm" disabled={isExpired(j)} onClick={() => setDetail(j)}>{isExpired(j) ? 'Closed' : 'View and apply'}</button>)}
          {role !== 'CANDIDATE' && <button className="btn btn-outline btn-sm" onClick={() => setDetail(j)}>Details</button>}</div></div>
      </article>)}</div> : <EmptyState icon={<BriefcaseBusiness size={22} />} title={all.length ? 'No jobs match your search' : 'No jobs yet'} text={role === 'RECRUITER' ? 'Create your first job post to start receiving applications.' : 'New jobs will appear here when recruiters publish them.'} />}
      <Pager {...pg} />
    </section>

    {detail && <JobDetailModal j={detail} onClose={() => setDetail(null)}>
      {role === 'CANDIDATE' && <>
        {elig && (elig.eligible ? <div className="form-success">You meet every requirement for this job.</div> : <div className="form-error"><b>Not eligible.</b> You can apply once you meet all of these:{elig.reasons.map((x: string) => <div key={x}>• {x}</div>)}</div>)}
        {applyErr && <div className="form-error">{applyErr}</div>}
        <div className="modal-actions"><button className="btn btn-outline btn-sm" onClick={() => setDetail(null)}>Close</button>
          <button className="btn btn-primary btn-sm" disabled={applied.includes(detail.id) || isExpired(detail) || (elig && !elig.eligible)} onClick={() => apply(detail.id)}>{applied.includes(detail.id) ? 'Already applied' : isExpired(detail) ? 'Job closed' : elig && !elig.eligible ? 'Not eligible' : 'Apply now'}</button></div></>}
      {role === 'RECRUITER' && <div className="modal-actions"><button className="btn btn-primary btn-sm" onClick={() => startEdit(detail)}><Pencil size={13} /> Edit job</button></div>}
    </JobDetailModal>}

    {form && <Modal onClose={() => setForm(false)} wide>
      <h3 className="modal-title">{editId ? 'Edit job' : 'Create a job'}</h3>
      <p className="muted-small">{editId ? 'The closing date cannot be changed after publishing.' : 'The job closes automatically after the days you choose (at most 10).'}</p>
      <form className="form-grid" onSubmit={save}>
        <div className="span2"><Field label="Job title"><input className="control" required value={f.title} onChange={e => setF({ ...f, title: e.target.value })} /></Field></div>
        <Field label="Location"><input className="control" value={f.location} onChange={e => setF({ ...f, location: e.target.value })} /></Field>
        <Field label="Work mode"><select className="control" value={f.workMode} onChange={e => setF({ ...f, workMode: e.target.value })}><option>On-site</option><option>Hybrid</option><option>Remote</option></select></Field>
        <Field label="Employment type"><select className="control" value={f.employmentType} onChange={e => setF({ ...f, employmentType: e.target.value })}><option>Full-time</option><option>Part-time</option><option>Internship</option><option>Contract</option></select></Field>
        <Field label="Openings"><input className="control" type="number" min={1} value={f.openings} onChange={e => setF({ ...f, openings: e.target.value })} /></Field>
        <Field label="Salary range"><input className="control" placeholder="e.g. 6 to 9 LPA" value={f.salary} onChange={e => setF({ ...f, salary: e.target.value })} /></Field>
        <Field label="Required education" hint="Leave blank for any. A candidate's degree must contain this text."><input className="control" placeholder="e.g. B.Tech" value={f.education} onChange={e => setF({ ...f, education: e.target.value })} /></Field>
        <Field label="Minimum experience (years)"><input className="control" type="number" min={0} value={f.minExp} onChange={e => setF({ ...f, minExp: e.target.value })} /></Field>
        <Field label="Maximum experience (years)"><input className="control" type="number" min={0} value={f.maxExp} onChange={e => setF({ ...f, maxExp: e.target.value })} /></Field>
        <div className="span2"><Field label="Required skills with minimum score" hint="Candidates must meet every minimum to apply. Example: Java:80, Spring Boot:75"><input className="control" value={f.skills} onChange={e => setF({ ...f, skills: e.target.value })} /></Field></div>
        {!editId && <Field label="Days until the job closes (1 to 10)"><input className="control" type="number" min={1} max={10} value={f.days} onChange={e => setF({ ...f, days: e.target.value })} /></Field>}
        <div className="span2"><Field label="Description"><textarea className="control" rows={5} value={f.description} onChange={e => setF({ ...f, description: e.target.value })} /></Field></div>
        {formErr && <div className="form-error span2">{formErr}</div>}
        <div className="modal-actions span2"><button type="button" className="btn btn-outline btn-sm" onClick={() => setForm(false)}>Cancel</button><button className="btn btn-primary btn-sm">{editId ? 'Save changes' : 'Publish job'}</button></div>
      </form></Modal>}
  </>
}

export function ApplicationsModule({ jobs }: { jobs: Job[] }) {
  const { token } = useAuth(); const [apps, setApps] = useState<any[]>([]); const [extra, setExtra] = useState<Record<string, any>>({}); const [detail, setDetail] = useState<any>(null)
  const load = () => { if (token) api.myApplications(token).then(setApps).catch(() => {}) }
  useEffect(() => { load() }, [token])
  useEffect(() => { apps.forEach(a => { if (!jobs.find(j => j.id === a.jobId) && !extra[a.jobId]) call<any>('/api/v1/public/jobs/' + a.jobId).then(j => setExtra(e => ({ ...e, [a.jobId]: j }))).catch(() => {}) }) }, [apps, jobs])
  const jobOf = (id: string): any => jobs.find(j => j.id === id) || extra[id]
  const pg = usePaged(apps, 8)
  return <section className="panel"><PanelHead title="My applications" text="The status of every job you applied to." />
    {pg.items.length ? <div className="table-wrap"><table className="dtable"><thead><tr><th>Job</th><th>Applied</th><th>Status</th><th>Interview</th><th /></tr></thead><tbody>
      {pg.items.map(a => { const j = jobOf(a.jobId); return <tr key={a.id}>
        <td><div className="cell-user"><Avatar name={j?.companyName || j?.title} square /><div><b className="link" onClick={() => j && setDetail(j)}>{j?.title || 'Job'}</b><small>{j?.companyName}</small></div></div></td>
        <td>{new Date(a.appliedAt).toLocaleDateString()}</td><td><Badge>{a.status}</Badge></td>
        <td>{a.interviewAt ? new Date(a.interviewAt).toLocaleString() : '—'}{a.interviewNote ? <small className="block">{a.interviewNote}</small> : null}</td>
        <td className="right">{!['Withdrawn', 'Rejected', 'Selected'].includes(a.status) && <button className="btn btn-outline btn-sm" onClick={() => confirm('Withdraw this application?') && api.withdraw(token!, a.id).then(load)}>Withdraw</button>}</td></tr> })}</tbody></table></div>
      : <EmptyState icon={<FileText size={22} />} title="No applications yet" text="Find a job you like and apply. Your applications and their status will show up here." />}
    <Pager {...pg} />{detail && <JobDetailModal j={detail} onClose={() => setDetail(null)} />}</section>
}

export function ApplicantsModule() {
  const { token } = useAuth(); const [mine, setMine] = useState<any[]>([]); const [sel, setSel] = useState(''); const [rows, setRows] = useState<any[]>([])
  const [view, setView] = useState(''); const [iv, setIv] = useState<any>(null); const [at, setAt] = useState(''); const [note, setNote] = useState(''); const [err, setErr] = useState('')
  useEffect(() => { if (token) api.myJobs(token).then(j => { setMine(j); if (j[0]) setSel(j[0].id) }).catch(() => {}) }, [token])
  const load = () => { if (token && sel) api.applicants(token, sel).then(setRows).catch(() => setRows([])) }
  useEffect(() => { load() }, [sel])
  const pg = usePaged(rows, 8)
  async function schedule() {
    setErr('')
    try { await call('/api/v1/recruiter/applications/' + iv.applicationId + '/interview', { method: 'POST', body: JSON.stringify({ at: new Date(at).toISOString(), note }) }, token!); setIv(null); setAt(''); setNote(''); load() }
    catch (x) { setErr(x instanceof Error ? x.message : 'Could not schedule.') }
  }
  return <section className="panel"><PanelHead title="Ranked applicants" text="Only people who applied to your job. Skills 60, education 15, experience 15, profile 10.">
    <select className="control select" value={sel} onChange={e => setSel(e.target.value)} aria-label="Job">{mine.map(j => <option key={j.id} value={j.id}>{j.title}</option>)}</select></PanelHead>
    {pg.items.length ? <div className="table-wrap"><table className="dtable"><thead><tr><th>#</th><th>Candidate</th><th>Assessments</th><th>Match score</th><th>Status</th><th>Actions</th></tr></thead><tbody>
      {pg.items.map((r, i) => <tr key={r.applicationId}><td className="rank">{(pg.page - 1) * pg.size + i + 1}</td>
        <td><div className="cell-user"><Avatar name={r.candidateName} /><div><b className="link" onClick={() => setView(r.applicationId)}>{r.candidateName}</b>
          <div className="chips tight">{(r.reasons || []).map((x: string) => <span className="chip" key={x}>{x}</span>)}</div></div></div></td>
        <td><AssessmentChips items={r.assessments || []} /></td>
        <td><div className="meter-row"><div className="meter"><i style={{ width: r.totalOf100 + '%' }} /></div><b>{r.totalOf100}</b></div></td>
        <td><Badge>{r.status}</Badge></td>
        <td><div className="row-actions wrap"><button className="btn btn-outline btn-sm" onClick={() => setView(r.applicationId)}>Profile</button>
          <button className="btn btn-outline btn-sm" onClick={() => downloadFile(`/api/v1/recruiter/applicants/${r.applicationId}/resume`, token!, 'resume').catch(e => alert(e.message))}>Resume</button>
          <button className="btn btn-outline btn-sm" onClick={() => api.setStatus(token!, r.applicationId, 'Shortlisted').then(load)}>Shortlist</button>
          <button className="btn btn-outline btn-sm" onClick={() => { setErr(''); setIv(r) }}>Interview</button>
          <button className="btn btn-outline btn-sm danger" onClick={() => api.setStatus(token!, r.applicationId, 'Rejected').then(load)}>Reject</button></div></td></tr>)}</tbody></table></div>
      : <EmptyState title="No applicants yet" text="Applicants appear here, ranked by verified skills, education and experience." />}
    <Pager {...pg} />
    {view && <CandidateView appId={view} onClose={() => setView('')} />}
    {iv && <Modal onClose={() => setIv(null)}><h3 className="modal-title">Schedule interview</h3><p className="muted-small">{iv.candidateName} will be notified.</p>
      <Field label="Date and time"><input className="control" type="datetime-local" value={at} onChange={e => setAt(e.target.value)} /></Field>
      <Field label="Note for the candidate (optional)"><input className="control" value={note} onChange={e => setNote(e.target.value)} placeholder="Meeting link or location" /></Field>
      {err && <div className="form-error">{err}</div>}<div className="modal-actions"><button className="btn btn-outline btn-sm" onClick={() => setIv(null)}>Cancel</button><button className="btn btn-primary btn-sm" disabled={!at} onClick={schedule}>Schedule</button></div></Modal>}
  </section>
}
