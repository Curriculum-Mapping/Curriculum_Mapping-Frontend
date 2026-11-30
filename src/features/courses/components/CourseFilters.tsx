import { RotateCcw, Search, SlidersHorizontal } from 'lucide-react'
import type { Filters } from '../../../utils/courses'
import { emptyFilters } from '../../../utils/courses'
import '../courses.css'

interface CourseFiltersProps {
  onChange: (filters: Filters) => void
  resultCount?: number
  showStatus?: boolean
  value: Filters
}

export default function CourseFilters({ value, onChange, resultCount, showStatus = true }: CourseFiltersProps) {
  const maxTerm = value.studyYear ? ({ '1': 2, '2': 3, '3': 2, '4': 1 }[value.studyYear] ?? 3) : 3
  const hasFilters = Object.values(value).some(Boolean)

  function set(key: keyof Filters, next: string) {
    const updated = { ...value, [key]: next }
    if (key === 'studyYear') {
      const nextMaxTerm = next ? ({ '1': 2, '2': 3, '3': 2, '4': 1 }[next] ?? 3) : 3
      if (Number(updated.term) > nextMaxTerm) updated.term = ''
    }
    onChange(updated)
  }

  return (
    <section className="course-filter-panel panel" aria-label="Course filters">
      <header>
        <div><SlidersHorizontal /><span><strong>Filter courses</strong><small>Refine the workspace directory</small></span></div>
        <div className="course-filter-panel__result">
          {resultCount !== undefined && <span>{resultCount} {resultCount === 1 ? 'course' : 'courses'}</span>}
          {hasFilters && <button type="button" onClick={() => onChange(emptyFilters)}><RotateCcw />Clear filters</button>}
        </div>
      </header>
      <div className="course-filter-grid">
        <label className="course-filter-search"><span>Search</span><div><Search /><input value={value.query} onChange={(event) => set('query', event.target.value)} placeholder="Course code or title" /></div></label>
        <label><span>Academic year</span><select value={value.academicYear} onChange={(event) => set('academicYear', event.target.value)}><option value="">All years</option><option>2026–2027</option><option>2025–2026</option></select></label>
        <label><span>Study year</span><select value={value.studyYear} onChange={(event) => set('studyYear', event.target.value)}><option value="">All years</option>{[1, 2, 3, 4].map((year) => <option value={year} key={year}>Year {year}</option>)}</select></label>
        <label><span>Term</span><select value={value.term} onChange={(event) => set('term', event.target.value)}><option value="">All terms</option>{Array.from({ length: maxTerm }, (_, index) => <option value={index + 1} key={index}>Term {index + 1}</option>)}</select></label>
        {showStatus && <label><span>Preparation status</span><select value={value.status} onChange={(event) => set('status', event.target.value)}><option value="">All statuses</option><option value="NO_SYLLABUS">No syllabus</option><option value="SYLLABUS_READY">Syllabus ready</option><option value="AWAITING_REVIEW">Awaiting review</option><option value="CONFIRMED">Confirmed</option></select></label>}
      </div>
    </section>
  )
}
