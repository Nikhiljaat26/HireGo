import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import type { Role } from '../types'
export default function ProtectedRoute({ role }: { role: Role }) {
  const { user, loading } = useAuth()
  if (loading) return <div className="loading-screen">Loading your workspace…</div>
  if (!user) return <Navigate to={`/${role.toLowerCase()}/login`} replace />
  if (user.role !== role) return <Navigate to={`/${user.role.toLowerCase()}/dashboard`} replace />
  return <Outlet />
}
