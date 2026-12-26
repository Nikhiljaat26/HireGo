import { Navigate, Route, Routes } from 'react-router-dom'
import Home from './pages/Home'
import { LoginPage, RegisterPage, VerifyPage, ForgotPage } from './pages/Auth'
import Dashboard from './pages/Dashboard'
import ProtectedRoute from './components/ProtectedRoute'
import DashboardLayout from './components/DashboardLayout'
import type { Role } from './types'

function RoleRoutes({role}:{role:Role}) {
  const base=`/${role.toLowerCase()}`
  return <Route element={<ProtectedRoute role={role}/>}>
    <Route path={`${base}`} element={<Navigate to={`${base}/dashboard`} replace/>}/>
    <Route path={`${base}/dashboard`} element={<Dashboard/>}/>
    <Route path={`${base}/*`} element={<Dashboard/>}/>
  </Route>
}
export default function App() {
  return <Routes>
    <Route path="/" element={<Home/>}/>
    <Route path="/:role/login" element={<LoginPage/>}/>
    <Route path="/:role/register" element={<RegisterPage/>}/>
    <Route path="/:role/verify" element={<VerifyPage/>}/>
    <Route path="/:role/forgot" element={<ForgotPage/>}/>
    <Route element={<DashboardLayout/>}>
      {RoleRoutes({role:'CANDIDATE'})}
      {RoleRoutes({role:'RECRUITER'})}
      {RoleRoutes({role:'ADMIN'})}
    </Route>
    <Route path="*" element={<Navigate to="/" replace/>}/>
  </Routes>
}
