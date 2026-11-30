import type { AcademicPeriod } from '../types/domain'

export const academicPeriods: AcademicPeriod[] = [2026, 2025].flatMap((year) =>
  [2, 3, 2, 1].flatMap((termCount, index) =>
    Array.from({ length: termCount }, (_, termIndex) => ({
      id: `ay${year % 100}-y${index + 1}-t${termIndex + 1}`,
      academicYearId: String(year),
      academicYear: `${year}–${year + 1}`,
      studyYear: index + 1,
      term: termIndex + 1,
    })),
  ),
)
