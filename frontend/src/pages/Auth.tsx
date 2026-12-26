import { useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { ArrowLeft, ArrowRight, Eye, EyeOff, LockKeyhole, Mail, UserRound } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Brand from '../components/Brand'
import { useAuth } from '../context/AuthContext'
import type { Role } from '../types'
import { api } from '../services/api'

const titles: Record<Role, string> = { CANDIDATE: 'Your next opportunity starts here.', RECRUITER: 'Build your next great team.', ADMIN: 'Manage the HireGo platform.' }
export function LoginPage() {
  const { role: roleParam } = useParams()
  const role = (roleParam || 'candidate').toUpperCase() as Role
  const [email, setEmail] = useState(''); const [password, setPassword] = useState('')
  const [show, setShow] = useState(false); const [error, setError] = useState(''); const [busy, setBusy] = useState(false)
  const { signIn } = useAuth(); const navigate = useNavigate()
  async function submit(e: FormEvent) {
    e.preventDefault(); setError(''); setBusy(true)
    try { await signIn(email, password, role); navigate(`/${role.toLowerCase()}/dashboard`) }
    catch (err) { const m = err instanceof Error ? err.message : 'Login failed. Please try again.'; if (m.toLowerCase().includes('verify your email')) navigate(`/${role.toLowerCase()}/verify?email=${encodeURIComponent(email)}`); else setError(m) }
    finally { setBusy(false) }
  }
  return <AuthShell role={role} title={titles[role] || titles.CANDIDATE} subtitle="Sign in to continue to your workspace.">
    <form onSubmit={submit} className="auth-form"><label>Email address</label><div className="field"><Mail size={17}/><input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@company.com" required autoComplete="email"/></div><label>Password</label><div className="field"><LockKeyhole size={17}/><input type={show?'text':'password'} value={password} onChange={e=>setPassword(e.target.value)} placeholder="Enter your password" required autoComplete="current-password"/><button type="button" className="field-action" onClick={()=>setShow(!show)}>{show?<EyeOff size={17}/>:<Eye size={17}/>}</button></div>{error&&<div className="form-error">{error}</div>}<button className="btn btn-primary btn-full" disabled={busy}>{busy?'Signing in…':'Sign in'} <ArrowRight size={17}/></button></form>
    <p className="auth-switch"><Link to={`/${role.toLowerCase()}/forgot`}>Forgot password?</Link></p>
    {role==='CANDIDATE'&&<p className="auth-switch">New to HireGo? <Link to="/candidate/register">Create an account</Link></p>}
    {role==='RECRUITER'&&<p className="auth-switch">Need a recruiter account? <Link to="/recruiter/register">Request access</Link></p>}
    <div className="role-switch"><span>Other portals</span><Link to="/candidate/login">Candidate</Link><Link to="/recruiter/login">Recruiter</Link><Link to="/admin/login">Admin</Link></div>
  </AuthShell>
}
export function RegisterPage() {
  const { role: roleParam } = useParams()
  const role = (roleParam || 'candidate').toUpperCase() as Role
  const isRecruiter = role === 'RECRUITER'
  const [name,setName]=useState(''); const [email,setEmail]=useState(''); const [password,setPassword]=useState('')
  const [company,setCompany]=useState(''); const [phone,setPhone]=useState('')
  const [error,setError]=useState(''); const [message,setMessage]=useState(''); const [busy,setBusy]=useState(false); const navigate=useNavigate()
  async function submit(e:FormEvent){
    e.preventDefault();setError('');setMessage('');setBusy(true)
    try {
      if(isRecruiter){
        await api.recruiterApplication({name,email,password,company,phone})
        navigate(`/recruiter/verify?email=${encodeURIComponent(email)}`)
      } else {
        await api.register(name,email,password,'CANDIDATE')
        navigate(`/candidate/verify?email=${encodeURIComponent(email)}`)
      }
    } catch(err){setError(err instanceof Error?err.message:'Registration failed.')}
    finally{setBusy(false)}
  }
  return <AuthShell role={role} heading={isRecruiter?'Request recruiter access':'Create your account'} desc={isRecruiter?'Tell us about your company. An Admin reviews every request.':'It takes a minute. We will email you a code to verify your address.'} title={isRecruiter?'Request recruiter access.':'Create your candidate account.'} subtitle={isRecruiter?'Submit your company details for Admin review.':'Build your profile and discover skill-matched opportunities.'}>
    <form onSubmit={submit} className="auth-form"><label>Full name</label><div className="field"><UserRound size={17}/><input value={name} onChange={e=>setName(e.target.value)} placeholder="Your full name" required/></div>
    {isRecruiter&&<><label>Company legal name</label><div className="field"><input value={company} onChange={e=>setCompany(e.target.value)} placeholder="Registered company name" required/></div><label>Phone number</label><div className="field"><input value={phone} onChange={e=>setPhone(e.target.value)} placeholder="+91" required/></div></>}
    <label>Official email</label><div className="field"><Mail size={17}/><input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com" required/></div>
    {<><label>Password</label><div className="field"><LockKeyhole size={17}/><input type="password" minLength={8} value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters" required/></div></>}
    {error&&<div className="form-error">{error}</div>}{message&&<div className="form-success">{message}</div>}
    <button className="btn btn-primary btn-full" disabled={busy}>{busy?'Please wait…':isRecruiter?'Continue application':'Create account'} <ArrowRight size={17}/></button>
    </form>
    <p className="auth-switch">{isRecruiter?'Already approved?':'Already have an account?'} <Link to={`/${role.toLowerCase()}/login`}>Sign in</Link></p>
  </AuthShell>
}
function AuthShell({role,title,subtitle,heading,desc,children}:{role:Role,title:string,subtitle:string,heading?:string,desc?:string,children:ReactNode}){
  return <div className="auth-page"><div className="auth-side"><Brand light/><div className="auth-side-content"><div className="eyebrow light-eyebrow">SKILLS FIRST. PEOPLE ALWAYS.</div><h1>{title}</h1><p>{subtitle}</p><div className="auth-benefit"><span>✦</span> A better way to discover and demonstrate talent.</div></div><span className="auth-side-foot">© HireGo · Secure {role.toLowerCase()} portal</span></div><div className="auth-main"><Link to="/" className="back-home"><ArrowLeft size={16}/> Back to home</Link><div className="auth-box"><div className="auth-mobile-brand"><Brand/></div><div className="eyebrow">{role} PORTAL</div><h2>{heading ?? (role==='ADMIN'?'Welcome back':role==='RECRUITER'?'Recruiter sign in':'Welcome to HireGo')}</h2><p className="auth-description">{desc ?? 'Enter your details to access your account.'}</p>{children}</div></div></div>
}

export function VerifyPage() {
  const { role: rp } = useParams(); const roleKey = (rp || 'candidate').toLowerCase(); const R = roleKey.toUpperCase() as Role
  const email = new URLSearchParams(location.search).get('email') || ''
  const [code, setCode] = useState(''); const [error, setError] = useState(''); const [message, setMessage] = useState(''); const [done, setDone] = useState(false)
  async function submit(e: FormEvent) { e.preventDefault(); setError(''); setMessage('')
    try { await api.verifyEmail(email, code); setMessage('Email verified. You can sign in now.'); setDone(true) } catch (x) { setError(x instanceof Error ? x.message : 'Verification failed.') } }
  async function resend() { setError(''); setMessage('')
    try { const r = await api.resendOtp(email); setMessage(r?.message || 'Code sent.') } catch (x) { setError(x instanceof Error ? x.message : 'Could not resend.') } }
  const subtitle = `Enter the 6-digit code sent to ${email || 'your email'}.`
  return <AuthShell role={R} heading="Verify your email" desc={subtitle} title="Verify your email" subtitle={subtitle}>
    {done ? <div><div className="form-success">{message}</div>{roleKey === 'recruiter' && <p className="auth-switch">Your company application is now waiting for Admin approval. You can sign in once it is approved.</p>}<Link className="btn btn-primary btn-full" to={`/${roleKey}/login`}>Go to sign in</Link></div>
    : <form className="auth-form" onSubmit={submit}>
      <label>Verification code</label><div className="field"><input inputMode="numeric" maxLength={6} value={code} onChange={e => setCode(e.target.value)} placeholder="123456" required /></div>
      {error && <div className="form-error">{error}</div>}{message && <div className="form-success">{message}</div>}
      <button className="btn btn-primary btn-full">Verify email</button>
      <p className="auth-switch">Did not get a code? <a href="#" onClick={e => { e.preventDefault(); resend() }}>Send a new code</a></p>
      <p className="auth-switch">Running locally without email set up? The code is printed in the backend terminal.</p></form>}
  </AuthShell>
}

export function ForgotPage() {
  const { role: rp } = useParams(); const roleKey = (rp || 'candidate').toLowerCase(); const R = roleKey.toUpperCase() as Role
  const [email, setEmail] = useState(''); const [sent, setSent] = useState(false); const [otp, setOtp] = useState(''); const [pw, setPw] = useState('')
  const [error, setError] = useState(''); const [message, setMessage] = useState(''); const [done, setDone] = useState(false)
  async function send(e: FormEvent) { e.preventDefault(); setError(''); setMessage('')
    try { const r = await api.forgotPassword(email.trim()); setMessage(r?.message || 'Code sent.'); setSent(true) } catch (x) { setError(x instanceof Error ? x.message : 'Could not send the code.') } }
  async function reset(e: FormEvent) { e.preventDefault(); setError(''); setMessage('')
    try { const r = await api.resetPassword(email.trim(), otp, pw); setMessage(r?.message || 'Password updated.'); setDone(true) } catch (x) { setError(x instanceof Error ? x.message : 'Could not reset the password.') } }
  return <AuthShell role={R} heading="Reset your password" desc={sent ? 'Enter the code from your email and choose a new password.' : 'We will email you a 6-digit code.'} title="Reset your password" subtitle={sent ? 'Enter the code from your email and choose a new password.' : 'We will email you a 6-digit code.'}>
    {done ? <div><div className="form-success">{message}</div><Link className="btn btn-primary btn-full" to={`/${roleKey}/login`}>Go to sign in</Link></div>
    : !sent ? <form className="auth-form" onSubmit={send}><label>Email address</label><div className="field"><input type="email" value={email} onChange={e => setEmail(e.target.value)} required /></div>
      {error && <div className="form-error">{error}</div>}<button className="btn btn-primary btn-full">Send reset code</button></form>
    : <form className="auth-form" onSubmit={reset}><label>Reset code</label><div className="field"><input inputMode="numeric" maxLength={6} value={otp} onChange={e => setOtp(e.target.value)} required /></div>
      <label>New password</label><div className="field"><input type="password" minLength={8} maxLength={72} value={pw} onChange={e => setPw(e.target.value)} placeholder="At least 8 characters" required /></div>
      {error && <div className="form-error">{error}</div>}{message && <div className="form-success">{message}</div>}<button className="btn btn-primary btn-full">Update password</button>
      <p className="auth-switch">Running locally without email set up? The code is printed in the backend terminal.</p></form>}
  </AuthShell>
}
