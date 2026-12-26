import type { ReactNode } from 'react'
import { Clock, GraduationCap, MapPin, Wallet } from 'lucide-react'
import { Avatar, Badge, Modal } from './ui'

export const daysLeft = (iso?: string) => iso ? Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / 864e5)) : 0
export const isExpired = (j: any) => j.status === 'EXPIRED' || (j.expiresAt && new Date(j.expiresAt).getTime() <= Date.now())
export function ExpiryBadge({ j }: { j: any }) {
  const d = daysLeft(j.expiresAt)
  return isExpired(j) ? <Badge tone="red">Expired</Badge> : <Badge tone={d <= 2 ? 'amber' : 'green'}><Clock size={11} /> {d}d left</Badge>
}
export function SkillChips({ req }: { req?: Record<string, number> }) {
  const e = Object.entries(req || {})
  return e.length ? <div className="chips">{e.map(([k, v]) => <span className="chip skill" key={k}>{k} <b>{v}%</b></span>)}</div> : <div className="chips"><span className="chip">No skill minimums</span></div>
}

export function JobDetailModal({ j, onClose, children }: { j: any; onClose: () => void; children?: ReactNode }) {
  return <Modal onClose={onClose}>
    <div className="modal-head"><Avatar name={j.companyName || j.title} square size={48} /><div><h3>{j.title}</h3><p><MapPin size={13} /> {j.companyName || 'Company'}{j.location ? ` · ${j.location}` : ''}</p></div><ExpiryBadge j={j} /></div>
    <div className="chips" style={{ marginTop: 14 }}>{[j.workMode, j.employmentType, j.openings ? `${j.openings} opening${j.openings > 1 ? 's' : ''}` : ''].filter(Boolean).map((c: string) => <span className="chip" key={c}>{c}</span>)}
      {j.salaryRange && <span className="chip"><Wallet size={11} /> {j.salaryRange}</span>}</div>
    <h4 className="modal-h">About the role</h4><p className="modal-text">{j.description || 'No description provided.'}</p>
    <h4 className="modal-h">What you need</h4><SkillChips req={j.requiredSkills} />
    <div className="chips" style={{ marginTop: 8 }}><span className="chip"><GraduationCap size={11} /> Education: {j.education || 'Any'}</span><span className="chip">Experience: {j.minExperience ?? 0} to {j.maxExperience ?? 'any'} years</span></div>
    <p className="muted-small" style={{ marginTop: 14 }}>Published {j.publishedAt ? new Date(j.publishedAt).toLocaleDateString() : ''} · closes {j.expiresAt ? new Date(j.expiresAt).toLocaleString() : ''}</p>
    {children}
  </Modal>
}
