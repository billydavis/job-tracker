import type { ReactNode } from 'react'
import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { Company, Job } from '../types'
import ListPaginationBar from './ListPaginationBar'
import {
  STATUS_STYLES,
  formatAppliedDate,
  locationListBadgeClassName,
} from '../lib/jobApplicationUi'
import { formatJobSalary } from '../lib/formatJobSalary'

export interface ApplicationJobListProps {
  jobs: Job[]
  companies: Company[]
  loading: boolean
  error?: { message?: string; error?: string } | null
  isFetching: boolean
  emptyMessage: string
  emptyHint?: ReactNode
  showEmptyHint?: boolean
  page: number
  totalPages: number
  total: number
  limit: number
  onPageChange: (page: number) => void
  /** Persisted list page size (Applications only). Omit on company detail (fixed limit). */
  onLimitChange?: (limit: number) => void
  /** When set, company line shows this text only (e.g. on company detail). Otherwise link to company from job. */
  companySubtitle?: string
  /** When true, render as attached to an external filter bar surface. */
  attachedToFilters?: boolean
  /**
   * When set (e.g. `/jobs?page=2&q=foo`), job navigation carries this in location.state
   * so job detail "back" restores the same list URL.
   */
  fromListPath?: string
  /**
   * When opening a job from company detail, preserve companies list URL so job → company → companies still restores pagination.
   */
  companiesIndexPath?: string
}

export default function ApplicationJobList({
  jobs,
  companies,
  loading,
  error,
  isFetching,
  emptyMessage,
  emptyHint,
  showEmptyHint,
  page,
  totalPages,
  total,
  limit,
  onPageChange,
  onLimitChange,
  companySubtitle,
  attachedToFilters = false,
  fromListPath,
  companiesIndexPath,
}: ApplicationJobListProps) {
  const navigate = useNavigate()
  const jobListLocationState = useMemo(() => {
    if (!fromListPath && !companiesIndexPath) return undefined
    const s: { fromList?: string; companiesIndex?: string } = {}
    if (fromListPath) s.fromList = fromListPath
    if (companiesIndexPath) s.companiesIndex = companiesIndexPath
    return s
  }, [fromListPath, companiesIndexPath])
  const companyName = (companyId?: string) =>
    companies.find((c) => c._id === companyId)?.name ?? companyId ?? '—'
  const showFooter = total > 0 && (totalPages > 1 || onLimitChange != null)

  const errObj = error ?? null
  const errorMessage = errObj?.error ?? errObj?.message ?? 'Failed to load applications'

  return (
    <>
      {loading && <div className="text-muted-foreground">Loading…</div>}
      {error && (
        <div className="text-sm text-destructive bg-destructive/8 border border-destructive/30 rounded-lg px-4 py-3 mb-4">
          {errorMessage}
        </div>
      )}

      {!loading && !error && (
        <div className={isFetching ? 'opacity-60 pointer-events-none' : ''}>
          <div
            className={`bg-card shadow-sm border border-border divide-y divide-border ${
              attachedToFilters
                ? showFooter
                  ? 'rounded-none border-t-0 border-b-0'
                  : 'rounded-b-xl rounded-t-none border-t-0'
                : showFooter
                  ? 'rounded-t-xl rounded-b-none border-b-0'
                  : 'rounded-xl'
            }`}
          >
            {jobs.length === 0 ? (
              <div className="px-6 py-14 text-center">
                <p className="font-medium text-muted-foreground">{emptyMessage}</p>
                {showEmptyHint && emptyHint}
              </div>
            ) : (
              jobs.map((j) => {
                const salaryLabel = formatJobSalary(j)
                return (
                <div
                  key={j._id}
                  className="px-6 py-4 hover:bg-accent transition-colors cursor-pointer"
                  role="link"
                  tabIndex={0}
                  onClick={() => {
                    if (!j._id) return
                    navigate(`/jobs/${j._id}`, jobListLocationState ? { state: jobListLocationState } : undefined)
                  }}
                  onKeyDown={(e) => {
                    if (!j._id) return
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      navigate(`/jobs/${j._id}`, jobListLocationState ? { state: jobListLocationState } : undefined)
                    }
                  }}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Link
                          to={`/jobs/${j._id}`}
                          state={jobListLocationState}
                          onClick={(e) => e.stopPropagation()}
                          className="font-medium text-foreground truncate hover:text-primary transition-colors block"
                        >
                          {j.title}
                        </Link>
                        {j.location && (
                          <span className={locationListBadgeClassName(j.location)}>
                            {j.location}
                          </span>
                        )}
                        {salaryLabel != null && (
                          <span className="text-xs font-medium text-muted-foreground">
                            {salaryLabel}
                          </span>
                        )}
                      </div>
                      {companySubtitle != null ? (
                        <p className="text-sm text-muted-foreground mt-0.5">
                          {companySubtitle}
                        </p>
                      ) : j.companyId ? (
                        <Link
                          to={`/companies/${j.companyId}`}
                          onClick={(e) => e.stopPropagation()}
                          className="text-sm text-muted-foreground mt-0.5 hover:text-primary transition-colors block"
                        >
                          {companyName(j.companyId)}
                        </Link>
                      ) : (
                        <p className="text-sm text-muted-foreground mt-0.5">
                          {companyName(j.companyId)}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <span className={`text-xs font-medium rounded px-1.5 py-0.5 border shrink-0 ${STATUS_STYLES[j.status]}`}>
                        {j.status.charAt(0).toUpperCase() + j.status.slice(1)}
                      </span>
                      <p className="text-xs text-muted-foreground">
                        Applied {formatAppliedDate(j.dateApplied)}
                      </p>
                    </div>
                  </div>
                </div>
              )})
            )}
          </div>
          <ListPaginationBar
            page={page}
            totalPages={totalPages}
            total={total}
            limit={limit}
            onPageChange={onPageChange}
            onLimitChange={onLimitChange}
            disabled={isFetching}
          />
        </div>
      )}
    </>
  )
}
