import { coordinatorFixture, databaseLecturerFixture, extractionFallback, lecturerFixture, newLecturerFixture, seedActivities, seedCourses } from '../mocks/data'
import { academicPeriods } from '../mocks/academicPeriods'
import type { ActivityRecord, ActivityType, CloItem, Course, CourseInput, CourseMetadata, CourseSummary, ExtractionRun, ReviewInput, Theme } from '../types/domain'
import type { FixtureProfile } from '../mocks/data'
import { summarizeCourses } from '../utils/courses'
import { downloadConfirmedClos } from '../utils/downloads'
import { WorkspaceError } from './workspaceService'
import type { ActivityQuery, CourseQuery } from './workspaceService'

const SESSION_KEY = 'cms_mock_session'
const DATA_KEY = 'cms_mock_data_v2'
const syllabusFiles = new Map<string, File>()

interface Store {
  courses: Course[]
  activities: ActivityRecord[]
  profiles: FixtureProfile[]
  extractionKeys?: Record<string, string>
}

const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T
const wait = (ms = 180) => new Promise((resolve) => setTimeout(resolve, ms))
const itemsFrom = (outcomes: string[]): CloItem[] => outcomes.map((statement) => ({ statement, label: null, sourcePage: null }))

const legacyTypes: Record<string, ActivityType> = {
  RESCANNED: 'RESCAN_COMPLETED',
  CLO_CONFIRMED: 'CLOS_CONFIRMED',
  EXPORTED: 'CLOS_EXPORTED',
}

function currentVersion(course: Course) {
  return course.history?.find(({ syllabus }) => syllabus.id === course.syllabus?.id)
}

function syncCourse(course: Course) {
  const current = currentVersion(course)
  const confirmed = current?.confirmedSets[0]
  course.draft = current?.draft
  course.reviewRevision = current?.reviewRevision ?? 0
  course.latestConfirmedSet = confirmed
  course.latestExtraction = current?.extractionRuns[0]
  course.confirmedOutcomes = confirmed?.items.map(({ statement }) => statement) ?? []
  course.confirmedCloCount = course.confirmedOutcomes.length
  course.confirmedAt = confirmed?.confirmedAt
  const hasCandidates = current?.extractionRuns.some((run) => (run.result?.clos.length ?? 0) > 0)
  course.status = !current ? 'NO_SYLLABUS' : confirmed ? 'CONFIRMED' : current.draft || hasCandidates ? 'AWAITING_REVIEW' : 'SYLLABUS_READY'
}

function readStore(): Store {
  const saved = localStorage.getItem(DATA_KEY)
  const store: Store = saved ? JSON.parse(saved) : clone({
    courses: seedCourses,
    activities: seedActivities,
    profiles: [coordinatorFixture, lecturerFixture, newLecturerFixture, databaseLecturerFixture],
  })
  if (!store.profiles.some(({ id }) => id === databaseLecturerFixture.id)) store.profiles.push(clone(databaseLecturerFixture))
  for (const profile of store.profiles) {
    if (profile.role === 'PROGRAM_COORDINATOR') profile.hasCompletedOnboarding = null
  }
  for (const course of store.courses) {
    const period = academicPeriods.find((item) => item.academicYear === course.period.academicYear
      && item.studyYear === course.period.studyYear && item.term === course.period.term)
    if (period) course.period = period
    else course.period.academicYearId ??= course.period.academicYear.slice(0, 4)
    if (!course.history && course.syllabus) {
      const syllabus = course.syllabus
      syllabus.preparationStatus ??= syllabus.type === 'PDF' ? 'READY' : 'FAILED'
      const confirmedSets = course.confirmedOutcomes.length ? [{
        id: syllabus.id + '-confirmed-1', syllabusId: syllabus.id, versionNumber: 1,
        items: itemsFrom(course.confirmedOutcomes), sourceExtractionId: null, confirmedAt: course.confirmedAt ?? syllabus.uploadedAt,
      }] : []
      course.history = [{ syllabus, reviewRevision: course.draft?.revision ?? 0, draft: course.draft, confirmedSets, extractionRuns: [] }]
    }
    syncCourse(course)
  }
  for (const activity of store.activities) {
    activity.type = legacyTypes[activity.type] ?? activity.type
    activity.actorEmail ??= store.profiles.find(({ displayName }) => displayName === activity.actor)?.email
  }
  return store
}

