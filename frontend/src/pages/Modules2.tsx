import { useEffect, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Clock, ClipboardCheck, ShieldCheck } from 'lucide-react'
import { call } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { Avatar, Badge, EmptyState, Field, PanelHead, Pager, usePaged } from '../components/ui'
import { LevelBadge, Ring, SkillCards, scoreTone } from '../components/SkillResults'
import { AssessmentReport, fmtTime } from '../components/AssessmentReport'

const msgOf = (e: unknown, d: string) => e instanceof Error ? e.message : d
const In = ({ label, k, p, set, hint, type = 'text' }: { label: string; k: string; p: any; set: (v: any) => void; hint?: string; type?: string }) =>
  <Field label={label} hint={hint}><input className="control" type={type} value={p[k] || ''} onChange={e => set({ ...p, [k]: e.target.value })} /></Field>
const Section = ({ title, text, children }: { title: string; text: string; children: ReactNode }) => <div className="form-section"><div><h4>{title}</h4><p>{text}</p></div><div className="form-grid">{children}</div></div>

export function ProfileModule() {
  const { token } = useAuth(); const [p, setP] = useState<any>({}); const [skills, setSkills] = useState(''); const [msg, setMsg] = useState(''); const [err, setErr] = useState('')
  useEffect(() => { call<any>('/api/v1/candidate/profile', {}, token!).then(d => { setP(d); setSkills((d.skills || []).join(', ')) }).catch(e => setErr(msgOf(e, 'Could not load profile.'))) }, [token])
  async function save(e: FormEvent) {
    e.preventDefault(); setMsg(''); setErr('')
    try { const d = await call<any>('/api/v1/candidate/profile', { method: 'PUT', body: JSON.stringify({ ...p, skills: skills.split(',').map(s => s.trim()).filter(Boolean) }) }, token!); setP(d); setMsg('Profile saved.') }
    catch (x) { setErr(msgOf(x, 'Could not save profile.')) }
  }
  const c = p.completion ?? 0
  return <section className="panel"><PanelHead title="My profile" text="A complete profile helps recruiters find and shortlist you." />
    <div className="completion-card"><div><span>Profile completion</span><b>{c}%</b></div><div className="meter big"><i style={{ width: c + '%' }} /></div></div>
    <form onSubmit={save}>
      <Section title="Contact and location" text="How recruiters can reach you."><In label="Phone number" k="phone" p={p} set={setP} /><In label="City" k="city" p={p} set={setP} /><In label="State" k="state" p={p} set={setP} /></Section>
      <Section title="Education" text="Used to check job requirements."><In label="College or university" k="college" p={p} set={setP} /><In label="Degree" k="degree" p={p} set={setP} hint="For example B.Tech" /><In label="Branch or stream" k="branch" p={p} set={setP} /><In label="Graduation year" k="graduationYear" p={p} set={setP} /><In label="CGPA or percentage" k="cgpa" p={p} set={setP} /></Section>
      <Section title="Experience and links" text="Some jobs have an experience range."><In label="Years of experience" k="experienceYears" p={p} set={setP} /><In label="LinkedIn URL" k="linkedin" p={p} set={setP} /><In label="GitHub URL" k="github" p={p} set={setP} /><In label="Portfolio URL" k="portfolio" p={p} set={setP} /></Section>
      <Section title="Skills and about" text="A short summary in your own words.">
        <div className="span2"><Field label="Skills" hint="Separate with commas, for example Java, React, SQL"><input className="control" value={skills} onChange={e => setSkills(e.target.value)} /></Field></div>
        <div className="span2"><Field label="About you"><textarea className="control" rows={4} value={p.about || ''} onChange={e => setP({ ...p, about: e.target.value })} /></Field></div></Section>
      {err && <div className="form-error">{err}</div>}{msg && <div className="form-success">{msg}</div>}<div className="form-foot"><button className="btn btn-primary btn-sm">Save profile</button></div></form></section>
}

