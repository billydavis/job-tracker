import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ExternalLink, Search } from 'lucide-react'
import ListPaginationBar from '../components/ListPaginationBar'
import PageHeader from '../components/layouts/PageHeader'
import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'
import { useCompaniesListQuery } from '../hooks/useCompanies'
import { getListPageSize, setListPageSize, type ListPageSize } from '../lib/listPageSize'
import type { CompanyFilters } from '../types'

export default function Companies() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [limit, setLimit] = useState(() => getListPageSize())

  const page = Math.max(1, parseInt(searchParams.get('page') ?? '1', 10) || 1)
  const search = searchParams.get('q') ?? ''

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

  const companiesIndexPath = useMemo(() => {
    const qs = searchParams.toString()
    return qs ? `/companies?${qs}` : '/companies'
  }, [searchParams])

  const openCompany = (companyId: string) => {
    navigate(`/companies/${companyId}`, { state: { companiesIndex: companiesIndexPath } })
  }

  const filters: CompanyFilters = { page, limit, search }
  const { data, isLoading: loading, isFetching, error } = useCompaniesListQuery(filters)

  const companies = data?.data ?? []
  const total = data?.total ?? 0
  const totalPages = data?.totalPages ?? 1
  const showFooter = total > 0

  const errObj = error as { error?: string; message?: string } | null
  const errorMessage =
    errObj?.error ?? errObj?.message ?? 'Failed to load companies'

  return (
    <div className="space-y-6">
      <PageHeader
        title="Companies"
        description="Review companies in your pipeline and open details for each target."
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
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name or website…"
              className="h-9 pl-9"
            />
          </div>
          {search && (
            <Button
              type="button"
              onClick={() => patchSearchParams((p) => { p.delete('q'); p.delete('page') }, true)}
              variant="outline"
              size="sm"
            >
              Clear
            </Button>
          )}
        </div>

      {loading && !data && (
        <div className="text-muted-foreground">Loading…</div>
      )}
      {error && (
        <div className="text-sm text-destructive bg-destructive/8 border border-destructive/30 rounded-lg px-4 py-3 mb-4">
          {errorMessage}
        </div>
      )}

      {!loading && !error && (
        <div className={isFetching ? 'opacity-60 pointer-events-none' : ''}>
          <div className={`bg-card shadow-sm border border-border border-t-0 divide-y divide-border ${showFooter ? 'rounded-none border-b-0' : 'rounded-b-xl rounded-t-none'}`}>
            {companies.length === 0 ? (
              <div className="px-6 py-14 text-center">
                <p className="font-medium text-muted-foreground">
                  {total === 0 && !search
                    ? 'No companies yet'
                    : 'No companies match your search'}
                </p>
                {total === 0 && !search && (
                  <p className="text-sm text-muted-foreground mt-1">
                    Add a company when you create or edit an application.
                  </p>
                )}
              </div>
            ) : (
              companies.map((c) => (
                <div
                  key={c._id}
                  className="flex items-start justify-between gap-4 px-6 py-4 hover:bg-accent transition-colors cursor-pointer"
                  role="link"
                  tabIndex={0}
                  onClick={() => c._id && openCompany(c._id)}
                  onKeyDown={(e) => {
                    if (!c._id) return
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      openCompany(c._id)
                    }
                  }}
                >
                  <div className="min-w-0 flex-1">
                    <Link
                      to={`/companies/${c._id}`}
                      state={{ companiesIndex: companiesIndexPath }}
                      onClick={(e) => e.stopPropagation()}
                      className="font-medium text-foreground truncate hover:text-primary transition-colors block"
                    >
                      {c.name}
                    </Link>
                    {c.website ? (
                      <a
                        href={c.website}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 text-sm text-primary hover:underline mt-0.5 break-all"
                      >
                        <span className="truncate">{c.website}</span>
                        <ExternalLink className="size-3.5 shrink-0" aria-hidden />
                      </a>
                    ) : (
                      <p className="text-sm text-muted-foreground mt-0.5">
                        No website
                      </p>
                    )}
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-sm text-muted-foreground">
                      {c.jobCount === undefined
                        ? '—'
                        : `${c.jobCount} application${c.jobCount === 1 ? '' : 's'}`}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
          <ListPaginationBar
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
            disabled={isFetching}
          />
        </div>
      )}
      </section>
    </div>
  )
}
