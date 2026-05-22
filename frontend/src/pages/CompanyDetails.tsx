import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import MDEditor from '@uiw/react-md-editor'
import { Pencil } from 'lucide-react'
import ApplicationJobList from '../components/ApplicationJobList'
import CompanyModal, { type CompanyFormData } from '../components/CompanyModal'
import ConfirmDialog from '../components/ConfirmDialog'
import NotesPanel from '../components/NotesPanel'
import { Button } from '../components/ui/button'
import {
  companiesQueryKey,
  useCompaniesQuery,
  useCompanyQuery,
  useUpdateCompanyMutation,
  useDeleteCompanyMutation,
} from '../hooks/useCompanies'
import { useJobsQuery } from '../hooks/useJobs'
import type { Job, JobFilters } from '../types'

/** API max per page; company detail loads all applications for this company in one request when ≤100. */
const COMPANY_JOBS_LIMIT = 100

function formatDate(value?: string) {
  if (!value) return 'Not set'
  const timestamp = Date.parse(value)
  if (Number.isNaN(timestamp)) return 'Not set'
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC',
  }).format(new Date(timestamp))
}

function dateAppliedSort(left: Job, right: Job) {
  const leftTime = left.dateApplied ? Date.parse(left.dateApplied) : Number.NEGATIVE_INFINITY
  const rightTime = right.dateApplied ? Date.parse(right.dateApplied) : Number.NEGATIVE_INFINITY
  return rightTime - leftTime
}

type CompanyDetailsLocationState = { companiesIndex?: string }