function writeStore(store: Store) { localStorage.setItem(DATA_KEY, JSON.stringify(store)) }

function currentProfile(store = readStore()) {
  return store.profiles.find(({ id }) => id === localStorage.getItem(SESSION_KEY)) ?? null
}

function signedIn(store: Store) {
  const profile = currentProfile(store)
  if (!profile) throw new WorkspaceError('UNAUTHENTICATED', 'Your session expired. Sign in to continue.')
  return profile
}

function coordinator(store: Store) {
  const profile = signedIn(store)
  if (profile.role !== 'PROGRAM_COORDINATOR') throw new WorkspaceError('FORBIDDEN', 'This action requires a program coordinator.')
  return profile
}

function scopedCourses(store: Store) {
  const profile = signedIn(store)
  if (profile.role === 'LECTURER' && !profile.hasCompletedOnboarding) {
    throw new WorkspaceError('ONBOARDING_REQUIRED', 'Complete course setup to open your workspace.')
  }
  return store.courses.filter(({ id }) => profile.role === 'PROGRAM_COORDINATOR' || profile.courseIds.includes(id))
}

function syllabusFor(store: Store, syllabusId: string) {
  for (const course of scopedCourses(store)) {
    const version = course.history?.find(({ syllabus }) => syllabus.id === syllabusId)
    if (version) return { course, version }
  }
  throw new WorkspaceError('NOT_FOUND', 'Syllabus not found.')
}

function record(store: Store, course: Course, type: ActivityType, action: string, details: string, targetId = course.id) {
  const profile = signedIn(store)
  store.activities.unshift({
    id: crypto.randomUUID(), actor: profile.displayName, actorEmail: profile.email, action, type, targetId,
    courseId: course.id, courseCode: course.code, courseTitle: course.title, period: course.period, details, occurredAt: new Date().toISOString(),
  })
}

const numericCodes = new Intl.Collator('en', { numeric: true })

function compareCoursePeriod(a: Course, b: Course) {
  const aDigits = a.code.replace(/[^0-9]/g, '')
  const bDigits = b.code.replace(/[^0-9]/g, '')
  return a.period.studyYear - b.period.studyYear || a.period.term - b.period.term
    || Number(Boolean(bDigits)) - Number(Boolean(aDigits))
    || numericCodes.compare(aDigits, bDigits) || a.code.localeCompare(b.code) || a.id.localeCompare(b.id)
}

function filterCourses(store: Store, query: CourseQuery) {
  const q = query.q?.trim().toLowerCase() ?? ''
  return scopedCourses(store).filter(({ code, title, status, period }) =>
    (!q || code.toLowerCase().includes(q) || title.toLowerCase().includes(q))
    && (!query.academicPeriodId || period.id === query.academicPeriodId)
    && (!query.academicYearId || period.academicYearId === query.academicYearId)
    && (!query.studyYear || period.studyYear === query.studyYear)
    && (!query.term || period.term === query.term)
    && (!query.status || status === query.status),
  ).sort(query.sort === 'studyYear' ? compareCoursePeriod : (a, b) =>
    a.title.localeCompare(b.title) || a.code.localeCompare(b.code) || a.id.localeCompare(b.id))
}

function pageOf<T>(items: T[], page: number, pageSize: number) {
  return { items: items.slice((page - 1) * pageSize, page * pageSize), total: items.length, page, pageSize }
}

function courseSummary(course: Course): CourseSummary {
  const { id, code, title, credits, studyHours, description, period, status, updatedAt, confirmedCloCount = 0 } = course
  return { id, code, title, credits, studyHours, description, period, status, updatedAt, confirmedCloCount }
}

