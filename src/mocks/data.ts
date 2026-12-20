import type { ActivityRecord, Course, Profile } from '../types/domain'
export type FixtureProfile = Profile & { courseIds: string[] }

export const coordinatorFixture: FixtureProfile = {
  id: 'user-coordinator', displayName: 'Vitou Porleak', email: 'coordinator@cadt.edu.kh',
  role: 'PROGRAM_COORDINATOR', program: { id: 'idt', code: 'IDT', name: 'Institute of Digital Technology' },
  theme: 'light', hasCompletedOnboarding: null, courseIds: [],
}

export const lecturerFixture: FixtureProfile = {
  id: 'user-lecturer', displayName: 'Dara Vann', email: 'lecturer@cadt.edu.kh',
  role: 'LECTURER', program: { id: 'idt', code: 'IDT', name: 'Institute of Digital Technology' },
  theme: 'light', hasCompletedOnboarding: true, courseIds: ['ay26-cs214', 'ay26-cs225', 'ay25-cs214'],
}

export const newLecturerFixture: FixtureProfile = {
  ...lecturerFixture, id: 'user-new-lecturer', displayName: 'Sokha Meas', email: 'new.lecturer@cadt.edu.kh',
  hasCompletedOnboarding: false, courseIds: [],
}

export const databaseLecturerFixture: FixtureProfile = {
  ...lecturerFixture,
  id: 'user-lecturer-database',
  displayName: 'Yan Sovanpisoth',
  email: 'yan.sovanpisoth@cadt.edu.kh',
  hasCompletedOnboarding: true,
  courseIds: ['ay26-cs225', 'ay26-cs221'],
}

const p = (id: string, academicYear: string, studyYear: number, term: number) => ({ id, academicYear, academicYearId: academicYear.slice(0, 4), studyYear, term })

export const seedCourses: Course[] = [
  {
    id: 'ay26-cs214', code: 'CS214', title: 'Web Design', credits: 3, studyHours: 60,
    description: 'Responsive interfaces, semantic web foundations, DOM interaction, accessibility, and usability.',
    period: p('ay26-y2-t2', '2026–2027', 2, 2), status: 'AWAITING_REVIEW',
    syllabus: { id: 'syl-web-2', fileName: 'CS214_Syllabus.pdf', version: 2, uploadedBy: 'Dara Vann', uploadedAt: '2026-11-07T07:20:00+07:00', type: 'PDF' },
    confirmedOutcomes: [],
    draft: { revision: 3, savedAt: '2026-11-28T14:18:00+07:00', syllabusVersion: 2, outcomes: [
      'Build responsive web pages using semantic HTML and modern CSS layouts.',
      'Add client interactivity to web pages using JavaScript and DOM events.',
      'Evaluate web interfaces for accessibility, usability, and responsiveness.',
    ] },
  },
  {
    id: 'ay26-cs221', code: 'CS221', title: 'Algorithms & Data Structures', credits: 3, studyHours: 60,
    description: 'Computational complexity, data structures, sorting, searching, trees, and graph algorithms.',
    period: p('ay26-y2-t3', '2026–2027', 2, 3), status: 'CONFIRMED',
    syllabus: { id: 'syl-alg-1', fileName: 'CS221_Algorithms_Syllabus.pdf', version: 1, uploadedBy: 'Vitou Porleak', uploadedAt: '2026-11-05T09:30:00+07:00', type: 'PDF' },
    confirmedOutcomes: [
      'Analyze the time and space complexity of computational algorithms using Big-O.',
      'Implement fundamental and non-linear data structures including heaps and trees.',
      'Compare sorting and searching algorithms under variable inputs.',
      'Select suitable data structures to solve real-world computing problems.',
    ], confirmedBy: 'Vitou Porleak', confirmedAt: '2026-11-29T08:15:00+07:00',
  },
  {
    id: 'ay26-cs225', code: 'CS225', title: 'Database Design & Analysis', credits: 3, studyHours: 60,
    description: 'Relational data modeling, schema normalization, SQL design, and query optimization.',
    period: p('ay26-y2-t3', '2026–2027', 2, 3), status: 'AWAITING_REVIEW',
    syllabus: { id: 'syl-db-1', fileName: 'CS225_Database_Outline.docx', version: 1, uploadedBy: 'Yan Sovanpisoth', uploadedAt: '2026-11-07T10:00:00+07:00', type: 'DOCX' },
    confirmedOutcomes: [], draft: { revision: 1, savedAt: '2026-11-27T11:20:00+07:00', syllabusVersion: 1, outcomes: [
      'Design conceptual entity-relationship schemas from business specifications.',
      'Apply relational normalization techniques to eliminate redundant data.',
      'Write complex SQL queries and select appropriate indexes.',
    ] },
  },
  {
    id: 'ay26-cs101', code: 'CS101', title: 'Introduction to Computing', credits: 3, studyHours: 45,
    description: 'Foundational computer architecture, binary arithmetic, algorithms, and computing tools.',
    period: p('ay26-y1-t1', '2026–2027', 1, 1), status: 'CONFIRMED',
    syllabus: { id: 'syl-intro-1', fileName: 'CS101_Intro_Syllabus.pdf', version: 1, uploadedBy: 'Sokha Meas', uploadedAt: '2026-11-03T13:00:00+07:00', type: 'PDF' },
    confirmedOutcomes: ['Describe the architectural components of modern computers.', 'Explain memory, operating systems, and foundational computing concepts.', 'Apply standard software tools to introductory algorithmic challenges.'],
    confirmedBy: 'Sokha Meas', confirmedAt: '2026-11-03T15:00:00+07:00',
  },
  {
    id: 'ay26-cs311', code: 'CS311', title: 'Software Engineering', credits: 4, studyHours: 75,
    description: 'Agile delivery, requirements engineering, architecture, UML modeling, and testing.',
    period: p('ay26-y3-t1', '2026–2027', 3, 1), status: 'SYLLABUS_READY',
    syllabus: { id: 'syl-se-1', fileName: 'CS311_SE_Syllabus.pdf', version: 1, uploadedBy: 'Vitou Porleak', uploadedAt: '2026-11-06T09:00:00+07:00', type: 'PDF' }, confirmedOutcomes: [],
  },
  {
    id: 'ay26-cs342', code: 'CS342', title: 'Game Development', credits: 3, studyHours: 60,
    description: 'Game physics, state machines, real-time rendering, and player interaction.',
    period: p('ay26-y3-t2', '2026–2027', 3, 2), status: 'NO_SYLLABUS', confirmedOutcomes: [],
  },
  {
    id: 'ay25-cs214', code: 'CS215', title: 'Web Design', credits: 3, studyHours: 60,
    description: 'Archived offering of the Web Design course.', period: p('ay25-y2-t2', '2025–2026', 2, 2),
    status: 'CONFIRMED', syllabus: { id: 'syl-web-old', fileName: 'CS214_2025.pdf', version: 1, uploadedBy: 'Dara Vann', uploadedAt: '2025-11-05T09:00:00+07:00', type: 'PDF' },
    confirmedOutcomes: ['Create standards-compliant web pages.', 'Apply responsive styling techniques.'], confirmedBy: 'Dara Vann', confirmedAt: '2025-11-10T15:00:00+07:00',
  },
]

