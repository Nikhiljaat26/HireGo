export type Role = 'CANDIDATE' | 'RECRUITER' | 'ADMIN'
export interface User {
  id?: string
  name?: string
  fullName?: string
  email: string
  role: Role
  [key: string]: unknown
}
export interface Job {
  id?: string
  title: string
  companyName?: string
  location?: string
  employmentType?: string
  description?: string
  requiredSkills?: Record<string, number>
  expiresAt?: string
  status?: string
  workMode?: string
}
