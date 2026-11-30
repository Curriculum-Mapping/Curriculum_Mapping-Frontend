import { coordinatorFixture, extractionFallback, lecturerFixture, newLecturerFixture, seedActivities, seedCourses } from '../mocks/data'
import type { ActivityRecord, Course, CourseInput, Profile, Theme } from '../types/domain'

const SESSION_KEY = 'cms_mock_session'
const DATA_KEY = 'cms_mock_data_v2'

interface Store { courses: Course[]; activities: ActivityRecord[]; profiles: Profile[] }

const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T
const wait = (ms = 180) => new Promise((resolve) => setTimeout(resolve, ms))

function readStore(): Store {
  const saved = localStorage.getItem(DATA_KEY)
  if (saved) return JSON.parse(saved) as Store
  const initial = { courses: clone(seedCourses), activities: clone(seedActivities), profiles: clone([coordinatorFixture, lecturerFixture, newLecturerFixture]) }
  localStorage.setItem(DATA_KEY, JSON.stringify(initial))
  return initial
}

function writeStore(store: Store) { localStorage.setItem(DATA_KEY, JSON.stringify(store)) }
function currentProfile(store = readStore()) {
  const id = localStorage.getItem(SESSION_KEY)
  return store.profiles.find((profile) => profile.id === id) ?? null
}

function record(store: Store, course: Course, type: ActivityRecord['type'], action: string, details: string) {
  const profile = currentProfile(store)
  store.activities.unshift({ id: crypto.randomUUID(), actor: profile?.displayName ?? 'Demo user', type, action, courseId: course.id, courseCode: course.code, courseTitle: course.title, period: course.period, details, occurredAt: new Date().toISOString() })
}

export const mockApi = {
  async session() { await wait(); return clone(currentProfile()) },
  async signIn(email: string, password: string) {
    await wait(350)
    if (!password.trim()) throw new Error('Enter your password to continue.')
    const store = readStore()
    const profile = store.profiles.find((item) => item.email.toLowerCase() === email.toLowerCase())
    if (!profile) throw new Error('Use one of the demo accounts shown below.')
    localStorage.setItem(SESSION_KEY, profile.id)
    return clone(profile)
  },
  async signOut() { await wait(100); localStorage.removeItem(SESSION_KEY) },
  async courses() { await wait(); return clone(readStore().courses) },
  async activities() { await wait(); return clone(readStore().activities) },
  async saveSelections(courseIds: string[]) {
    await wait(300)
    const store = readStore(); const profile = currentProfile(store)
    if (!profile) throw new Error('Your session has expired.')
    profile.courseIds = [...new Set(courseIds)]; profile.hasCompletedOnboarding = true
    writeStore(store); return clone(profile)
  },
  async saveTheme(theme: Theme) {
    await wait(220)
    const store = readStore(); const profile = currentProfile(store)
    if (!profile) throw new Error('Your session has expired.')
    profile.theme = theme; writeStore(store); return clone(profile)
  },
  async createCourse(input: CourseInput) {
    await wait(300)
    const store = readStore()
    if (store.courses.some((course) => course.code.toLowerCase() === input.code.toLowerCase() && course.period.academicYear === input.academicYear && course.period.studyYear === input.studyYear && course.period.term === input.term)) {
      throw new Error('That course already exists in this academic period.')
    }
    const course: Course = { id: crypto.randomUUID(), code: input.code.toUpperCase(), title: input.title, credits: input.credits, studyHours: input.studyHours, description: input.description || 'Course description pending.', period: { id: crypto.randomUUID(), academicYear: input.academicYear, studyYear: input.studyYear, term: input.term }, status: 'NO_SYLLABUS', confirmedOutcomes: [] }
    store.courses.push(course); record(store, course, 'COURSE_CREATED', 'Created course record', 'Created a new course offering in the catalog.'); writeStore(store)
    return clone(course)
  },
  async updateCourse(id: string, input: Pick<CourseInput, 'code' | 'title' | 'credits' | 'studyHours' | 'description'>) {
    await wait(250)
    const store = readStore(); const course = store.courses.find((item) => item.id === id)
    if (!course) throw new Error('Course not found.')
    Object.assign(course, input, { code: input.code.toUpperCase() }); record(store, course, 'COURSE_UPDATED', 'Updated course details', 'Changed saved course metadata.'); writeStore(store); return clone(course)
  },
  async upload(id: string, file: File) {
    await wait(500)
    const store = readStore(); const course = store.courses.find((item) => item.id === id)
    if (!course) throw new Error('Course not found.')
    course.syllabus = { id: crypto.randomUUID(), fileName: file.name, version: (course.syllabus?.version ?? 0) + 1, uploadedBy: currentProfile(store)?.displayName ?? 'Demo user', uploadedAt: new Date().toISOString(), type: file.name.toLowerCase().endsWith('.pdf') ? 'PDF' : 'DOCX' }
    course.status = 'SYLLABUS_READY'; course.draft = undefined
    record(store, course, 'SYLLABUS_UPLOADED', 'Uploaded new syllabus', `Stored ${file.name}.`); writeStore(store)
    return { course: clone(course), outcomes: clone(extractionFallback) }
  },
  async saveDraft(id: string, outcomes: string[]) {
    await wait(280)
    const store = readStore(); const course = store.courses.find((item) => item.id === id)
    if (!course?.syllabus) throw new Error('Upload a syllabus before saving a draft.')
    course.draft = { outcomes, revision: (course.draft?.revision ?? 0) + 1, savedAt: new Date().toISOString(), syllabusVersion: course.syllabus.version }; course.status = 'AWAITING_REVIEW'
    record(store, course, 'DRAFT_SAVED', 'Saved review draft', `Saved ${outcomes.length} editable CLO statements.`); writeStore(store); return clone(course)
  },
  async confirm(id: string, outcomes: string[]) {
    await wait(320)
    const store = readStore(); const course = store.courses.find((item) => item.id === id); const profile = currentProfile(store)
    if (!course?.syllabus) throw new Error('Upload a syllabus before confirming outcomes.')
    course.confirmedOutcomes = outcomes; course.draft = undefined; course.status = 'CONFIRMED'; course.confirmedBy = profile?.displayName; course.confirmedAt = new Date().toISOString()
    record(store, course, 'CLO_CONFIRMED', `Confirmed ${outcomes.length} learning outcomes`, 'Saved the reviewed CLO statements as the confirmed record.'); writeStore(store); return clone(course)
  },
  async rescan(id: string) {
    await wait(900)
    const store = readStore(); const course = store.courses.find((item) => item.id === id)
    if (!course?.syllabus) throw new Error('Upload a syllabus before rescanning.')
    record(store, course, 'RESCANNED', 'Triggered syllabus rescan', `Reprocessed ${course.syllabus.fileName}.`); writeStore(store)
    return clone(course.draft?.outcomes ?? (course.confirmedOutcomes.length ? course.confirmedOutcomes : extractionFallback))
  },
  async recordExport(id: string, format: string) {
    const store = readStore(); const course = store.courses.find((item) => item.id === id); if (!course) return
    record(store, course, 'EXPORTED', `Exported outcome records (${format})`, `Generated a ${format} download.`); writeStore(store)
  },
}
