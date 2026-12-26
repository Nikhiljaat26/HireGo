import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { Bell, BriefcaseBusiness, Building2, ChartNoAxesCombined, ClipboardCheck, FileText, LayoutDashboard, LogOut, Search, Settings, Users, UserRound } from 'lucide-react'
import { useEffect, useState } from 'react'
import Brand from './Brand'
import GlobalSearch from './GlobalSearch'
import { call } from '../services/api'
import { useAuth } from '../context/AuthContext'

const nav = {
  CANDIDATE: [{ to: 'dashboard', label: 'Overview', icon: LayoutDashboard }, { to: 'jobs', label: 'Find jobs', icon: Search }, { to: 'applications', label: 'My applications', icon: FileText }, { to: 'assessments', label: 'Skill assessments', icon: ClipboardCheck }, { to: 'profile', label: 'My profile', icon: UserRound }],
  RECRUITER: [{ to: 'dashboard', label: 'Overview', icon: LayoutDashboard }, { to: 'jobs', label: 'Manage jobs', icon: BriefcaseBusiness }, { to: 'applicants', label: 'Applicants', icon: Users }, { to: 'company', label: 'Company profile', icon: Building2 }],
  ADMIN: [{ to: 'dashboard', label: 'Overview', icon: LayoutDashboard }, { to: 'candidates', label: 'Candidates', icon: Users }, { to: 'recruiters', label: 'Recruiters', icon: Building2 }, { to: 'jobs', label: 'All jobs', icon: BriefcaseBusiness }, { to: 'assessments', label: 'Assessments', icon: ClipboardCheck }, { to: 'reports', label: 'Reports', icon: ChartNoAxesCombined }],
}
export default function DashboardLayout() {
  const { user, token, signOut } = useAuth()
  const [unread, setUnread] = useState(0)
  useEffect(() => {
    if (!token) return
    const f = () => call<any>('/api/v1/notifications', {}, token).then(d => setUnread(d.unread)).catch(() => {})
    f(); const t = setInterval(f, 20000); return () => clearInterval(t)
  }, [token, location.pathname])
  const navigate = useNavigate()
  if (!user) return null
  const items = nav[user.role]
  const base = `/${user.role.toLowerCase()}`
  return <div className="dashboard-shell">
    <aside className="sidebar">
      <Brand />
      <div className="workspace-label">{user.role} WORKSPACE</div>
      <nav>{items.map(({ to, label, icon: Icon }) => <NavLink key={to} to={`${base}/${to}`} className={({ isActive }) => `side-link ${isActive ? 'active' : ''}`}><Icon size={18}/>{label}</NavLink>)}</nav>
      <div className="sidebar-bottom"><NavLink to={`${base}/settings`} className="side-link"><Settings size={18}/>Settings</NavLink><button className="side-link logout" onClick={() => { signOut(); navigate('/') }}><LogOut size={18}/>Sign out</button></div>
    </aside>
    <main className="dashboard-main">
      <header className="topbar"><GlobalSearch pages={[...items.map(i => ({ to: i.to, label: i.label })), { to: 'settings', label: 'Settings' }, { to: 'notifications', label: 'Notifications' }]} /><button className="icon-button" aria-label="Notifications" onClick={() => navigate(`/${user.role.toLowerCase()}/notifications`)} style={{position:'relative'}}><Bell size={19}/>{unread>0&&<span style={{position:'absolute',top:-4,right:-4,background:'#5b5ce2',color:'#fff',borderRadius:99,fontSize:9,padding:'1px 5px',fontWeight:800}}>{unread}</span>}</button><div className="user-chip"><span className="avatar">{(user.name || user.email).charAt(0).toUpperCase()}</span><span><b>{user.name}</b><small>{user.role.toLowerCase()}</small></span></div></header>
      <div className="dashboard-content"><Outlet /></div>
    </main>
  </div>
}
