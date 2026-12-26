import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ClipboardCheck } from 'lucide-react'
import { call } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { Avatar, Badge, EmptyState, PanelHead } from './ui'

export const scoreTone = (p: number) => p >= 80 ? 'green' : p >= 60 ? 'indigo' : p >= 40 ? 'amber' : 'red'
const LEVEL_TONE: Record<string, string> = { Beginner: 'gray', Intermediate: 'indigo', Advanced: 'green' }

export function LevelBadge({ level }: { level?: string }) { const l = level || 'Intermediate'; return <Badge tone={LEVEL_TONE[l] || 'indigo'}>{l}</Badge> }

export function Ring({ percent, small = false }: { percent: number; small?: boolean }) {
  return <div className={`ring ${small ? 'sm' : ''} ${scoreTone(percent)}`} style={{ ['--p' as any]: percent }}><b>{percent}%</b></div>
}

export function SkillCards({ scores }: { scores: any[] }) {
  const list = [...scores].sort((a, b) => b.effective - a.effective)
  return <div className="result-grid">{list.map(s => <div className="skill-result" key={s.skill + s.level}>
    <Ring percent={s.percent} small />
    <div><b>{s.skill}</b><div className="row-actions"><LevelBadge level={s.level} /><Badge tone="green">Verified</Badge></div>
      <small>Counts as {s.effective}% toward job requirements</small><small>{s.assessedAt ? new Date(s.assessedAt).toLocaleDateString() : ''}</small></div></div>)}</div>
}

/** Candidate dashboard: verified skills at a glance. */
export function SkillResultsPanel() {
  const { token } = useAuth(); const [scores, setScores] = useState<any[]>([])
  useEffect(() => { call<any[]>('/api/v1/candidate/skills', {}, token!).then(setScores).catch(() => {}) }, [token])
  return <section className="panel"><PanelHead title="Assessment results" text="Your verified skills. Scores at higher levels count more toward job requirements.">
    <Link className="btn btn-outline btn-sm" to="/candidate/assessments">Take an assessment</Link></PanelHead>
    {scores.length ? <SkillCards scores={scores} /> : <EmptyState icon={<ClipboardCheck size={22} />} title="No verified skills yet" text="Complete a skill assessment to earn a verified score recruiters can trust." />}</section>
}

/** Recruiter and admin: each job requirement next to the candidate's verified result. */
export function RequirementTable({ rows }: { rows: any[] }) {
  return <div className="table-wrap"><table className="dtable"><thead><tr><th>Skill</th><th>Required</th><th>Candidate result</th><th>Verdict</th></tr></thead><tbody>
    {rows.map(r => <tr key={r.skill}><td><b>{r.skill}</b></td><td>{r.required}%</td>
      <td>{r.percent == null ? <span className="muted-small">Not assessed</span> : <><div className="meter-row"><div className="meter"><i style={{ width: r.effective + '%' }} /></div><b>{r.percent}%</b><LevelBadge level={r.level} /></div><small className="block">Counts as {r.effective}%</small></>}</td>
      <td><Badge tone={r.met ? 'green' : 'red'}>{r.met ? 'Requirement met' : 'Below requirement'}</Badge></td></tr>)}</tbody></table></div>
}

export function AssessmentChips({ items }: { items: any[] }) {
  if (!items.length) return <span className="muted-small">No requirements</span>
  return <div className="chips tight">{items.map(a => <span key={a.skill} className={`chip ${a.met ? 'ok' : 'bad'}`} title={a.percent == null ? 'Not assessed' : `Counts as ${a.effective}% (needs ${a.required}%)`}>
    {a.skill}{a.level ? ` · ${a.level}` : ''} <b>{a.percent == null ? '—' : a.percent + '%'}</b></span>)}</div>
}

/** Recruiter dashboard: the strongest assessment results among people who applied. */
export function TopAssessed({ items }: { items: any[] }) {
  return <section className="panel"><PanelHead title="Top assessment results" text="The strongest verified scores among your applicants." />
    {items.length ? items.map((t, i) => <div className="job-row" key={i}><Avatar name={t.candidate} /><div className="job-info"><b>{t.candidate}</b><small>{t.skill}</small></div><LevelBadge level={t.level} />
      <div className="meter-row"><div className="meter"><i style={{ width: t.percent + '%' }} /></div><b>{t.percent}%</b></div></div>)
      : <EmptyState icon={<ClipboardCheck size={22} />} title="No assessment results yet" text="Verified scores of your applicants will appear here." />}</section>
}
