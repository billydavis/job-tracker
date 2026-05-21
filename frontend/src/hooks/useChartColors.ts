import { useEffect, useState } from 'react'

interface ChartColors {
  foreground: string
  mutedForeground: string
  cardBackground: string
  cardBorder: string
  statusColors: Record<string, string>
  locationColors: Record<string, string>
}

function read(): ChartColors {
  const s = getComputedStyle(document.documentElement)
  const v = (key: string) => s.getPropertyValue(key).trim()
  return {
    foreground: v('--foreground'),
    mutedForeground: v('--muted-foreground'),
    cardBackground: v('--card'),
    cardBorder: v('--border'),
    statusColors: {
      waiting: v('--status-waiting'),
      applied: v('--status-applied'),
      interview: v('--status-interview'),
      offer: v('--status-offer'),
      negotiation: v('--status-negotiation'),
      rejected: v('--status-rejected'),
      ghosted: v('--status-ghosted'),
    },
    locationColors: {
      'on-site': v('--location-on-site'),
      remote: v('--location-remote'),
      hybrid: v('--location-hybrid'),
    },
  }
}

export function useChartColors(): ChartColors {
  const [colors, setColors] = useState<ChartColors>(read)

  useEffect(() => {
    const observer = new MutationObserver(() => setColors(read()))
    observer.observe(document.documentElement, { attributeFilter: ['class'] })
    return () => observer.disconnect()
  }, [])

  return colors
}
