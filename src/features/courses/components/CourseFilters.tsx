import { RotateCcw, Search, SlidersHorizontal } from 'lucide-react'
import { useApp } from '../../../context/AppContext'
import type { Filters } from '../../../utils/courses'
import { emptyFilters, statusLabels } from '../../../utils/courses'
import '../courses.css'

interface CourseFiltersProps {
  onChange: (filters: Filters) => void
  resultCount?: number
  showStatus?: boolean
  value: Filters
  lecturers?: Array<{ id: string; displayName: string }>
}

export default function CourseFilters({ value, onChange, resultCount, showStatus = true, lecturers }: CourseFiltersProps) {
  const { periods } = useApp()
  const years = new Map(periods.map((period) => [period.academicYearId, period.academicYear]))
  const yearPeriods = periods.filter((period) => !value.academicYearId || period.academicYearId === value.academicYearId)
  const studyYears = [...new Set(yearPeriods.map(({ studyYear }) => studyYear))].sort((a, b) => a - b)
  const terms = [...new Set(yearPeriods.filter((period) => !value.studyYear || period.studyYear === Number(value.studyYear)).map(({ term }) => term))].sort((a, b) => a - b)
  const hasFilters = Object.values(value).some(Boolean)

  function set<K extends keyof Filters>(key: K, next: Filters[K]) {
    const updated = { ...value, [key]: next }
    if (key === 'studyYear' || key === 'academicYearId') {
      const available = periods.filter((period) => !updated.academicYearId || period.academicYearId === updated.academicYearId)
      if (updated.studyYear && !available.some((period) => period.studyYear === Number(updated.studyYear))) updated.studyYear = ''
      if (updated.term && !available.some((period) => (!updated.studyYear || period.studyYear === Number(updated.studyYear)) && period.term === Number(updated.term))) updated.term = ''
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
      <div className={`course-filter-grid${lecturers?.length ? ' course-filter-grid--lecturers' : ''}`}>
        <label className="course-filter-search"><span>Search</span><div><Search /><input value={value.query} onChange={(event) => set('query', event.target.value)} placeholder="Course code or title" /></div></label>
        <label><span>Academic year</span><select value={value.academicYearId} onChange={(event) => set('academicYearId', event.target.value)}><option value="">All years</option>{Array.from(years, ([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
        <label><span>Study year</span><select value={value.studyYear} onChange={(event) => set('studyYear', event.target.value)}><option value="">All years</option>{studyYears.map((year) => <option value={year} key={year}>Year {year}</option>)}</select></label>
        <label><span>Term</span><select value={value.term} onChange={(event) => set('term', event.target.value)}><option value="">All terms</option>{terms.map((term) => <option value={term} key={term}>Term {term}</option>)}</select></label>
        {showStatus && <label><span>Course status</span><select value={value.status} onChange={(event) => set('status', event.target.value as Filters['status'])}>
          <option value="">All statuses</option>{Object.entries(statusLabels).map(([status, label]) => <option key={status} value={status}>{label}</option>)}
        </select></label>}
        {Boolean(lecturers?.length) && <label><span>Lecturer</span><select value={value.lecturerId ?? ''}
          onChange={(event) => set('lecturerId', event.target.value)}><option value="">All lecturers</option>
          {lecturers?.map(({ id, displayName }) => <option key={id} value={id}>{displayName}</option>)}
        </select></label>}
      </div>
    </section>
  )
}
