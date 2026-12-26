import type { Job, User } from '../types'

const API_BASE = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080').replace(/\/$/, '')

export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) { super(message); this.status = status }
}

const FRIENDLY: Record<number, string> = {
  400: 'Please check the details you entered and try again.', 403: 'You do not have permission to do this.', 404: 'We could not find what you asked for.',
  409: 'This already exists.', 413: 'That file is too large.', 429: 'Too many attempts. Please wait a minute and try again.',
  500: 'Something went wrong on the server. Please try again in a moment.', 502: 'A service we depend on is not responding. Please try again later.', 503: 'The service is not available right now. Please try again later.',
}

async function request<T>(path: string, options: RequestInit = {}, token?: string): Promise<T> {
  const headers = new Headers(options.headers)
  if (!(options.body instanceof FormData)) headers.set('Content-Type', 'application/json')
  if (token) headers.set('Authorization', `Bearer ${token}`)
  let response: Response
  try { response = await fetch(`${API_BASE}${path}`, { ...options, headers }) }
  catch { throw new ApiError('Cannot reach the server. Check your internet connection and make sure the backend is running.', 0) }
  const raw = await response.text()
  let data: any = null
  try { data = raw ? JSON.parse(raw) : null } catch { data = raw }
  if (!response.ok) {
    const status = response.status
    let message: string = (data && typeof data === 'object' && typeof data.message === 'string') ? data.message : ''
    if (!message) message = status === 401 ? (token ? 'Your session has expired. Please sign in again.' : 'Your email or password is incorrect.') : (FRIENDLY[status] || `Something went wrong (error ${status}). Please try again.`)
    if (status === 401 && token) window.dispatchEvent(new Event('hirego-auth-expired'))
    throw new ApiError(message, status)
  }
  return data as T
}

export const call = request
export async function downloadFile(path: string, token: string, name: string) {
  const res = await fetch(`${API_BASE}${path}`, { headers: { Authorization: `Bearer ${token}` } })
  if (!res.ok) throw new ApiError(res.status === 404 ? 'No resume uploaded yet' : `Download failed (${res.status})`, res.status)
  const url = URL.createObjectURL(await res.blob()); const a = document.createElement('a'); a.href = url; a.download = name; a.click(); URL.revokeObjectURL(url)
}

export const api = {
  forgotPassword: (email: string) => request<any>('/api/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }) }),
  resetPassword: (email: string, otp: string, newPassword: string) => request<any>('/api/auth/reset-password', { method: 'POST', body: JSON.stringify({ email, otp, newPassword }) }),
  verifyEmail: (email: string, otp: string) => request<any>('/api/auth/verify-email', { method: 'POST', body: JSON.stringify({ email, otp }) }),
  resendOtp: (email: string) => request<any>('/api/auth/resend-otp', { method: 'POST', body: JSON.stringify({ email }) }),
  login: (email: string, password: string) =>
    request<any>('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  register: (name: string, email: string, password: string, role: string) =>
    request<any>('/api/auth/register', { method: 'POST', body: JSON.stringify({ name, email, password, role }) }),
  me: (token: string) => request<User>('/api/users/me', {}, token),
  recruiterApplication: (b: any) => request<any>('/api/auth/recruiter-application', { method: 'POST', body: JSON.stringify(b) }),
  createJob: (t: string, b: any) => request<any>('/api/v1/recruiter/jobs', { method: 'POST', body: JSON.stringify(b) }, t),
  myJobs: (t: string) => request<any[]>('/api/v1/recruiter/jobs', {}, t),
  applicants: (t: string, id: string) => request<any[]>(`/api/v1/recruiter/jobs/${id}/applicants`, {}, t),
  setStatus: (t: string, id: string, status: string) => request<any>(`/api/v1/recruiter/applications/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }, t),
  apply: (t: string, jobId: string) => request<any>('/api/v1/candidate/applications', { method: 'POST', body: JSON.stringify({ jobId }) }, t),
  myApplications: (t: string) => request<any[]>('/api/v1/candidate/applications', {}, t),
  withdraw: (t: string, id: string) => request<any>(`/api/v1/candidate/applications/${id}/withdraw`, { method: 'POST' }, t),
  jobs: async () => {
    try {
      const data = await request<any>('/api/v1/public/jobs')
      return (Array.isArray(data) ? data : data?.content || data?.jobs || []) as Job[]
    } catch { return [] as Job[] }
  },
}
