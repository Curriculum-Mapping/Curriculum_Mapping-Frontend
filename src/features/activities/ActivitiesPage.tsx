import { Activity, CalendarDays, Search, UserRound } from 'lucide-react'
import { useCallback, useState } from 'react'
import { Link } from 'react-router'
import { EmptyState, PageHeader, Pagination } from '../../components/ui'
import { api } from '../../services/api'
import { useWorkspaceData } from '../../services/useWorkspaceData'
import type { ActivityType } from '../../types/domain'
import { courseDetailPath } from '../../utils/courses'
import './activities.css'

const labels: Record<ActivityType, string> = {
  COURSE_CREATED: 'Course created',
  COURSE_UPDATED: 'Course updated',
  COURSE_DELETED: 'Course deleted',
  SYLLABUS_UPLOADED: 'Syllabus upload',
  EXTRACTION_COMPLETED: 'Extraction completed',
  RESCAN_COMPLETED: 'Rescan completed',
  DRAFT_SAVED: 'Draft saved',
  CLOS_CONFIRMED: 'CLO confirmation',
  CLOS_CONFIRMATION_CANCELLED: 'CLO confirmation cancelled',
  CLOS_EXPORTED: 'Export',
}

const dateFormatter = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'Asia/Phnom_Penh' })
const timeFormatter = new Intl.DateTimeFormat('en-GB', { timeStyle: 'short', timeZone: 'Asia/Phnom_Penh' })

export default function ActivitiesPage() {
  const [mode, setMode] = useState<'user' | 'course'>('course')
  const [query, setQuery] = useState('')
  const [type, setType] = useState<ActivityType | ''>('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')

  const [page, setPage] = useState(1)
  const load = useCallback((signal: AbortSignal) => api.listActivities({
    page, pageSize: 20, searchBy: mode, q: query.trim() || undefined, actionType: type || undefined,
    from: from || undefined, to: to || undefined,
  }, signal), [page, mode, query, type, from, to])
  const { data, error, retry } = useWorkspaceData(load)

  return (
    <section className="page-stack activities-page">
      <PageHeader
        eyebrow="Read-only audit trail"
        title="Curriculum Activities & Audit Feed"
        description="Meaningful course, syllabus, extraction, draft, confirmation, and export activity in Cambodia time."
      />
      <div className="activity-filters panel">
        <div className="segmented" aria-label="Group activities">
          <button className={mode === 'user' ? 'active' : ''} onClick={() => { setMode('user'); setPage(1) }}><UserRound />By user</button>
          <button className={mode === 'course' ? 'active' : ''} onClick={() => { setMode('course'); setPage(1) }}><Activity />By course</button>
        </div>
        <label className="search-field">
          <Search />
          <span className="sr-only">Search activities</span>
          <input value={query} maxLength={191} onChange={(event) => { setQuery(event.target.value); setPage(1) }} placeholder={mode === 'user' ? 'Search name or email' : 'Search course code or title'} />
        </label>
        <select value={type} onChange={(event) => { setType(event.target.value as ActivityType | ''); setPage(1) }} aria-label="Activity type">
          <option value="">All activity types</option>
          {Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        <label className="date-field"><span>From</span><input type="date" value={from} onChange={(event) => { setFrom(event.target.value); setPage(1) }} /></label>
        <label className="date-field"><span>To</span><input type="date" value={to} onChange={(event) => { setTo(event.target.value); setPage(1) }} /></label>
      </div>
      {error ? <p role="alert">{error} <button type="button" onClick={retry}>Try again</button></p>
      : !data ? <p role="status">Loading activity…</p> : data.total ? (
        <><div className="activity-feed panel">
          {data.items.map((item) => (
            <article key={item.id}>
              <span className="activity-avatar">{item.actor.split(/\s+/).map((word) => word[0]).slice(0, 2).join('')}</span>
              <div className="activity-content">
                <div className="activity-line">
                  <strong title={item.actorEmail}>{item.actor}</strong>
                  <em className={`activity-type type-${item.type.toLowerCase()}`}>{labels[item.type]}</em>
                </div>
                {item.courseDeleted ? <strong>{item.courseCode}: {item.courseTitle}</strong>
                  : <Link to={courseDetailPath('/course-overview', item.courseId)}>{item.courseCode}: {item.courseTitle}</Link>}
                <p>{item.period.academicYear} · Year {item.period.studyYear} · Term {item.period.term}{item.details && ` · ${item.details}`}</p>
              </div>
              <time dateTime={item.occurredAt}><CalendarDays />{dateFormatter.format(new Date(item.occurredAt))}<small>{timeFormatter.format(new Date(item.occurredAt))}</small></time>
            </article>
          ))}
        </div><Pagination {...data} itemLabel="activities" onPageChange={setPage} /></>
      ) : <EmptyState icon={<Activity />} title="No activity matches" description="Adjust the search, activity type, or date range." />}
    </section>
  )
}
