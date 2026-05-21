import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { JobStats } from '../../types'
import AnalyticsCard from './AnalyticsCard'

interface Props {
  data: JobStats['weeklyApplied'] | undefined
  isLoading: boolean
  weekOffset: number
  onWeekChange: (offset: number) => void
}

function formatWeekRange(start: string, end: string): string {
  const fmt = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' })
  const fmtYear = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
  const s = new Date(start + 'T00:00:00')
  const e = new Date(end + 'T00:00:00')
  const sameYear = s.getFullYear() === e.getFullYear()
  return `${fmt.format(s)} – ${sameYear ? fmt.format(e) : fmtYear.format(e)}, ${s.getFullYear()}`
}

function deltaLabel(count: number, prev: number): { text: string; className: string } {
  const diff = count - prev
  if (diff === 0) return { text: 'Same as prior week', className: 'text-muted-foreground' }
  if (diff > 0) return { text: `+${diff} vs prior week`, className: 'text-[oklch(0.52_0.18_145)] dark:text-[oklch(0.68_0.18_145)]' }
  return { text: `${diff} vs prior week`, className: 'text-destructive' }
}

export default function WeeklyApplicationsWidget({ data, isLoading, weekOffset, onWeekChange }: Props) {
  const delta = data ? deltaLabel(data.count, data.previousCount) : null

  return (
    <AnalyticsCard
      title="Weekly Applications"
      className="md:col-span-2"
      titleRight={
        <div className="flex items-center gap-1">
          <button
            onClick={() => onWeekChange(weekOffset - 1)}
            className="p-1.5 rounded-lg text-muted-foreground hover:bg-accent transition-colors"
            aria-label="Previous week"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          {weekOffset < 0 && (
            <button
              onClick={() => onWeekChange(0)}
              className="px-2 py-1 text-xs rounded-lg border border-border text-muted-foreground hover:bg-accent transition-colors"
            >
              This week
            </button>
          )}
          <button
            onClick={() => onWeekChange(weekOffset + 1)}
            disabled={weekOffset >= 0}
            className="p-1.5 rounded-lg text-muted-foreground hover:bg-accent transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
            aria-label="Next week"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      }
    >
      {isLoading ? (
        <div className="space-y-2">
          <div className="h-4 w-40 bg-muted rounded animate-pulse" />
          <div className="h-12 w-20 bg-muted rounded animate-pulse" />
          <div className="h-4 w-32 bg-muted rounded animate-pulse" />
        </div>
      ) : data ? (
        <div className="space-y-1">
          <p className="text-sm text-muted-foreground">
            {formatWeekRange(data.weekStart, data.weekEnd)}
          </p>
          <p className="text-5xl font-bold text-foreground">
            {data.count}
            <span className="text-lg font-normal text-muted-foreground ml-2">
              {data.count === 1 ? 'application' : 'applications'}
            </span>
          </p>
          {delta && (
            <p className={`text-sm font-medium ${delta.className}`}>{delta.text}</p>
          )}
          <p className="text-xs text-muted-foreground pt-1">
            Prior week ({formatWeekRange(data.previousWeekStart, data.previousWeekEnd)}): {data.previousCount}
          </p>
        </div>
      ) : null}
    </AnalyticsCard>
  )
}
