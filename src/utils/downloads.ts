import type { ConfirmedSet, Course, Syllabus } from '../types/domain'

export function downloadFile(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function downloadConfirmedClos(course: Course, syllabus: Syllabus, set: ConfirmedSet, format: 'csv' | 'json') {
  const { period } = course
  const academicPeriod = { id: period.id, academicYear: { id: period.academicYearId, label: period.academicYear }, studyYear: period.studyYear, term: period.term }
  const data = format === 'json'
    ? JSON.stringify({ course: { id: course.id, code: course.code, title: course.title, academicPeriod },
      syllabus: { id: syllabus.id, versionNumber: syllabus.version, originalFilename: syllabus.fileName }, confirmedCloSet: set }, null, 2)
    : [
      'courseId,courseCode,courseTitle,academicYear,studyYear,term,syllabusId,syllabusVersion,sourceFilename,confirmedCloSetId,confirmedVersion,sourceExtractionId,position,label,statement,sourcePage',
      ...set.items.map(({ label, statement, sourcePage }, index) => [
        course.id, course.code, course.title, period.academicYear, period.studyYear, period.term, syllabus.id, syllabus.version,
        syllabus.fileName, set.id, set.versionNumber, set.sourceExtractionId, index + 1, label, statement, sourcePage,
      ].map((value) => csvCell(value == null ? '' : String(value))).join(',')),
    ].join('\r\n') + '\r\n'
  downloadFile(new Blob([data], { type: format === 'json' ? 'application/json' : 'text/csv' }), `clos-${set.id}.${format}`)
}

function csvCell(value: string) {
  const text = /^[\s\uFEFF]*[=+\-@\t\r\n]/u.test(value) ? "'" + value : value
  return '"' + text.replaceAll('"', '""') + '"'
}
