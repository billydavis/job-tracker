import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import MDEditor from '@uiw/react-md-editor'
import { Pencil } from 'lucide-react'
import { Button } from '../components/ui/button'
import { useCompaniesQuery } from '../hooks/useCompanies'
import { useJobQuery, useUpdateJobMutation, useDeleteJobMutation } from '../hooks/useJobs'
import ConfirmDialog from '../components/ConfirmDialog'
import JobModal from '../components/JobModal'
import NotesPanel from '../components/NotesPanel'
import { jobFormToApiPayload } from '../lib/jobFormPayload'
import type { JobFormData } from '../types'
import { formatJobSalary } from '../lib/formatJobSalary'
import { STATUS_STYLES } from '../lib/jobApplicationUi'

function formatDate(value?: string) {
  if (!value) return 'Not set'
  const timestamp = Date.parse(value)
  if (Number.isNaN(timestamp)) return 'Not set'
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC',
  }).format(new Date(timestamp))
}

type JobsListLocationState = { fromList?: string; companiesIndex?: string }

export default function JobDetails() {
  const navigate = useNavigate()
  const location = useLocation()
  const listNavState = location.state as JobsListLocationState | null
  const fromList = listNavState?.fromList
  const params = useParams<{ id: string }>()
  const id = params.id ?? ''

  const { data: job, isLoading, error } = useJobQuery(id)
  const { data: companies = [] } = useCompaniesQuery()
  const updateJobMutation = useUpdateJobMutation()
  const deleteJobMutation = useDeleteJobMutation()

  const [markdownColorMode, setMarkdownColorMode] = useState<'light' | 'dark'>('light')
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [isEditingDescription, setIsEditingDescription] = useState(false)
  const [descriptionDraft, setDescriptionDraft] = useState('')
  const [descriptionError, setDescriptionError] = useState<string | null>(null)
  const [editModalOpen, setEditModalOpen] = useState(false)
  const [descCollapsed, setDescCollapsed] = useState(true)
  const [descOverflows, setDescOverflows] = useState(false)
  const descRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (typeof document === 'undefined') return
    const root = document.documentElement
    const updateMode = () => setMarkdownColorMode(root.classList.contains('dark') ? 'dark' : 'light')
    updateMode()
    const observer = new MutationObserver(updateMode)
    observer.observe(root, { attributes: true, attributeFilter: ['class'] })
    return () => observer.disconnect()
  }, [])

  // Reset collapsed state when navigating between jobs
  useEffect(() => {
    setDescCollapsed(true)
    setDescOverflows(false)
  }, [id])

  // Measure whether the clamped description overflows
  useEffect(() => {
    if (!job?.description || !descCollapsed) return
    const el = descRef.current
    if (!el) return
    const rafId = requestAnimationFrame(() => {
      setDescOverflows(el.scrollHeight > el.clientHeight + 2)
    })
    return () => cancelAnimationFrame(rafId)
  }, [job?.description, markdownColorMode, descCollapsed])

  const company = companies.find(c => c._id === job?.companyId)
  const companyName = company?.name ?? job?.companyId ?? '—'

  function beginDescriptionEdit() {
    setDescriptionDraft(job?.description ?? '')
    setDescriptionError(null)
    setIsEditingDescription(true)
  }

  async function saveDescription() {
    if (!job?._id) return
    try {
      setDescriptionError(null)
      await updateJobMutation.mutateAsync({
        id: job._id,
        payload: { description: descriptionDraft.trim() || undefined },
      })
      setIsEditingDescription(false)
    } catch (err) {
      const e = err as { error?: string; message?: string }
      setDescriptionError(e?.error ?? e?.message ?? 'Could not save description')
    }
  }

  async function handleDelete() {
    if (!job?._id) return
    await deleteJobMutation.mutateAsync(job._id)
    navigate(fromList ?? '/jobs')
  }

  async function handleJobModalSubmit(form: JobFormData) {
    const jobId = job?._id
    if (!jobId) return
    const payload = jobFormToApiPayload(form, { isEdit: true })
    await updateJobMutation.mutateAsync({ id: jobId, payload })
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
  }, [isEditingDescription, descriptionDraft, job?._id])

  if (isLoading) {
    return <div className="text-muted-foreground">Loading job…</div>
  }

  if (error || !job) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-destructive">Could not load this job.</p>
        <Button
          type="button"
          onClick={() => navigate(fromList ?? '/jobs')}
          variant="outline"
          size="sm"
        >
          Back to applications
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header card */}
      <div className="bg-card rounded-xl border border-border p-5">
        <Button
          type="button"
          onClick={() => navigate(fromList ?? '/jobs')}
          variant="ghost"
          size="sm"
          className="h-auto px-0 text-sm text-muted-foreground hover:text-primary"
        >
          ← Back to applications
        </Button>

        <div className="mt-3 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl font-semibold text-foreground">{job.title}</h1>
              <span className={`text-xs font-medium rounded px-1.5 py-0.5 border shrink-0 ${STATUS_STYLES[job.status]}`}>
                {job.status.charAt(0).toUpperCase() + job.status.slice(1)}
              </span>
            </div>
            {company?._id ? (
              <Link
                to={`/companies/${company._id}`}
                className="mt-0.5 block text-sm text-muted-foreground hover:text-primary transition-colors"
              >
                {companyName}
              </Link>
            ) : (
              <p className="mt-0.5 text-sm text-muted-foreground">{companyName}</p>
            )}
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
          <span className="text-sm">
            <span className="text-muted-foreground">Applied: </span>
            <span className="text-foreground">{formatDate(job.dateApplied)}</span>
          </span>
          {job.location && (
            <span className="text-sm">
              <span className="text-muted-foreground">Location: </span>
              <span className="text-foreground capitalize">{job.location}</span>
            </span>
          )}
          {formatJobSalary(job) && (
            <span className="text-sm">
              <span className="text-muted-foreground">Salary: </span>
              <span className="text-foreground">{formatJobSalary(job)}</span>
            </span>
          )}
          {job.contact && (
            <span className="text-sm">
              <span className="text-muted-foreground">Contact: </span>
              <span className="text-foreground">{job.contact}</span>
            </span>
          )}
          {job.url && (
            <a
              href={job.url}
              target="_blank"
              rel="noreferrer"
              className="text-sm text-primary hover:underline"
            >
              Job posting ↗
            </a>
          )}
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
        {job.description ? (
          <div data-color-mode={markdownColorMode}>
            <div ref={descRef} className={descCollapsed ? 'line-clamp-8' : ''}>
              <MDEditor.Markdown
                key={`markdown-${markdownColorMode}-${job._id ?? id}`}
                source={job.description}
                className="bg-transparent!"
              />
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
          <p className="text-sm text-muted-foreground">No additional details yet.</p>
        )}
      </div>

      {/* Notes */}
      <NotesPanel entityType="job" entityId={job._id ?? id} />

      {editModalOpen && (
        <JobModal
          job={job}
          companies={companies}
          onSubmit={handleJobModalSubmit}
          onClose={() => setEditModalOpen(false)}
        />
      )}

      {confirmingDelete && (
        <ConfirmDialog
          title="Delete this job?"
          message={`"${job.title}" will be permanently deleted.`}
          confirmLabel="Delete job"
          pending={deleteJobMutation.isPending}
          onConfirm={handleDelete}
          onCancel={() => setConfirmingDelete(false)}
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
                  onClick={() => {
                    setIsEditingDescription(false)
                    setDescriptionError(null)
                  }}
                  variant="outline"
                  size="sm"
                  className="text-xs"
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  onClick={saveDescription}
                  disabled={updateJobMutation.isPending}
                  variant="glassPrimary"
                  size="sm"
                  className="text-xs"
                >
                  {updateJobMutation.isPending ? 'Saving…' : 'Save'}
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
    </div>
  )
}
