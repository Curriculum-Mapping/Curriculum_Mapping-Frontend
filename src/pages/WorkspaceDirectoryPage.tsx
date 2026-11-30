import { FolderOpen, Settings2 } from 'lucide-react'
import { useState } from 'react'
import { Link, Navigate } from 'react-router'
import CourseCard from '../components/courses/CourseCard'
import CourseFilters from '../components/courses/CourseFilters'
import { useApp } from '../context/AppContext'
import { accessibleCourses, emptyFilters, filterCourses } from '../utils/courses'

export default function WorkspaceDirectoryPage() {
  const { profile, courses } = useApp(); const [filters, setFilters] = useState(emptyFilters)
  if (!profile) return null
  const accessible = accessibleCourses(profile, courses)
  const visible = filterCourses(accessible, filters)
  if (profile.role === 'LECTURER' && accessible.length === 1 && Object.values(filters).every((value) => !value)) return <Navigate to={`/course-workspace/${accessible[0].id}`} replace/>
  return <section className="page-stack"><header className="page-heading split"><div><span className="eyebrow blue">Academic directory</span><h1>Course Workspace Directory</h1><p>Choose an accessible course offering to view its syllabus and outcomes workspace.</p></div>{profile.role === 'LECTURER' && <Link className="button secondary" to="/manage-courses"><Settings2/>Manage my courses</Link>}</header><CourseFilters value={filters} onChange={setFilters}/>{visible.length ? <div className="course-grid">{visible.sort((a,b)=>a.title.localeCompare(b.title)).map((course) => <CourseCard key={course.id} course={course}/>)}</div> : <div className="empty-state"><FolderOpen/><h2>{accessible.length ? 'No courses match your filters' : 'No courses selected'}</h2><p>{accessible.length ? 'Try adjusting the search or academic period.' : 'Choose course offerings to add them to your workspace.'}</p>{!accessible.length && profile.role === 'LECTURER' && <Link className="button primary" to="/manage-courses">Manage my courses</Link>}</div>}</section>
}
