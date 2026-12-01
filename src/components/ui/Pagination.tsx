import { ChevronLeft, ChevronRight } from 'lucide-react'

interface PaginationProps {
  itemLabel?: string
  onPageChange: (page: number) => void
  page: number
  pageSize: number
  total: number
}

export default function Pagination({ onPageChange, page, pageSize, total, itemLabel = "courses" }: PaginationProps) {
  const pageCount = Math.max(1, Math.ceil(total / pageSize))
  if (pageCount <= 1) return null
  const first = (page - 1) * pageSize + 1
  const last = Math.min(page * pageSize, total)

  return (
    <nav className="ui-pagination" aria-label={`${itemLabel[0].toUpperCase()}${itemLabel.slice(1)} pages`}>
      <p>Showing <strong>{first}–{last}</strong> of <strong>{total}</strong> {itemLabel}</p>
      <div>
        <button type="button" onClick={() => onPageChange(page - 1)} disabled={page <= 1} aria-label="Previous page"><ChevronLeft />Previous</button>
        <span>Page <strong>{page}</strong> of <strong>{pageCount}</strong></span>
        <button type="button" onClick={() => onPageChange(page + 1)} disabled={page >= pageCount}>Next<ChevronRight /></button>
      </div>
    </nav>
  )
}
