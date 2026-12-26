import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type { User, Role } from '../types'
import { api } from '../services/api'

interface AuthValue {
  user: User | null
  token: string | null
  loading: boolean
  signIn: (email: string, password: string, expectedRole: Role) => Promise<void>
  signOut: () => void
}
const AuthContext = createContext<AuthValue | null>(null)

function readToken(data: any): string | null {
  return data?.accessToken || data?.token || data?.jwt || data?.data?.accessToken || data?.data?.token || null
}
function normalizeRole(value: unknown): Role | null {
  const role = String(value || '').replace(/^ROLE_/, '').toUpperCase()
  return ['ADMIN', 'RECRUITER', 'CANDIDATE'].includes(role) ? role as Role : null
}
function normalizeUser(raw: any, fallbackEmail: string, fallbackRole: Role): User {
  return {
    ...raw,
    name: raw?.name || raw?.fullName || raw?.username || fallbackEmail.split('@')[0],
    email: raw?.email || fallbackEmail,
    role: normalizeRole(raw?.role || raw?.userRole) || fallbackRole,
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('hireai_token'))
  const [user, setUser] = useState<User | null>(() => {
    try { return JSON.parse(localStorage.getItem('hireai_user') || 'null') } catch { return null }
  })
  const [loading, setLoading] = useState(Boolean(token))

  useEffect(() => {
    if (!token) { setLoading(false); return }
    api.me(token).then(profile => {
      const normalized = normalizeUser(profile, profile.email, profile.role)
      setUser(normalized); localStorage.setItem('hireai_user', JSON.stringify(normalized))
    }).catch(() => {
      localStorage.removeItem('hireai_token'); localStorage.removeItem('hireai_user')
      setToken(null); setUser(null)
    }).finally(() => setLoading(false))
  }, [])

  useEffect(() => { const h = () => signOut(); window.addEventListener('hirego-auth-expired', h); return () => window.removeEventListener('hirego-auth-expired', h) }, [])

  async function signIn(email: string, password: string, expectedRole: Role) {
    const result = await api.login(email, password)
    const receivedToken = readToken(result)
    if (!receivedToken) throw new Error('Sign in failed. Please try again.')
    let profile: any = result?.user || result?.data?.user || null
    try { profile = profile || await api.me(receivedToken) } catch { /* profile may be returned by login */ }
    const normalized = normalizeUser(profile || result || {}, email, expectedRole)
    if (normalized.role !== expectedRole) {
      const a: Record<string, string> = { CANDIDATE: 'a candidate', RECRUITER: 'a recruiter', ADMIN: 'an admin' }
      throw new Error(`This is ${a[normalized.role] || 'a different'} account. Please use the ${normalized.role.toLowerCase()} sign in page.`)
    }
    localStorage.setItem('hireai_token', receivedToken)
    localStorage.setItem('hireai_user', JSON.stringify(normalized))
    setToken(receivedToken); setUser(normalized)
  }
  function signOut() {
    localStorage.removeItem('hireai_token'); localStorage.removeItem('hireai_user')
    setToken(null); setUser(null)
  }
  const value = useMemo(() => ({ user, token, loading, signIn, signOut }), [user, token, loading])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside AuthProvider')
  return value
}
