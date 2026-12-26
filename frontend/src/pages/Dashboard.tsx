import { ArrowUpRight, BriefcaseBusiness, CheckCircle2, ClipboardCheck, FileText, Plus, Sparkles, Users, ShieldCheck } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useEffect, useState } from 'react'
import { api } from '../services/api'
import type { Job } from '../types'
import { Avatar, Badge } from '../components/ui'
import { SkillResultsPanel, TopAssessed } from '../components/SkillResults'
import { JobsModule, ApplicationsModule, ApplicantsModule } from './JobsModule'
import { ProfileModule, AccountModule, AssessmentModule } from './Modules2'
import { NotificationsModule, ResumeCard, AdminUsers, AdminRecruiters, AdminJobs, AdminAssessments, AdminReports, PlatformSettingsModule, AuditLogModule } from './Modules3'
import { call } from '../services/api'

const SUB: Record<string,string> = {'jobs:CANDIDATE':'Browse open roles. You can apply once you meet every requirement.','jobs:RECRUITER':'Create, edit and track your job posts.','jobs:ADMIN':'Review every job on the platform, including expired ones.',applications:'Track the status of every job you applied to.','assessments:CANDIDATE':'Verify your skills with timed assessments.','assessments:ADMIN':'Manage skills, questions and results.',profile:'Keep your details up to date so recruiters can find you.',applicants:'Review and rank the people who applied to your jobs.',company:'Your company and account details.',settings:'Your account and platform preferences.',notifications:'Stay up to date with what is happening.',candidates:'Review and manage candidate accounts.',recruiters:'Verify companies and manage recruiter accounts.',reports:'Platform activity and hiring insights.'}
export default function Dashboard() {
  const { user, token } = useAuth(); const location=useLocation()
  const role=user?.role || 'CANDIDATE'
  const [jobs,setJobs]=useState<Job[]>([])
  const [st,setSt]=useState<any>({}); const [rs,setRs]=useState<any>({}); const [aud,setAud]=useState<any[]>([]); const [comp,setComp]=useState(0); const [counts,setCounts]=useState({apps:0,skills:0,interviews:0})
  useEffect(()=>{api.jobs().then(setJobs)},[])
  useEffect(()=>{ if(!token) return
    if(role==='ADMIN'){ call<any>('/api/admin/stats',{},token).then(setSt).catch(()=>{}); call<any[]>('/api/admin/audit',{},token).then(setAud).catch(()=>{}) }
    if(role==='RECRUITER') call<any>('/api/v1/recruiter/summary',{},token).then(setRs).catch(()=>{})
    if(role==='CANDIDATE'){ call<any>('/api/v1/candidate/profile',{},token).then(d=>setComp(d.completion||0)).catch(()=>{}); Promise.all([call<any[]>('/api/v1/candidate/applications',{},token),call<any[]>('/api/v1/candidate/skills',{},token)]).then(([a,k])=>setCounts({apps:a.length,skills:k.length,interviews:a.filter((x:any)=>x.interviewAt&&new Date(x.interviewAt)>new Date()).length})).catch(()=>{}) }
  },[token,role,segment0()])
  function segment0(){return location.pathname}
  const titles:Record<string,string>={dashboard:'Overview',jobs:role==='CANDIDATE'?'Find opportunities':'Manage jobs',applications:'My applications',assessments:'Skill assessments',profile:'My profile',applicants:'Applicants',company:'Company profile',candidates:'Candidate management',recruiters:'Recruiter management',reports:'Reports',settings:'Settings',notifications:'Notifications'}
  const parts=location.pathname.split('/').filter(Boolean); const segment=parts[parts.length-1]||'dashboard'
  const title=titles[segment]||'Workspace'
  const feed:any[]=role==='RECRUITER'?(rs.recent||[]).map((r:any)=>({who:r.candidate,title:r.candidate,sub:`Applied to ${r.job}`,badge:r.status})):role==='ADMIN'?aud.slice(0,5).map((l:any)=>({who:l.actor,title:String(l.action).replace(/_/g,' '),sub:`${l.actor} · ${l.target}`,badge:new Date(l.at).toLocaleDateString()})):[]
  const firstName=(user?.name||'there').split(' ')[0]
  return <div className="page-view"><div className="page-heading"><div><div className="eyebrow">{role} WORKSPACE</div><h1>{segment==='dashboard'?`Good to see you, ${firstName}.`:title}</h1><p>{segment==='dashboard'?'Here is what is happening in your HireGo workspace.':(SUB[`${segment}:${role}`]||SUB[segment]||'Manage your work and keep everything moving.')}</p></div></div>
  {segment==='dashboard'&&<><div className="stats-grid">{(role==='CANDIDATE'?[['Applications',String(counts.apps),'Track your progress',FileText],['Skills assessed',String(counts.skills),'Build verified skills',ClipboardCheck],['Upcoming interviews',String(counts.interviews),'Scheduled by recruiters',CheckCircle2]]:role==='RECRUITER'?[['Active jobs',String(rs.activeJobs??0),'Open for applications',BriefcaseBusiness],['Applicants',String(rs.applicants??0),'Across your job posts',Users],['Shortlisted',String(rs.shortlisted??0),'Shortlisted, interviewing or selected',CheckCircle2]]:[['Candidates',String(st.candidates??'—'),'Registered candidates',Users],['Recruiters',String(st.recruiters??'—'),'Approved companies',BriefcaseBusiness],['Pending reviews',String(st.pendingRecruiters??'—'),`${st.activeJobs??0} active jobs · ${st.applications??0} applications`,ShieldCheck]]).map(([label,value,sub,Icon]:any)=><div className="stat-card" key={label}><div className="stat-top"><span>{label}</span><Icon size={18}/></div><strong>{value}</strong><small>{sub}</small></div>)}</div>
  <div className="dashboard-panels"><section className="panel main-panel"><div className="panel-head"><div><h3>{role==='CANDIDATE'?'Recommended opportunities':role==='RECRUITER'?'Hiring activity':'Platform activity'}</h3><p>{role==='CANDIDATE'?'Explore roles that match your skills.':'Your latest workspace updates.'}</p></div>{role==='CANDIDATE'&&<Link to="/candidate/jobs">View all <ArrowUpRight size={15}/></Link>}</div>{role==='CANDIDATE'&&jobs.length>0?jobs.slice(0,4).map((job,i)=><div className="job-row" key={job.id||i}><div className="company-avatar">{(job.companyName||'H').charAt(0)}</div><div className="job-info"><b>{job.title}</b><small>{job.companyName||'Company'} · {job.location||'Location not specified'}</small></div><span className="job-type">{job.employmentType||'Full time'}</span></div>):role!=='CANDIDATE'&&feed.length>0?feed.map((f:any,i:number)=><div className="job-row" key={i}><Avatar name={f.who}/><div className="job-info"><b>{f.title}</b><small>{f.sub}</small></div><Badge>{f.badge}</Badge></div>):<div className="empty-state"><div className="empty-icon"><Sparkles size={23}/></div><b>{role==='CANDIDATE'?'Your next opportunity is waiting':'No activity yet'}</b><p>{role==='CANDIDATE'?'Complete your profile and explore jobs to get started.':'Applications and actions will appear here as they happen.'}</p>{role==='CANDIDATE'&&<Link className="btn btn-outline btn-sm" to="/candidate/jobs">Explore jobs <ArrowRightIcon/></Link>}</div>}</section>
  <section className="panel side-panel"><div className="panel-head"><div><h3>{role==='CANDIDATE'?'Profile strength':'Quick actions'}</h3><p>{role==='CANDIDATE'?'Help employers discover you.':'Keep your workflow moving.'}</p></div></div>{role==='CANDIDATE'?<><div className="completion-number">{comp}<span>%</span></div><div className="score-bar"><i style={{width:`${comp}%`}}/></div><p className="muted-small">Add your education, skills, and resume to improve your profile.</p><Link to="/candidate/profile" className="btn btn-outline btn-full">Complete profile <ArrowRightIcon/></Link></>:<div className="quick-actions"><Link to={`/${role.toLowerCase()}/${role==='ADMIN'?'recruiters':'jobs'}`}><Plus size={17}/> {role==='ADMIN'?'Review recruiter requests':'Manage job posts'} <ArrowUpRight size={15}/></Link><Link to={`/${role.toLowerCase()}/settings`}><ShieldCheck size={17}/> Account and security <ArrowUpRight size={15}/></Link></div>}</section></div>{role==='CANDIDATE'&&<SkillResultsPanel/>}{role==='RECRUITER'&&<TopAssessed items={rs.topAssessed||[]}/>}</>}
  {segment==='jobs'&&role!=='ADMIN'&&<JobsModule role={role} jobs={jobs} reload={()=>api.jobs().then(setJobs)}/>}
  {segment==='applications'&&role==='CANDIDATE'&&<ApplicationsModule jobs={jobs}/>}
  {segment==='applicants'&&role==='RECRUITER'&&<ApplicantsModule/>}
  {segment==='profile'&&role==='CANDIDATE'&&<><ProfileModule/><ResumeCard/></>}
  {segment==='notifications'&&<NotificationsModule/>}
  {segment==='candidates'&&role==='ADMIN'&&<AdminUsers/>}
  {segment==='assessments'&&role==='ADMIN'&&<AdminAssessments/>}
  {segment==='reports'&&role==='ADMIN'&&<><AdminReports/><AuditLogModule/></>}
  {segment==='settings'&&role==='ADMIN'&&<PlatformSettingsModule/>}
  {(segment==='settings'||(segment==='company'&&role==='RECRUITER'))&&<AccountModule/>}
  {segment==='recruiters'&&role==='ADMIN'&&<AdminRecruiters/>}
  {segment==='assessments'&&role==='CANDIDATE'&&<AssessmentModule/>}
  {segment==='jobs'&&role==='ADMIN'&&<AdminJobs/>}
  </div>
}
function ArrowRightIcon(){return <ArrowUpRight size={15}/>}
