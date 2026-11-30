import { Activity, CalendarDays, Search, UserRound } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { EmptyState, PageHeader } from '../../components/ui'
import { useApp } from '../../context/AppContext'
import type { ActivityType } from '../../types/domain'
import './activities.css'

const labels: Record<ActivityType, string> = {
  COURSE_CREATED: 'Course created',
  COURSE_UPDATED: 'Course updated',
  SYLLABUS_UPLOADED: 'Syllabus upload',
  RESCANNED: 'Rescan',
  DRAFT_SAVED: 'Draft saved',
  CLO_CONFIRMED: 'CLO confirmation',
  EXPORTED: 'Export',
}

const dateFormatter = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'Asia/Phnom_Penh' })
const timeFormatter = new Intl.DateTimeFormat('en-GB', { timeStyle: 'short', timeZone: 'Asia/Phnom_Penh' })

export default function ActivitiesPage() {
  const { activities } = useApp()
  const [mode, setMode] = useState<'user' | 'course'>('course')
  const [query, setQuery] = useState('')
  const [type, setType] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')

  const visible = useMemo(() => activities.filter((item) => {
    const target = mode === 'user' ? item.actor : `${item.courseCode} ${item.courseTitle}`
    const date = item.occurredAt.slice(0, 10)
    return (!query || target.toLowerCase().includes(query.toLowerCase()))
      && (!type || item.type === type)
      && (!from || date >= from)
      && (!to || date <= to)
  }), [activities, mode, query, type, from, to])

  return (
    <section className="page-stack activities-page">
      <PageHeader
        eyebrow="Read-only audit trail"
        title="Curriculum Activities & Audit Feed"
        description="Meaningful course, syllabus, extraction, draft, confirmation, and export activity in Cambodia time."
      />
      <div className="activity-filters panel">
        <div className="segmented" aria-label="Group activities">
          <button className={mode === 'user' ? 'active' : ''} onClick={() => setMode('user')}><UserRound />By user</button>
          <button className={mode === 'course' ? 'active' : ''} onClick={() => setMode('course')}><Activity />By course</button>
        </div>
        <label className="search-field">
          <Search />
          <span className="sr-only">Search activities</span>
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={mode === 'user' ? 'Search actor name' : 'Search course code or title'} />
        </label>
        <select value={type} onChange={(event) => setType(event.target.value)} aria-label="Activity type">
          <option value="">All activity types</option>
          {Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        <label className="date-field"><span>From</span><input type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></label>
        <label className="date-field"><span>To</span><input type="date" value={to} onChange={(event) => setTo(event.target.value)} /></label>
      </div>
      {visible.length ? (
        <div className="activity-feed panel">
          {visible.map((item) => (
            <article key={item.id}>
              <span className="activity-avatar">{item.actor.split(/\s+/).map((word) => word[0]).slice(0, 2).join('')}</span>
              <div className="activity-content">
                <div className="activity-line">
                  <strong>{item.actor}</strong><span>performed</span><b>{item.action}</b>
                  <em className={`activity-type type-${item.type.toLowerCase()}`}>{labels[item.type]}</em>
                </div>
                <Link to={`/course-workspace/${item.courseId}`}>{item.courseCode}: {item.courseTitle}</Link>
                <p>{item.period.academicYear} · Year {item.period.studyYear} · Term {item.period.term} · {item.details}</p>
              </div>
              <time dateTime={item.occurredAt}><CalendarDays />{dateFormatter.format(new Date(item.occurredAt))}<small>{timeFormatter.format(new Date(item.occurredAt))}</small></time>
            </article>
          ))}
        </div>
      ) : <EmptyState icon={<Activity />} title="No activity matches" description="Adjust the search, activity type, or date range." />}
    </section>
  )
}