export function AccountModule() {
  const { user, token } = useAuth(); const rec = user?.role === 'RECRUITER'
  const [a, setA] = useState<any>({ name: user?.name || '', company: '', phone: '' }); const [pw, setPw] = useState({ currentPassword: '', newPassword: '' })
  const [m1, setM1] = useState(''); const [e1, setE1] = useState(''); const [m2, setM2] = useState(''); const [e2, setE2] = useState('')
  useEffect(() => { call<any>('/api/users/me', {}, token!).then(d => setA({ name: d.name || '', company: d.company || '', phone: d.phone || '' })).catch(() => {}) }, [token])
  async function save(e: FormEvent) { e.preventDefault(); setM1(''); setE1(''); try { await call('/api/v1/account', { method: 'PUT', body: JSON.stringify(a) }, token!); setM1('Saved. Your name updates the next time you sign in.') } catch (x) { setE1(msgOf(x, 'Could not save.')) } }
  async function change(e: FormEvent) { e.preventDefault(); setM2(''); setE2(''); try { await call('/api/v1/account/password', { method: 'POST', body: JSON.stringify(pw) }, token!); setM2('Password updated.'); setPw({ currentPassword: '', newPassword: '' }) } catch (x) { setE2(msgOf(x, 'Could not change password.')) } }
  return <div className="two-col">
    <section className="panel"><div className="account-head"><Avatar name={user?.name} size={56} /><div><h3>{rec ? 'Company and account' : 'Account details'}</h3><p>{user?.email}</p><Badge tone="indigo">{user?.role}</Badge></div></div>
      <form onSubmit={save}><Field label="Full name"><input className="control" value={a.name} onChange={e => setA({ ...a, name: e.target.value })} /></Field>
        {rec && <><Field label="Company name"><input className="control" value={a.company} onChange={e => setA({ ...a, company: e.target.value })} /></Field><Field label="Phone"><input className="control" value={a.phone} onChange={e => setA({ ...a, phone: e.target.value })} /></Field></>}
        {e1 && <div className="form-error">{e1}</div>}{m1 && <div className="form-success">{m1}</div>}<div className="form-foot"><button className="btn btn-primary btn-sm">Save changes</button></div></form></section>
    <section className="panel"><PanelHead title="Change password" text="Use at least 8 characters." />
      <form onSubmit={change}><Field label="Current password"><input className="control" type="password" value={pw.currentPassword} onChange={e => setPw({ ...pw, currentPassword: e.target.value })} /></Field>
        <Field label="New password"><input className="control" type="password" value={pw.newPassword} onChange={e => setPw({ ...pw, newPassword: e.target.value })} /></Field>
        {e2 && <div className="form-error">{e2}</div>}{m2 && <div className="form-success">{m2}</div>}<div className="form-foot"><button className="btn btn-primary btn-sm">Update password</button></div></form></section></div>
}