export default function CompanyDetails() {
  const navigate = useNavigate()
  const location = useLocation()
  const routeState = location.state as CompanyDetailsLocationState | null
  const companiesIndexPath = routeState?.companiesIndex
  const queryClient = useQueryClient()
  const params = useParams<{ id: string }>()
  const id = params.id ?? ''
  const [searchParams, setSearchParams] = useSearchParams()
  const jobPage = Math.max(1, parseInt(searchParams.get('page') ?? '1', 10) || 1)

  const prevCompanyIdRef = useRef('')
  useEffect(() => {
    if (prevCompanyIdRef.current && prevCompanyIdRef.current !== id) {
      setSearchParams((sp) => {
        const n = new URLSearchParams(sp)
        n.delete('page')
        return n
      }, { replace: true })
    }
    prevCompanyIdRef.current = id
  }, [id, setSearchParams])

  const setJobPage = (p: number) => {
    setSearchParams((sp) => {
      const n = new URLSearchParams(sp)
      if (p <= 1) n.delete('page')
      else n.set('page', String(p))
      return n
    })
  }

  const fromListPath = useMemo(() => {
    const qs = searchParams.toString()
    return qs ? `/companies/${id}?${qs}` : `/companies/${id}`
  }, [id, searchParams])

  const { data: company, isLoading: companyLoading, error: companyError } = useCompanyQuery(id)
  const { data: companies = [] } = useCompaniesQuery()

  const jobsFilters: JobFilters = useMemo(
    () => ({ page: jobPage, limit: COMPANY_JOBS_LIMIT, search: '', status: '', companyId: id }),
    [id, jobPage],
  )

  const { data: jobsResponse, isLoading: jobsListLoading, isFetching: jobsFetching, error: jobsError } = useJobsQuery(jobsFilters, {
    enabled: Boolean(id),
  })

  const updateCompanyMutation = useUpdateCompanyMutation()
  const deleteCompanyMutation = useDeleteCompanyMutation()

  const [markdownColorMode, setMarkdownColorMode] = useState<'light' | 'dark'>('light')
  const [editModalOpen, setEditModalOpen] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [descCollapsed, setDescCollapsed] = useState(true)
  const [descOverflows, setDescOverflows] = useState(false)
  const descRef = useRef<HTMLDivElement>(null)
  const [isEditingDescription, setIsEditingDescription] = useState(false)
  const [descriptionDraft, setDescriptionDraft] = useState('')
  const [descriptionError, setDescriptionError] = useState<string | null>(null)

  useEffect(() => {
    if (typeof document === 'undefined') return
    const root = document.documentElement
    const updateMode = () => setMarkdownColorMode(root.classList.contains('dark') ? 'dark' : 'light')
    updateMode()
    const observer = new MutationObserver(updateMode)
    observer.observe(root, { attributes: true, attributeFilter: ['class'] })
    return () => observer.disconnect()
  }, [])

  // Reset collapsed state when navigating between companies
  useEffect(() => {
    setDescCollapsed(true)
    setDescOverflows(false)
  }, [id])

  // Measure whether the clamped description overflows
  useEffect(() => {
    if (!company?.description || !descCollapsed) return
    const el = descRef.current
    if (!el) return
    const rafId = requestAnimationFrame(() => {
      setDescOverflows(el.scrollHeight > el.clientHeight + 2)
    })
    return () => cancelAnimationFrame(rafId)
  }, [company?.description, markdownColorMode, descCollapsed])

  function beginDescriptionEdit() {
    setDescriptionDraft(company?.description ?? '')
    setDescriptionError(null)
    setIsEditingDescription(true)
  }

  async function saveDescription() {
    if (!company?._id) return
    try {
      setDescriptionError(null)
      await updateCompanyMutation.mutateAsync({
        id: company._id,
        payload: { description: descriptionDraft.trim() || undefined },
      })
      setIsEditingDescription(false)
    } catch (err) {
      const e = err as { error?: string; message?: string }
      setDescriptionError(e?.error ?? e?.message ?? 'Could not save description')
    }
  }

  useEffect(() => {
    if (!isEditingDescription) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        setIsEditingDescription(false)
        setDescriptionError(null)
        return
      }
      const key = event.key.toLowerCase()
      if ((event.ctrlKey || event.metaKey) && key === 's') {
        event.preventDefault()
        void saveDescription()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isEditingDescription, descriptionDraft, company?._id])

  const companyJobs = useMemo(() => {
    const rows = (jobsResponse?.data ?? []).filter((job) => job.companyId === id)
    return [...rows].sort(dateAppliedSort)
  }, [jobsResponse?.data, id])

  const applicationTotal =
    company?.jobCount !== undefined
      ? company.jobCount
      : jobsResponse?.total ?? companyJobs.length

  const total = jobsResponse?.total ?? 0
  const totalPages = jobsResponse?.totalPages ?? 1

  async function handleDelete() {
    if (!company?._id) return
    await deleteCompanyMutation.mutateAsync(company._id)
    navigate(companiesIndexPath ?? '/companies')
  }

  async function handleEditSubmit(data: CompanyFormData) {
    if (!company?._id) return
    await updateCompanyMutation.mutateAsync({
      id: company._id,
      payload: { name: data.name, website: data.website || undefined, description: data.description || undefined },
    })
  }

  if (companyLoading) {
    return <div className="text-muted-foreground">Loading company…</div>
  }

  if (companyError || !company) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-destructive">Could not load this company.</p>
        <Button
          type="button"
          onClick={() => navigate(companiesIndexPath ?? '/companies')}
          variant="outline"
          size="sm"
        >
          Back to companies
        </Button>
      </div>
    )
  }

  const applicationCountLabel = company.jobCount === undefined && jobsListLoading && !jobsResponse
    ? 'Loading applications…'
    : `${applicationTotal} application${applicationTotal === 1 ? '' : 's'} tracked`

  return (
    <div className="space-y-6">
      {/* Header card */}
      <div className="bg-card rounded-xl border border-border p-5">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <Button
            type="button"
            onClick={() => { if (companiesIndexPath) navigate(companiesIndexPath); else navigate(-1) }}
            variant="ghost"
            size="sm"
            className="h-auto px-0 text-sm text-muted-foreground hover:text-primary"
          >
            ← Back
          </Button>
          <Link
            to={companiesIndexPath ?? '/companies'}
            className="text-sm text-muted-foreground hover:text-primary transition-colors"
          >
            All companies
          </Link>
        </div>

        <div className="mt-3 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-xl font-semibold text-foreground">{company.name}</h1>
            <p className="mt-0.5 text-sm text-muted-foreground">{applicationCountLabel}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button
              type="button"
              onClick={() => setEditModalOpen(true)}
              variant="outline"
              size="sm"
              className="h-7 gap-1.5 px-2.5 text-xs"
            >
              <Pencil className="size-3.5 shrink-0" aria-hidden />
              Edit
            </Button>
            <Button
              type="button"
              onClick={() => setConfirmingDelete(true)}
              variant="outline"
              size="sm"
              className="h-7 px-2.5 text-xs text-destructive hover:text-destructive border-destructive/30 hover:bg-destructive/10"
            >
              Delete
            </Button>
          </div>
        </div>

        <div className="mt-4 pt-4 border-t border-border flex flex-wrap gap-x-5 gap-y-1.5">
          {company.website && (
            <span className="text-sm">
              <span className="text-muted-foreground">Website: </span>
              <a
                href={company.website}
                target="_blank"
                rel="noreferrer"
                className="text-primary hover:underline"
              >
                {company.website}
              </a>
            </span>
          )}
          <span className="text-sm">
            <span className="text-muted-foreground">Added: </span>
            <span className="text-foreground">{formatDate(company.createdAt)}</span>
          </span>
        </div>
      </div>

      {/* Description */}
      <div className="rounded-xl border border-border bg-card p-5">
        <div className="flex items-center justify-between gap-3 mb-3">
          <h2 className="font-semibold text-foreground">Description</h2>
          <Button
            type="button"
            onClick={beginDescriptionEdit}
            variant="ghost"
            size="sm"
            className="h-auto px-0 text-sm text-primary hover:underline"
          >
            Edit
          </Button>
        </div>
        {company.description ? (
          <div data-color-mode={markdownColorMode}>
            <div ref={descRef} className={descCollapsed ? 'line-clamp-8' : ''}>
              <MDEditor.Markdown source={company.description} className="bg-transparent!" />
            </div>
            {descOverflows && (
              <button
                type="button"
                onClick={() => setDescCollapsed(c => !c)}
                className="mt-2 text-sm text-primary hover:underline"
              >
                {descCollapsed ? 'See more' : 'See less'}
              </button>
            )}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">No description yet.</p>
        )}
      </div>

      {/* Applications */}
      <div className="min-w-0">
        <h2 className="mb-4 text-xl font-semibold text-foreground">Applications</h2>
        <ApplicationJobList
          jobs={companyJobs}
          companies={companies}
          loading={jobsListLoading}
          error={jobsError as { error?: string; message?: string } | null}
          isFetching={jobsFetching}
          emptyMessage="No applications for this company yet."
          page={jobsResponse?.page ?? jobPage}
          totalPages={totalPages}
          total={total}
          limit={COMPANY_JOBS_LIMIT}
          onPageChange={setJobPage}
          companySubtitle={company.name}
          fromListPath={fromListPath}
          companiesIndexPath={companiesIndexPath}
        />
      </div>

      {/* Notes */}
      <NotesPanel entityType="company" entityId={company._id ?? ''} />

      {editModalOpen && (
        <CompanyModal
          company={company}
          onSubmit={handleEditSubmit}
          onClose={() => setEditModalOpen(false)}
        />
      )}

      {isEditingDescription && (
        <div
          className="fixed inset-0 z-50 bg-[oklch(0.10_0.008_258)]/70 backdrop-blur-[2px] p-4 md:p-8"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setIsEditingDescription(false)
              setDescriptionError(null)
            }
          }}
        >
          <div className="mx-auto flex h-full max-w-6xl flex-col rounded-2xl border border-border bg-card shadow-xl">
            <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
              <h2 className="font-semibold text-foreground">Edit Description</h2>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  onClick={() => { setIsEditingDescription(false); setDescriptionError(null) }}
                  variant="outline"
                  size="sm"
                  className="text-xs"
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  onClick={saveDescription}
                  disabled={updateCompanyMutation.isPending}
                  variant="glassPrimary"
                  size="sm"
                  className="text-xs"
                >
                  {updateCompanyMutation.isPending ? 'Saving…' : 'Save'}
                </Button>
              </div>
            </div>
            <div className="flex-1 p-5 overflow-hidden" data-color-mode={markdownColorMode}>
              <MDEditor
                key={`editor-modal-${markdownColorMode}`}
                value={descriptionDraft}
                onChange={(value) => setDescriptionDraft(value ?? '')}
                height={Math.max(420, (typeof window !== 'undefined' ? window.innerHeight - 220 : 600))}
                preview="live"
                visibleDragbar={false}
              />
              {descriptionError && (
                <p className="mt-3 text-sm text-destructive">{descriptionError}</p>
              )}
            </div>
          </div>
        </div>
      )}

      {confirmingDelete && (
        <ConfirmDialog
          title="Delete this company?"
          message={
            applicationTotal > 0
              ? `"${company.name}" will be permanently deleted along with its ${applicationTotal} application${applicationTotal === 1 ? '' : 's'} and all associated notes.`
              : `"${company.name}" will be permanently deleted.`
          }
          confirmLabel="Delete company"
          pending={deleteCompanyMutation.isPending}
          onConfirm={handleDelete}
          onCancel={() => setConfirmingDelete(false)}
        />
      )}
    </div>
  )
}
