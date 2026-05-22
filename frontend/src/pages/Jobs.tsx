import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Search } from 'lucide-react'
import type { JobFormData, JobFilters, JobStatus } from '../types'
import { useJobsQuery, useCreateJobMutation } from '../hooks/useJobs'
import { useCompaniesQuery } from '../hooks/useCompanies'
import JobModal from '../components/JobModal'
import { jobFormToApiPayload } from '../lib/jobFormPayload'
import ApplicationJobList from '../components/ApplicationJobList'
import PageHeader from '../components/layouts/PageHeader'
import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select'
import { ALL_STATUSES } from '../lib/jobApplicationUi'
import { getListPageSize, setListPageSize, type ListPageSize } from '../lib/listPageSize'

export default function Jobs() {
  const [modalOpen, setModalOpen] = useState(false)
  const [searchParams, setSearchParams] = useSearchParams()
  const [limit, setLimit] = useState(() => getListPageSize())

  const page = Math.max(1, parseInt(searchParams.get('page') ?? '1', 10) || 1)
  const search = searchParams.get('q') ?? ''
  const filterStatus = (searchParams.get('status') ?? '') as JobStatus | ''

  const patchSearchParams = (mutate: (p: URLSearchParams) => void, replace = false) => {
    const next = new URLSearchParams(searchParams)
    mutate(next)
    setSearchParams(next, { replace })
  }

  const setPage = (n: number) => {
    patchSearchParams((p) => {
      if (n <= 1) p.delete('page')
      else p.set('page', String(n))
    })
  }

  const setSearchQuery = (q: string) => {
    patchSearchParams((p) => {
      const t = q.trim()
      if (t) p.set('q', t)
      else p.delete('q')
      p.delete('page')
    }, true)
  }

  const setFilterStatus = (st: JobStatus | '') => {
    patchSearchParams((p) => {
      if (st) p.set('status', st)
      else p.delete('status')
      p.delete('page')
    }, true)
  }

  const fromListPath = useMemo(() => {
    const qs = searchParams.toString()
    return qs ? `/jobs?${qs}` : '/jobs'
  }, [searchParams])

  const filters: JobFilters = { page, limit, search, status: filterStatus }
  const { data, isLoading: loading, isFetching, error } = useJobsQuery(filters)
  const jobs       = data?.data ?? []
  const total      = data?.total ?? 0
  const totalPages = data?.totalPages ?? 1

  const { data: companies = [] } = useCompaniesQuery()
  const createJobMutation = useCreateJobMutation()

  async function handleModalSubmit(form: JobFormData) {
    const payload = jobFormToApiPayload(form, { isEdit: false })
    await createJobMutation.mutateAsync(payload)
  }

  function openCreate() { setModalOpen(true) }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Applications"
        description="Manage your pipeline, update statuses, and keep your search moving."
        actions={
          <Button
            type="button"
            onClick={openCreate}
            variant="glassPrimary"
          >
            + Add Application
          </Button>
        }
      />

      <section className="space-y-0">
        <div className="bg-card rounded-t-xl rounded-b-none border border-border border-b-0 px-4 py-3 flex flex-wrap gap-2">
          <div className="relative min-w-52">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              type="search"
              value={search}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search title…"
              className="h-9 pl-9"
            />
          </div>
          <Select
            value={filterStatus === '' ? 'all' : filterStatus}
            onValueChange={(value) => setFilterStatus(value === 'all' ? '' : (value as JobStatus))}
          >
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="All statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {ALL_STATUSES.map((s) => (
                <SelectItem key={s} value={s}>
                  {s.charAt(0).toUpperCase() + s.slice(1)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {(filterStatus || search) && (
            <Button
              type="button"
              onClick={() => {
                patchSearchParams((p) => {
                  p.delete('q')
                  p.delete('status')
                  p.delete('page')
                }, true)
              }}
              variant="outline"
              size="sm"
            >
              Clear
            </Button>
          )}
        </div>

        <ApplicationJobList
          jobs={jobs}
          companies={companies}
          loading={loading}
          error={error as { error?: string; message?: string } | null}
          isFetching={isFetching}
          emptyMessage={total === 0 && !search && !filterStatus ? 'No applications yet' : 'No applications match your filters'}
          emptyHint={(
            <p className="text-sm text-muted-foreground mt-1">
              Click <strong>+ Add job</strong> to get started.
            </p>
          )}
          showEmptyHint={total === 0 && !search && !filterStatus}
          page={page}
          totalPages={totalPages}
          total={total}
          limit={limit}
          onPageChange={setPage}
          onLimitChange={(n) => {
            setListPageSize(n as ListPageSize)
            setLimit(n)
            patchSearchParams((p) => {
              p.delete('page')
            }, true)
          }}
          attachedToFilters
          fromListPath={fromListPath}
        />
      </section>

      {modalOpen && (
        <JobModal
          companies={companies}
          onSubmit={handleModalSubmit}
          onClose={() => setModalOpen(false)}
        />
      )}
    </div>
  )
}
