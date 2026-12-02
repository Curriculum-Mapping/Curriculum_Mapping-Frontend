import { ChevronRight, Search } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import type { CourseSummary } from '../../types/domain'
import { periodLabel, statusLabels } from '../../utils/courses'
import { Notice } from '../extractor/controls'

const pageSize = 8

export default function MapperDirectory({ courses, error, retry, selectedId, disabled, onSelect }: {
  courses?: CourseSummary[]
  error?: string
  retry: () => void
  selectedId?: string
  disabled: boolean
  onSelect: (id: string) => void
}) {
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(pageSize)
  const term = query.trim().toLowerCase()
  const visible = courses?.filter((course) =>
    `${course.code} ${course.title} ${periodLabel(course)}`.toLowerCase().includes(term))

  return <section className="extractor-panel mapper-directory-courses" aria-labelledby="mapper-directory-title">
      <header className="mapper-toolbar mapper-directory-header">
        <div><h2 id="mapper-directory-title">Course offerings</h2>
          {courses && <p className="mapper-muted">{courses.length} {courses.length === 1 ? 'offering' : 'offerings'}</p>}</div>
        {Boolean(courses?.length) && <label className="mapper-pc-search mapper-directory-search">
          <Search size={17} aria-hidden="true" />
          <span className="mapper-sr-only">Search course offerings</span>
          <input type="search" placeholder="Search by code, title, or year" value={query}
            onChange={(event) => { setQuery(event.target.value); setLimit(pageSize) }} />
        </label>}
      </header>
      {error ? <div className="mapper-directory-message"><Notice kind="error">{error}{' '}
        <button type="button" className="extractor-text-button" onClick={retry}>Retry courses</button></Notice></div>
        : !visible ? <p className="mapper-directory-message mapper-muted" role="status">Loading course offerings…</p>
          : visible.length === 0 ? <div className="mapper-directory-message mapper-stack">
            <p>{term ? 'No course offerings match your search.' : 'No course offerings are available.'}</p>
            {term ? <button type="button" className="extractor-button" onClick={() => setQuery('')}>Clear search</button>
              : <Link className="extractor-button" to="/course-overview">Open Courses Overview</Link>}
          </div> : <>
            <ul className="mapper-directory-list">{visible.slice(0, limit).map((course) =>
              <li key={course.id}>
                <button type="button" className="mapper-directory-link" disabled={disabled}
                  aria-current={course.id === selectedId ? 'true' : undefined} onClick={() => onSelect(course.id)}>
                  <span className="mapper-directory-code">{course.code}</span>
                  <span className="mapper-directory-course-name"><strong>{course.title}</strong><small>{periodLabel(course)}</small></span>
                  <span className="mapper-directory-course-end">
                    {course.status && <span className={`mapper-tag ${course.status === 'CONFIRMED' ? 'mapper-tag--covered' : 'mapper-tag--neutral'}`}>
                      {course.status === 'CONFIRMED' ? 'CLOs confirmed' : statusLabels[course.status]}
                    </span>}
                    <ChevronRight size={17} aria-hidden="true" />
                  </span>
                </button>
              </li>)}</ul>
            {limit < visible.length && <footer className="mapper-directory-footer">
              <button type="button" className="extractor-button" onClick={() => setLimit((shown) => shown + pageSize)}>Show more courses</button>
            </footer>}
          </>}
    </section>
}
