import { useEffect, useState } from 'react'
import { call } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { Badge, Modal } from './ui'
import { LevelBadge, Ring } from './SkillResults'

export const fmtTime = (s?: number | null) => s == null ? '—' : s >= 60 ? `${Math.floor(s / 60)} min ${s % 60} s` : `${s} s`

export function AssessmentReport({ id, onClose }: { id: string; onClose: () => void }) {
  const { token } = useAuth(); const [d, setD] = useState<any>(null); const [err, setErr] = useState('')
  useEffect(() => { call<any>(`/api/v1/candidate/assessments/${id}/report`, {}, token!).then(setD).catch(e => setErr(e instanceof Error ? e.message : 'Could not load the report.')) }, [id, token])
  return <Modal onClose={onClose} wide>
    {err && <div className="form-error">{err}</div>}
    {d && <><div className="report-head"><Ring percent={d.percent} /><div><h3>{d.skill} assessment report</h3><div className="row-actions wrap"><LevelBadge level={d.level} /><Badge tone={d.status === 'TIMED_OUT' ? 'red' : 'green'}>{d.status === 'TIMED_OUT' ? 'Timed out' : 'Completed'}</Badge><Badge tone="gray">{d.source === 'AI' ? 'AI-generated questions' : 'Question bank'}</Badge></div>
      <small className="muted-small">{new Date(d.date).toLocaleString()}</small></div></div>
      <div className="kv-grid four"><div className="kv"><span>Correct</span><b>{d.correct}</b></div><div className="kv"><span>Incorrect</span><b>{d.incorrect}</b></div><div className="kv"><span>Questions</span><b>{d.total}</b></div><div className="kv"><span>Time taken</span><b>{fmtTime(d.timeTakenSeconds)}</b></div></div>
      <p className="muted-small" style={{ marginTop: 12 }}>This result counts as <b>{d.effective}%</b> toward job requirements. {d.verification}</p>
      <h4 className="modal-h">Question review</h4>
      {d.review.map((r: any, i: number) => <div className={`rev ${r.isCorrect ? 'ok' : 'bad'}`} key={i}>
        <div className="rev-top"><Badge tone={r.isCorrect ? 'green' : r.yourAnswer ? 'red' : 'amber'}>{r.isCorrect ? 'Correct' : r.yourAnswer ? 'Incorrect' : 'Not answered'}</Badge><b>Q{i + 1}. {r.text}</b></div>
        <p>Your answer: <b>{r.yourAnswer || '—'}</b></p>{!r.isCorrect && <p>Correct answer: <b className="okc">{r.correctAnswer}</b></p>}
        {r.explanation && <p className="expl">{r.explanation}</p>}</div>)}
      <div className="modal-actions"><button className="btn btn-primary btn-sm" onClick={onClose}>Close</button></div></>}
  </Modal>
}
