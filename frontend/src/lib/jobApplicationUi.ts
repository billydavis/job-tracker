import type { JobLocation, JobStatus } from '../types'

const LOCATION_KEYS = ['on-site', 'remote', 'hybrid'] as const satisfies readonly JobLocation[]

/** Outlined pill styles for the job list (border + text + light tint). */
export const LOCATION_LIST_BADGE_STYLES: Record<JobLocation, string> = {
  'on-site':
    'border-[oklch(0.62_0.14_200)] text-[oklch(0.32_0.16_200)] bg-[oklch(0.93_0.04_200)] dark:border-[oklch(0.54_0.12_200)] dark:text-[oklch(0.72_0.12_200)] dark:bg-[oklch(0.22_0.06_200)]',
  remote:
    'border-[oklch(0.60_0.16_148)] text-[oklch(0.32_0.18_148)] bg-[oklch(0.93_0.05_148)] dark:border-[oklch(0.54_0.14_148)] dark:text-[oklch(0.72_0.14_148)] dark:bg-[oklch(0.22_0.07_148)]',
  hybrid:
    'border-[oklch(0.58_0.16_270)] text-[oklch(0.34_0.18_270)] bg-[oklch(0.93_0.05_270)] dark:border-[oklch(0.52_0.14_270)] dark:text-[oklch(0.72_0.14_270)] dark:bg-[oklch(0.22_0.07_270)]',
}

const LOCATION_LIST_BADGE_FALLBACK =
  'border-[oklch(0.72_0.008_258)] text-[oklch(0.38_0.008_258)] bg-[oklch(0.93_0.005_258)] dark:border-[oklch(0.38_0.010_258)] dark:text-[oklch(0.62_0.010_258)] dark:bg-transparent'

const LOCATION_LIST_BADGE_BASE = 'text-xs rounded px-1.5 py-0.5 border shrink-0'

export function locationListBadgeClassName(location: string | undefined): string {
  if (!location) return LOCATION_LIST_BADGE_BASE
  const variant = (LOCATION_KEYS as readonly string[]).includes(location)
    ? LOCATION_LIST_BADGE_STYLES[location as JobLocation]
    : LOCATION_LIST_BADGE_FALLBACK
  return `${LOCATION_LIST_BADGE_BASE} ${variant}`
}

export const ALL_STATUSES: JobStatus[] = [
  'waiting',
  'applied',
  'interview',
  'offer',
  'negotiation',
  'rejected',
  'ghosted',
]

export const STATUS_STYLES: Record<JobStatus, string> = {
  waiting:
    'bg-[oklch(0.93_0.006_258)] text-[oklch(0.42_0.010_258)] border-[oklch(0.62_0.010_258)] dark:bg-[oklch(0.26_0.010_258)] dark:text-[oklch(0.68_0.010_258)] dark:border-[oklch(0.42_0.010_258)]',
  applied:
    'bg-[oklch(0.92_0.06_258)] text-[oklch(0.40_0.20_258)] border-[oklch(0.60_0.14_258)] dark:bg-[oklch(0.24_0.08_258)] dark:text-[oklch(0.72_0.18_258)] dark:border-[oklch(0.44_0.12_258)]',
  interview:
    'bg-[oklch(0.92_0.06_285)] text-[oklch(0.38_0.20_285)] border-[oklch(0.58_0.14_285)] dark:bg-[oklch(0.24_0.08_285)] dark:text-[oklch(0.70_0.18_285)] dark:border-[oklch(0.44_0.12_285)]',
  offer:
    'bg-[oklch(0.92_0.06_145)] text-[oklch(0.38_0.18_145)] border-[oklch(0.58_0.14_145)] dark:bg-[oklch(0.24_0.08_145)] dark:text-[oklch(0.70_0.18_145)] dark:border-[oklch(0.44_0.12_145)]',
  negotiation:
    'bg-[oklch(0.93_0.10_75)] text-[oklch(0.44_0.20_75)] border-[oklch(0.60_0.18_75)] dark:bg-[oklch(0.26_0.08_75)] dark:text-[oklch(0.76_0.18_75)] dark:border-[oklch(0.46_0.14_75)]',
  rejected:
    'bg-[oklch(0.93_0.05_25)] text-[oklch(0.44_0.22_25)] border-[oklch(0.60_0.16_25)] dark:bg-[oklch(0.26_0.06_25)] dark:text-[oklch(0.70_0.20_25)] dark:border-[oklch(0.44_0.12_25)]',
  ghosted:
    'bg-[oklch(0.91_0.003_258)] text-[oklch(0.50_0.006_258)] border-[oklch(0.62_0.005_258)] dark:bg-[oklch(0.24_0.004_258)] dark:text-[oklch(0.62_0.006_258)] dark:border-[oklch(0.42_0.006_258)]',
}

export function formatAppliedDate(dateApplied?: string) {
  if (!dateApplied) return 'Date applied not set'
  const timestamp = Date.parse(dateApplied)
  if (Number.isNaN(timestamp)) return 'Date applied not set'
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(timestamp))
}
