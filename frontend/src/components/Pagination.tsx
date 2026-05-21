interface PaginationProps {
  page: number
  totalPages: number
  onPageChange: (page: number) => void
  disabled?: boolean
}

function getPageWindow(page: number, totalPages: number): (number | '…')[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1)
  }
  const pages = new Set<number>([1, totalPages, page - 1, page, page + 1].filter(p => p >= 1 && p <= totalPages))
  const sorted = Array.from(pages).sort((a, b) => a - b)
  const result: (number | '…')[] = []
  for (let i = 0; i < sorted.length; i++) {
    if (i > 0 && sorted[i] - sorted[i - 1] > 1) result.push('…')
    result.push(sorted[i])
  }
  return result
}

const base = 'text-sm px-3 py-1.5 rounded-lg border transition-colors disabled:opacity-40 disabled:cursor-not-allowed'
const inactive = `${base} border-border bg-card text-foreground hover:bg-accent`
const active = `${base} border-primary bg-primary text-primary-foreground cursor-default`

export default function Pagination({ page, totalPages, onPageChange, disabled }: PaginationProps) {
  const window = getPageWindow(page, totalPages)

  return (
    <div className="flex items-center gap-1.5">
      <button className={inactive} onClick={() => onPageChange(page - 1)} disabled={disabled || page <= 1}>
        Prev
      </button>

      {window.map((entry, i) =>
        entry === '…' ? (
          <span key={`ellipsis-${i}`} className="px-2 text-sm text-muted-foreground select-none">
            …
          </span>
        ) : (
          <button
            key={entry}
            className={entry === page ? active : inactive}
            onClick={() => entry !== page && onPageChange(entry)}
            disabled={disabled && entry !== page}
          >
            {entry}
          </button>
        )
      )}

      <button className={inactive} onClick={() => onPageChange(page + 1)} disabled={disabled || page >= totalPages}>
        Next
      </button>
    </div>
  )
}