function courseMetadata(input: CourseMetadata) {
  const code = input.code.trim().replace(/\s+/g, ' ').toUpperCase()
  const title = input.title.trim()
  if (!code || code.length > 32 || !title || title.length > 191 || input.credits < 1 || input.credits > 10
    || !Number.isInteger(input.credits * 2) || !Number.isInteger(input.studyHours) || input.studyHours < 1
    || input.studyHours > 300 || (input.description?.length ?? 0) > 10000) {
    throw new WorkspaceError('INVALID_INPUT', 'Provide a valid course code, title, credits, study hours, and academic period.')
  }
  return { code, title, credits: input.credits, studyHours: input.studyHours, description: input.description?.trim() || null }
}

function uniqueCourse(store: Store, code: string, excludeId?: string) {
  if (store.courses.some((course) => course.code === code && course.id !== excludeId)) {
    throw new WorkspaceError('COURSE_EXISTS', 'A course with this code already exists. Enter a unique course code.')
  }
}

const cambodiaDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Phnom_Penh', dateStyle: 'short' })

export const mockApi = {
  async session() { await wait(); return clone(currentProfile()) },
  async signIn(email: string, password: string) {
    await wait(350)
    const profile = readStore().profiles.find((item) => item.email.toLowerCase() === email.trim().toLowerCase())
    if (!profile || !password.trim()) throw new WorkspaceError('INVALID_CREDENTIALS', 'Use a demo account and enter a password.')
    localStorage.setItem(SESSION_KEY, profile.id)
    return clone(profile)
  },
  async signOut() { await wait(100); syllabusFiles.clear(); localStorage.removeItem(SESSION_KEY) },
  async academicPeriods() { return clone(academicPeriods) },
  async listCourses({ page, pageSize, ...query }: CourseQuery & { page: number; pageSize: number }) {
    const result = pageOf(filterCourses(readStore(), query), page, pageSize)
    return clone({ ...result, items: result.items.map(courseSummary) })
  },
  async overview(query: CourseQuery) {
    const store = readStore()
    coordinator(store)
    return summarizeCourses(filterCourses(store, query).map(courseSummary))
  },
  async courseDetail(courseId: string) {
    const course = scopedCourses(readStore()).find(({ id }) => id === courseId)
    if (!course) throw new WorkspaceError('NOT_FOUND', 'Course not found.')
    return clone(course)
  },
  async courseHistory(courseId: string) {
    const course = scopedCourses(readStore()).find(({ id }) => id === courseId)
    if (!course) throw new WorkspaceError('NOT_FOUND', 'Course not found.')
    return clone((course.history ?? []).map((version) => ({
      ...version,
      confirmedSets: version.confirmedSets.map(({ id, versionNumber, items }) => ({ id, versionNumber, confirmedCloCount: items.length })),
      extractionRuns: version.extractionRuns.map(({ id, status, createdAt }) => ({ id, status, createdAt })),
    })))
  },
  async listActivities({ page, pageSize, searchBy, q, actionType, from, to }: ActivityQuery) {
    const store = readStore()
    coordinator(store)
    if (from && to && from > to) throw new WorkspaceError('INVALID_INPUT', 'From must be on or before To.')
    const search = q?.trim().toLowerCase()
    const items = store.activities.filter((item) => {
      const fields = searchBy === 'user' ? [item.actor, item.actorEmail] : [item.courseCode, item.courseTitle]
      const date = cambodiaDate.format(new Date(item.occurredAt))
      return (!search || fields.some((field) => field?.toLowerCase().includes(search)))
        && (!actionType || item.type === actionType) && (!from || date >= from) && (!to || date <= to)
    }).sort((a, b) => Date.parse(b.occurredAt) - Date.parse(a.occurredAt) || b.id.localeCompare(a.id))
    return clone(pageOf(items, page, pageSize))
  },
  async saveTheme(theme: Theme) {
    await wait(200)
    const store = readStore()
    signedIn(store).theme = theme
    writeStore(store)
    return { theme }
  },
  async createCourse(input: CourseInput) {
    await wait(250)
    const store = readStore()
    coordinator(store)
    const period = academicPeriods.find(({ id }) => id === input.academicPeriodId)
    if (!period) throw new WorkspaceError('INVALID_INPUT', 'Choose an available academic period.')
    const metadata = courseMetadata(input)
    uniqueCourse(store, metadata.code)
    const course: Course = { ...metadata, id: crypto.randomUUID(), period, status: 'NO_SYLLABUS', confirmedOutcomes: [] }
    record(store, course, 'COURSE_CREATED', 'Created course record', 'Created a course offering.')
    store.courses.push(course)
    writeStore(store)
    return clone(courseSummary(course))
  },
  async updateCourse(id: string, input: Partial<CourseMetadata>) {
    await wait(200)
    const store = readStore()
    coordinator(store)
    const course = store.courses.find((item) => item.id === id)
    if (!course) throw new WorkspaceError('NOT_FOUND', 'Course not found.')
    if (!Object.keys(input).length) throw new WorkspaceError('INVALID_INPUT', 'Provide at least one course field.')
    const metadata = courseMetadata({ ...course, ...input })
    uniqueCourse(store, metadata.code, id)
    Object.assign(course, metadata)
    record(store, course, 'COURSE_UPDATED', 'Updated course details', 'Changed course metadata.')
    writeStore(store)
    return clone(courseSummary(course))
  },
  async upload(id: string, file: File) {
    await wait(300)
    const store = readStore()
    const course = scopedCourses(store).find((item) => item.id === id)
    if (!course) throw new WorkspaceError('NOT_FOUND', 'Course not found.')
    if (!file.size || !/\.(pdf|docx)$/i.test(file.name)) throw new WorkspaceError('INVALID_DOCUMENT', 'Choose a nonempty PDF or DOCX file.')
    const pdf = /\.pdf$/i.test(file.name)
    const syllabus = {
      id: crypto.randomUUID(), fileName: file.name, version: (course.syllabus?.version ?? 0) + 1,
      uploadedBy: signedIn(store).displayName, uploadedAt: new Date().toISOString(),
      type: pdf ? 'PDF' as const : 'DOCX' as const, preparationStatus: pdf ? 'READY' as const : 'PENDING' as const,
    }
    course.syllabus = syllabus
    course.history = [{ syllabus, reviewRevision: 0, confirmedSets: [], extractionRuns: [] }, ...(course.history ?? [])]
    syncCourse(course)
    record(store, course, 'SYLLABUS_UPLOADED', 'Uploaded syllabus', 'Added ' + file.name, syllabus.id)
    writeStore(store)
    syllabusFiles.set(syllabus.id, file)
    return clone(syllabus)
  },
  async queueExtraction(syllabusId: string, idempotencyKey: string) {
    const store = readStore()
    const { course, version } = syllabusFor(store, syllabusId)
    const key = syllabusId + ':' + signedIn(store).id + ':' + idempotencyKey
    const extractionKeys = store.extractionKeys ??= {}
    const existingId = extractionKeys[key]
    const existing = version.extractionRuns.find(({ id }) => id === existingId)
    if (existing) return { id: existing.id, status: existing.status }
    if (version.extractionRuns.some(({ status }) => status === 'QUEUED' || status === 'PROCESSING')) {
      throw new WorkspaceError('EXTRACTION_IN_PROGRESS', 'This syllabus already has a scan in progress.')
    }
    const run: ExtractionRun = { id: crypto.randomUUID(), syllabusId, status: 'QUEUED', createdAt: new Date().toISOString() }
    if (version.syllabus.preparationStatus === 'FAILED') version.syllabus.preparationStatus = 'PENDING'
    version.extractionRuns.unshift(run)
    extractionKeys[key] = run.id
    syncCourse(course)
    writeStore(store)
    return { id: run.id, status: run.status }
  },
  async syllabusFile(syllabusId: string, variant: 'preview' | 'original') {
    const { version } = syllabusFor(readStore(), syllabusId)
    if (variant === 'preview' && version.syllabus.preparationStatus !== 'READY') return null
    return syllabusFiles.get(syllabusId) ?? null
  },
  async extraction(extractionId: string) {
    const store = readStore()
    for (const course of scopedCourses(store)) {
      for (const version of course.history ?? []) {
        const run = version.extractionRuns.find(({ id }) => id === extractionId)
        if (!run) continue
        if (run.status === 'QUEUED' || run.status === 'PROCESSING') {
          if (Date.now() - Date.parse(run.createdAt) >= 700) {
            if (version.syllabus.type === 'DOCX') {
              run.status = 'FAILED'
              run.failure = { code: 'PREPARATION_FAILED', message: 'This demo does not convert DOCX to PDF. Download the original or use a PDF.' }
              version.syllabus.preparationStatus = 'FAILED'
            } else {
              run.status = 'SUCCEEDED'
              run.result = { clos: itemsFrom(extractionFallback), warnings: ['Demo outcomes are provided as samples.'],
                suggestedCourseTitle: null, suggestedCourseDescription: null }
              record(store, course, version.extractionRuns.length > 1 ? 'RESCAN_COMPLETED' : 'EXTRACTION_COMPLETED',
                'Loaded sample outcomes', 'Loaded demo outcomes for ' + version.syllabus.fileName, run.id)
            }
            if (course.syllabus?.id === version.syllabus.id) course.syllabus = version.syllabus
          } else run.status = 'PROCESSING'
          syncCourse(course)
          writeStore(store)
        }
        return clone({ ...run, preparationStatus: version.syllabus.preparationStatus })
      }
    }
    throw new WorkspaceError('NOT_FOUND', 'Extraction not found.')
  },
  async saveReview(syllabusId: string, input: ReviewInput, confirm: boolean) {
    await wait(250)
    const store = readStore()
    const { course, version } = syllabusFor(store, syllabusId)
    if (confirm && course.syllabus?.id !== syllabusId) throw new WorkspaceError('SYLLABUS_SUPERSEDED', 'A newer syllabus is current.')
    if (version.reviewRevision !== input.expectedRevision) throw new WorkspaceError('REVIEW_CONFLICT', 'The review changed. Reload the saved review and try again.')
    const sourceExtractionId = input.sourceExtractionId
    if (sourceExtractionId && !version.extractionRuns.some(({ id, status }) => id === sourceExtractionId && status === 'SUCCEEDED')) {
      throw new WorkspaceError('INVALID_INPUT', 'Choose a successful extraction for this syllabus.')
    }
    const items = confirm ? input.items.filter(({ statement }) => statement.trim()) : input.items
    if ((confirm && !items.length) || items.length > 200 || items.some(({ statement, label, sourcePage }) =>
      statement.length > 4000 || (label?.length ?? 0) > 191 || (sourcePage != null && (!Number.isInteger(sourcePage) || sourcePage < 1 || sourcePage > 500)),
    )) throw new WorkspaceError('INVALID_INPUT', 'Check the outcome statements, labels, and page numbers.')
    version.reviewRevision++
    const now = new Date().toISOString()
    if (confirm) {
      const set = { id: crypto.randomUUID(), syllabusId, versionNumber: (version.confirmedSets[0]?.versionNumber ?? 0) + 1,
        sourceExtractionId, items, confirmedAt: now }
      version.confirmedSets.unshift(set)
      version.draft = undefined
      record(store, course, 'CLOS_CONFIRMED', 'Confirmed learning outcomes', 'Saved the reviewed outcome set.', set.id)
    } else {
      version.draft = { outcomes: items.map(({ statement }) => statement), items, sourceExtractionId,
        revision: version.reviewRevision, savedAt: now, syllabusVersion: version.syllabus.version }
      record(store, course, 'DRAFT_SAVED', 'Saved review draft', 'Saved the current review.', syllabusId)
    }
    syncCourse(course)
    writeStore(store)
    return { revision: version.reviewRevision }
  },
  async exportConfirmed(confirmedSetId: string, format: 'csv' | 'json') {
    const store = readStore()
    for (const course of scopedCourses(store)) {
      for (const { syllabus, confirmedSets } of course.history ?? []) {
        const set = confirmedSets.find(({ id }) => id === confirmedSetId)
        if (!set) continue
        downloadConfirmedClos(course, syllabus, set, format)
        record(store, course, 'CLOS_EXPORTED', 'Exported confirmed outcomes', format.toUpperCase() + ' download.', set.id)
        writeStore(store)
        return
      }
    }
    throw new WorkspaceError('NOT_FOUND', 'Confirmed outcome set not found.')
  },
}