export const seedActivities: ActivityRecord[] = [
  { id: 'act-1', actor: 'Vitou Porleak', type: 'CLOS_CONFIRMED', action: 'Confirmed 4 learning outcomes', courseId: 'ay26-cs221', courseCode: 'CS221', courseTitle: 'Algorithms & Data Structures', period: seedCourses[1].period, details: 'Approved reviewed outcomes and taxonomy wording.', occurredAt: '2026-11-29T08:15:00+07:00' },
  { id: 'act-2', actor: 'Yan Sovanpisoth', type: 'RESCAN_COMPLETED', action: 'Triggered syllabus rescan', courseId: 'ay26-cs225', courseCode: 'CS225', courseTitle: 'Database Design & Analysis', period: seedCourses[2].period, details: 'Re-analyzed the uploaded DOCX document.', occurredAt: '2026-11-29T06:20:00+07:00' },
  { id: 'act-3', actor: 'Dara Vann', type: 'DRAFT_SAVED', action: 'Saved review draft', courseId: 'ay26-cs214', courseCode: 'CS214', courseTitle: 'Web Design', period: seedCourses[0].period, details: 'Saved three edited CLO statements.', occurredAt: '2026-11-28T14:18:00+07:00' },
  { id: 'act-4', actor: 'Vitou Porleak', type: 'SYLLABUS_UPLOADED', action: 'Uploaded new syllabus', courseId: 'ay26-cs311', courseCode: 'CS311', courseTitle: 'Software Engineering', period: seedCourses[4].period, details: 'Stored CS311_SE_Syllabus.pdf.', occurredAt: '2026-11-26T09:00:00+07:00' },
  { id: 'act-5', actor: 'Program Coordinator', type: 'CLOS_EXPORTED', action: 'Exported outcome records (CSV)', courseId: 'ay26-cs101', courseCode: 'CS101', courseTitle: 'Introduction to Computing', period: seedCourses[3].period, details: 'Generated a confirmed CLO export.', occurredAt: '2026-11-25T10:30:00+07:00' },
]

export const extractionFallback = [
  'Explain the core concepts and terminology introduced in this course.',
  'Apply course methods to solve authentic discipline-specific problems.',
  'Evaluate solutions using relevant quality and professional criteria.',
]
