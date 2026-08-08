import type {
  User,
  Job,
  JobMutationPayload,
  Company,
  Note,
  ApiError,
  JobFilters,
  PaginatedJobs,
  CompanyFilters,
  PaginatedCompanies,
  JobStats,
} from '../types'

const BASE = import.meta.env.VITE_API_BASE ?? ''

let refreshPromise: Promise<boolean> | null = null

async function refreshSession(): Promise<boolean> {
  if (!refreshPromise) {
    refreshPromise = fetch(`${BASE}/api/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
    })
      .then(res => res.ok)
      .catch(() => false)
      .finally(() => {
        refreshPromise = null
      })
  }
  return refreshPromise
}

async function buildError(res: Response): Promise<ApiError> {
  const body = await res.json().catch(() => ({})) as Record<string, unknown>
  return {
    ...body,
    status: res.status,
    message: (body['message'] ?? body['error'] ?? `Request failed (${res.status})`) as string,
  }
}

interface RequestConfig {
  retryOn401?: boolean
}

async function request(path: string, opts: RequestInit = {}, config: RequestConfig = {}): Promise<unknown> {
  const { retryOn401 = true } = config
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((opts.headers as Record<string, string>) ?? {}),
  }

  const res = await fetch(`${BASE}${path}`, {
    credentials: 'include',
    headers,
    ...opts,
  })

  if (
    res.status === 401 &&
    retryOn401 &&
    path !== '/api/auth/refresh' &&
    path !== '/api/auth/login' &&
    path !== '/api/auth/register' &&
    path !== '/api/auth/logout'
  ) {
    const refreshed = await refreshSession()
    if (refreshed) {
      return request(path, opts, { retryOn401: false })
    }
  }

  if (!res.ok) {
    throw await buildError(res)
  }

  return res.json().catch(() => null)
}

function extractUser(r: unknown): User {
  const res = r as { user?: User } | User
  return (res && typeof res === 'object' && 'user' in res && res.user ? res.user : res) as User
}

export function login(credentials: { email: string; password: string }): Promise<User> {
  return request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(credentials),
  }).then(extractUser)
}

export function register(payload: { name: string; email: string; password: string }): Promise<User> {
  return request('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  }).then(extractUser)
}

export function me(): Promise<User> {
  return request('/api/auth/me').then(extractUser)
}

export function logout(): Promise<void> {
  return request('/api/auth/logout', { method: 'POST' }) as Promise<void>
}

export const DEFAULT_PAGE_SIZE = 10

export function getJobs(filters: JobFilters): Promise<PaginatedJobs> {
  const params = new URLSearchParams({ page: String(filters.page), limit: String(filters.limit) })
  if (filters.search) params.set('search', filters.search)
  if (filters.status) params.set('status', filters.status)
  if (filters.companyId) params.set('companyId', filters.companyId)
  return request(`/api/jobs?${params}`) as Promise<PaginatedJobs>
}

export function getJob(id: string): Promise<Job> {
  return request(`/api/jobs/${id}`) as Promise<Job>
}

export function createJob(payload: JobMutationPayload): Promise<Job> {
  return request('/api/jobs', {
    method: 'POST',
    body: JSON.stringify(payload),
  }) as Promise<Job>
}

export function updateJob(id: string, payload: JobMutationPayload): Promise<Job> {
  return request(`/api/jobs/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  }) as Promise<Job>
}

export function deleteJob(id: string): Promise<void> {
  return request(`/api/jobs/${id}`, {
    method: 'DELETE',
  }) as Promise<void>
}

export function getJobStats(weekOffset: number): Promise<JobStats> {
  const params = new URLSearchParams({ weekOffset: String(weekOffset) })
  return request(`/api/jobs/stats?${params}`) as Promise<JobStats>
}

// ── Companies ─────────────────────────────────────────────────────────────────

export function getCompaniesSelect(): Promise<Company[]> {
  return request('/api/companies/select') as Promise<Company[]>
}

export function getCompanies(filters: CompanyFilters): Promise<PaginatedCompanies> {
  const params = new URLSearchParams({
    page: String(filters.page),
    limit: String(filters.limit),
  })
  if (filters.search) params.set('search', filters.search)
  return request(`/api/companies?${params}`) as Promise<PaginatedCompanies>
}

export function getCompany(id: string): Promise<Company> {
  return request(`/api/companies/${id}`) as Promise<Company>
}

export function createCompany(payload: Pick<Company, 'name' | 'website' | 'description'>): Promise<Company> {
  return request('/api/companies', {
    method: 'POST',
    body: JSON.stringify(payload),
  }) as Promise<Company>
}

export function updateCompany(id: string, payload: Partial<Company>): Promise<Company> {
  return request(`/api/companies/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  }) as Promise<Company>
}

export function deleteCompany(id: string): Promise<void> {
  return request(`/api/companies/${id}`, { method: 'DELETE' }) as Promise<void>
}

// ── Notes ─────────────────────────────────────────────────────────────────────

export function getNotes(entityType: string, entityId: string): Promise<Note[]> {
  return request(`/api/notes?entityType=${encodeURIComponent(entityType)}&entityId=${encodeURIComponent(entityId)}`) as Promise<Note[]>
}

export function createNote(payload: { entityType: string; entityId: string; content: string }): Promise<Note> {
  return request('/api/notes', {
    method: 'POST',
    body: JSON.stringify(payload),
  }) as Promise<Note>
}

export function updateNote(id: string, content: string): Promise<Note> {
  return request(`/api/notes/${id}`, {
    method: 'PUT',
    body: JSON.stringify({ content }),
  }) as Promise<Note>
}

export function deleteNote(id: string): Promise<void> {
  return request(`/api/notes/${id}`, { method: 'DELETE' }) as Promise<void>
}

// ── Backup ────────────────────────────────────────────────────────────────────

export async function downloadBackup(): Promise<void> {
  const res = await fetch(`${BASE}/api/backup`, { credentials: 'include' })
  if (!res.ok) throw await buildError(res)
  const blob = await res.blob()
  const disposition = res.headers.get('content-disposition') ?? ''
  const match = disposition.match(/filename="?([^"]+)"?/)
  const filename = match?.[1] ?? `job-tracker-backup-${new Date().toISOString().slice(0, 10)}.json`

  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

export interface RestoreResult {
  ok: boolean
  restored: { companies: number; jobs: number; notes: number }
}

export async function restoreBackup(file: File): Promise<RestoreResult> {
  const text = await file.text()
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw { status: 400, message: 'That file is not valid JSON.' } as ApiError
  }
  return request('/api/backup/restore', {
    method: 'POST',
    body: JSON.stringify(parsed),
  }) as Promise<RestoreResult>
}

export default {
  login, register, me, logout,
  getJobs, getJob, createJob, updateJob, deleteJob, getJobStats,
  getCompaniesSelect, getCompanies, getCompany, createCompany, updateCompany, deleteCompany,
  getNotes, createNote, updateNote, deleteNote,
  downloadBackup, restoreBackup,
}
