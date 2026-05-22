import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import type { JobStats } from '../../types'
import AnalyticsCard from './AnalyticsCard'
import { Button } from '../ui/button'

interface Props {
  data: JobStats['recentApplications'] | undefined
  isLoading: boolean
}

const fmt = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })

function formatDate(d: string) {
  const parsed = new Date(d)
  return isNaN(parsed.getTime()) ? d : fmt.format(parsed)
}

export default function RecentApplicationsWidget({ data, isLoading }: Props) {
  return (
    <AnalyticsCard
      title="Recent Applications"
      className="h-full md:col-span-2"
      titleRight={
        <Link
          to="/jobs"
          className="flex items-center gap-1 text-sm text-primary hover:underline"
        >
          View all <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      }
    >
        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex justify-between items-center">
                <div className="space-y-1.5">
                  <div className="h-4 w-32 bg-muted rounded animate-pulse" />
                  <div className="h-3 w-24 bg-muted rounded animate-pulse" />
                </div>
                <div className="h-3 w-20 bg-muted rounded animate-pulse" />
              </div>
            ))}
          </div>
        ) : !data || data.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 gap-3">
            <p className="text-muted-foreground text-sm">No applications yet.</p>
            <Button asChild size="sm">
              <Link to="/jobs">Add job application</Link>
            </Button>
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {data.map(app => (
              <li key={app.jobId}>
                <Link
                  to={`/jobs/${app.jobId}`}
                  className="flex items-center justify-between py-3 hover:bg-accent -mx-2 px-2 rounded-lg transition-colors"
                >
                  <div>
                    <p className="text-sm font-medium text-foreground">
                      {app.companyName ?? 'Unknown company'}
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">{app.title}</p>
                  </div>
                  <span className="text-xs text-muted-foreground shrink-0 ml-4">
                    {app.dateApplied ? formatDate(app.dateApplied) : '—'}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
    </AnalyticsCard>
  )
}
