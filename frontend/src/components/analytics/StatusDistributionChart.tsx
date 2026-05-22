import { Treemap, Tooltip, ResponsiveContainer } from 'recharts'
import { useChartColors } from '../../hooks/useChartColors'
import type { JobStats } from '../../types'
import AnalyticsCard from './AnalyticsCard'


const STATUS_LABELS: Record<string, string> = {
  waiting: 'Waiting',
  applied: 'Applied',
  interview: 'Interview',
  offer: 'Offer',
  negotiation: 'Negotiation',
  rejected: 'Rejected',
  ghosted: 'Ghosted',
}

interface Props {
  data: JobStats['statusCounts'] | undefined
  isLoading: boolean
}

function StatusCell({ x, y, width, height, name, value, status, statusColors }: any) {
  const tooSmall = width < 40 || height < 30
  return (
    <g>
      <rect
        x={x} y={y} width={width} height={height}
        fill={statusColors?.[status] ?? 'var(--muted-foreground)'}
        rx={4}
      />
      {!tooSmall && (
        <>
          <text
            x={x + width / 2} y={y + height / 2 - 8}
            textAnchor="middle" dominantBaseline="middle"
            fill="white" fontSize={12} fontWeight={500}
            style={{ pointerEvents: 'none' }}
          >
            {name}
          </text>
          <text
            x={x + width / 2} y={y + height / 2 + 8}
            textAnchor="middle" dominantBaseline="middle"
            fill="rgba(255,255,255,0.75)" fontSize={11}
            style={{ pointerEvents: 'none' }}
          >
            {value}
          </text>
        </>
      )}
    </g>
  )
}

function CustomTooltip({ active, payload, colors }: any) {
  if (!active || !payload?.length) return null
  const { name, value } = payload[0].payload
  return (
    <div style={{
      backgroundColor: colors.cardBackground,
      border: `1px solid ${colors.cardBorder}`,
      borderRadius: '8px',
      padding: '8px 12px',
      color: colors.foreground,
      fontSize: '13px',
    }}>
      <p style={{ fontWeight: 500, marginBottom: '2px' }}>{name}</p>
      <p>{value} {value === 1 ? 'job' : 'jobs'}</p>
    </div>
  )
}

export default function StatusDistributionChart({ data, isLoading }: Props) {
  const colors = useChartColors()
  const chartData = (data ?? [])
    .filter(d => d.count > 0)
    .map(d => ({ name: STATUS_LABELS[d.status] ?? d.status, value: d.count, status: d.status }))

  return (
    <AnalyticsCard title="Applications by Status">
      {isLoading ? (
        <div className="h-64 rounded-lg bg-muted animate-pulse" />
      ) : chartData.length === 0 ? (
        <div className="h-64 flex items-center justify-center text-muted-foreground text-sm">
          No data yet
        </div>
      ) : (
        <ResponsiveContainer width="100%" height={260}>
          <Treemap
            data={chartData}
            dataKey="value"
            content={(props: any) => <StatusCell {...props} statusColors={colors.statusColors} />}
          >
            <Tooltip content={(props) => <CustomTooltip {...props} colors={colors} />} />
          </Treemap>
        </ResponsiveContainer>
      )}
    </AnalyticsCard>
  )
}
