import { Search } from 'lucide-react'
import type { Filters } from '../../utils/courses'

export default function CourseFilters({ value, onChange, showStatus = true }: { value: Filters; onChange: (filters: Filters) => void; showStatus?: boolean }) {
  const maxTerm = value.studyYear ? ({ '1': 2, '2': 3, '3': 2, '4': 1 }[value.studyYear] ?? 3) : 3
  const set = (key: keyof Filters, next: string) => { const updated = { ...value, [key]: next }; if (key === 'studyYear' && Number(updated.term) > maxTerm) updated.term = ''; onChange(updated) }
  return <div className="filter-bar">
    <label className="search-field"><Search size={15}/><span className="sr-only">Search courses</span><input value={value.query} onChange={(e) => set('query', e.target.value)} placeholder="Search by course code or title"/></label>
    <select aria-label="Academic year" value={value.academicYear} onChange={(e) => set('academicYear', e.target.value)}><option value="">All academic years</option><option>2026–2027</option><option>2025–2026</option></select>
    <select aria-label="Study year" value={value.studyYear} onChange={(e) => set('studyYear', e.target.value)}><option value="">All study years</option>{[1,2,3,4].map((n) => <option value={n} key={n}>Year {n}</option>)}</select>
    <select aria-label="Term" value={value.term} onChange={(e) => set('term', e.target.value)}><option value="">All terms</option>{Array.from({ length: maxTerm }, (_, index) => <option value={index+1} key={index}>Term {index+1}</option>)}</select>
    {showStatus && <select aria-label="Status" value={value.status} onChange={(e) => set('status', e.target.value)}><option value="">All statuses</option><option value="NO_SYLLABUS">No syllabus</option><option value="SYLLABUS_READY">Syllabus ready</option><option value="AWAITING_REVIEW">Awaiting review</option><option value="CONFIRMED">Confirmed</option></select>}
  </div>
}