export function AssessmentModule() {
  const { token } = useAuth(); const [skills, setSkills] = useState<any[]>([]); const [scores, setScores] = useState<any[]>([]); const [hist, setHist] = useState<any[]>([]); const [att, setAtt] = useState<any>(null)
  const [pick, setPick] = useState<Record<string, string>>({}); const [starting, setStarting] = useState(''); const [report, setReport] = useState('')
  const [ans, setAns] = useState<Record<string, string>>({}); const [i, setI] = useState(0); const [left, setLeft] = useState(0); const [res, setRes] = useState<any>(null); const [err, setErr] = useState('')
  const sent = useRef(false)
  const load = () => {
    call<any[]>('/api/v1/candidate/assessments/skills', {}, token!).then(setSkills).catch(() => {}); call<any[]>('/api/v1/candidate/assessments/history', {}, token!).then(setHist).catch(() => {})
    call<any[]>('/api/v1/candidate/skills', {}, token!).then(setScores).catch(() => {})
  }
  useEffect(() => { load() }, [token])
  async function start(skill: string, level: string) {
    setErr(''); setRes(null); setStarting(skill)
    try { const a = await call<any>('/api/v1/candidate/assessments/start', { method: 'POST', body: JSON.stringify({ skill, level }) }, token!); sent.current = false; setAns({}); setI(0); setLeft(Math.max(0, Math.round((new Date(a.expiresAt).getTime() - Date.now()) / 1000))); setAtt(a) }
    catch (x) { setErr(msgOf(x, 'Could not start.')) } finally { setStarting('') }
  }
  async function submit() { if (sent.current || !att) return; sent.current = true; try { setRes(await call('/api/v1/candidate/assessments/' + att.attemptId + '/submit', { method: 'POST', body: JSON.stringify({ answers: ans }) }, token!)); setAtt(null); load() } catch (x) { sent.current = false; setErr(msgOf(x, 'Could not submit.')) } }
  const submitRef = useRef(submit); submitRef.current = submit
  useEffect(() => { if (!att) return; const t = setInterval(() => { const s = Math.round((new Date(att.expiresAt).getTime() - Date.now()) / 1000); setLeft(Math.max(0, s)); if (s <= 0) submitRef.current() }, 1000); return () => clearInterval(t) }, [att])
  const hp = usePaged(hist, 6)
  if (att) {
    const q = att.questions[i]; const mm = String(Math.floor(left / 60)).padStart(2, '0'), ss = String(left % 60).padStart(2, '0'); const n = att.questions.length; const answered = Object.keys(ans).length
    return <section className="panel quiz"><div className="quiz-top"><div><h3>{att.skill} assessment <LevelBadge level={att.level} /></h3><p>Question {i + 1} of {n} · {answered} answered</p></div><span className={`timer ${left < 120 ? 'low' : ''}`}><Clock size={16} /> {mm}:{ss}</span></div>
      <div className="meter"><i style={{ width: `${(answered / n) * 100}%` }} /></div>
      <h4 className="q-text">{q.text}</h4>{q.options.map((o: string, x: number) => <button key={o} className={`q-opt ${ans[q.id] === o ? 'on' : ''}`} onClick={() => setAns({ ...ans, [q.id]: o })}><span>{String.fromCharCode(65 + x)}</span>{o}</button>)}
      {err && <div className="form-error">{err}</div>}
      <div className="quiz-nav">{att.questions.map((x: any, k: number) => <button key={x.id} className={`${k === i ? 'cur' : ''} ${ans[x.id] ? 'done' : ''}`} onClick={() => setI(k)} aria-label={`Question ${k + 1}`}>{k + 1}</button>)}</div>
      <div className="modal-actions"><button className="btn btn-outline btn-sm" disabled={i === 0} onClick={() => setI(i - 1)}>Previous</button>
        {i < n - 1 ? <button className="btn btn-primary btn-sm" onClick={() => setI(i + 1)}>Next</button> : <button className="btn btn-primary btn-sm" onClick={() => { if (answered === n || confirm(`You answered ${answered} of ${n}. Submit anyway?`)) submit() }}>Submit assessment</button>}</div></section>
  }
  return <>
    {starting && <div className="modal-backdrop"><div className="modal small center"><div className="spinner" /><h3 className="modal-title">Preparing your assessment</h3><p className="muted-small">Fresh questions are being written for you. This can take up to a minute. Please keep this page open.</p></div></div>}
    {res && <section className="panel result-card"><Ring percent={res.percent} /><div><h3>{res.skill} · {res.level}</h3><p>{res.correct} correct · {res.incorrect} incorrect · {res.total} questions · {fmtTime(res.timeTakenSeconds)}</p>
      <small className="muted-small">Counts as {res.effective}% toward job requirements. {res.verification}</small></div>
      <div className="row-actions"><button className="btn btn-primary btn-sm" onClick={() => setReport(res.id)}>View full report</button><button className="btn btn-outline btn-sm" onClick={() => setRes(null)}>Dismiss</button></div></section>}
    {scores.length > 0 && <section className="panel"><PanelHead title="Your verified skills" text="Beginner results count 70%, Intermediate 85% and Advanced 100% toward job requirements." /><SkillCards scores={scores} /></section>}
    <section className="panel"><PanelHead title="Skill assessments" text="Pick a skill and a level. Questions are timed and your score is added to your profile." />{err && <div className="form-error">{err}</div>}
      {skills.length ? <div className="skill-cards">{skills.map(s => {
        const lv = pick[s.skill] || s.levels.find((l: any) => l.available)?.level; const info = s.levels.find((l: any) => l.level === lv); const best = scores.find(x => x.skill === s.skill && x.level === lv)
        return <div className="skill-card" key={s.skill}><span className="skill-ic"><ClipboardCheck size={18} /></span><h4>{s.skill}</h4>
          <Badge tone={s.source === 'AI' ? 'indigo' : 'gray'}>{s.source === 'AI' ? 'AI-generated questions' : 'Question bank'}</Badge>
          <div className="seg" role="group" aria-label="Level">{s.levels.map((l: any) => <button key={l.level} disabled={!l.available} title={l.available ? '' : 'Not available yet'} className={l.level === lv ? 'on' : ''} onClick={() => setPick({ ...pick, [s.skill]: l.level })}>{l.level}</button>)}</div>
          <small>{info?.questions} questions · {info?.durationMinutes} min</small>
          {best ? <Badge tone={scoreTone(best.percent)}>Best at this level: {best.percent}%</Badge> : <Badge tone="gray">Not taken at this level</Badge>}
          <button className="btn btn-primary btn-sm btn-full" disabled={!!starting || !info?.available} onClick={() => start(s.skill, lv)}>{best ? 'Retake' : 'Start'} {lv}</button></div> })}</div>
        : <EmptyState icon={<ClipboardCheck size={22} />} title="No assessments available" text="Skills appear here when the platform has questions or AI set up for them." />}</section>
    <section className="panel"><PanelHead title="Attempt history" text="Every completed attempt, with a full report." />
      {hp.items.length ? <div className="table-wrap"><table className="dtable"><thead><tr><th>Skill</th><th>Level</th><th>Score</th><th>Correct</th><th>Time</th><th>Date</th><th>Result</th><th /></tr></thead><tbody>{hp.items.map(h => <tr key={h.id}><td><b>{h.skill}</b></td><td><LevelBadge level={h.level} /></td>
        <td><div className="meter-row"><div className="meter"><i style={{ width: h.percent + '%' }} /></div><b>{h.percent}%</b></div></td><td>{h.correct}/{h.total}</td><td>{fmtTime(h.timeTakenSeconds)}</td><td>{new Date(h.date).toLocaleDateString()}</td>
        <td>{h.status === 'TIMED_OUT' ? <Badge tone="red">Timed out</Badge> : <Badge tone="green">Completed</Badge>}</td><td className="right"><button className="btn btn-outline btn-sm" onClick={() => setReport(h.id)}>Report</button></td></tr>)}</tbody></table></div>
        : <EmptyState title="No attempts yet" text="Start an assessment to verify a skill." />}<Pager {...hp} /></section>
    {report && <AssessmentReport id={report} onClose={() => setReport('')} />}</>
}
