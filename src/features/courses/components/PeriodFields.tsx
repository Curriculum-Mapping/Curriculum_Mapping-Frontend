import type { AcademicPeriod } from '../../../types/domain'

export default function PeriodFields({ periods, value, disabled, onChange }: {
  periods: AcademicPeriod[]
  value?: AcademicPeriod
  disabled?: boolean
  onChange: (period: AcademicPeriod) => void
}) {
  const year = value?.academicYearId
  const yearPeriods = periods.filter((period) => period.academicYearId === year)
  const studyPeriods = yearPeriods.filter((period) => period.studyYear === value?.studyYear)
  const academicYears = new Map(periods.map((period) => [period.academicYearId, period.academicYear]))
  function select(candidates: AcademicPeriod[]) {
    const next = candidates.find((period) => period.studyYear === value?.studyYear && period.term === value?.term) ?? candidates[0]
    if (next) onChange(next)
  }
  return <>
    <label>Academic Year<select value={year ?? ''} disabled={disabled || !value} onChange={(event) => select(periods.filter((period) => period.academicYearId === event.target.value))}>
      {Array.from(academicYears, ([id, label]) => <option key={id} value={id}>{label}</option>)}
    </select></label>
    <label>Study Year<select value={value?.studyYear ?? ''} disabled={disabled || !value} onChange={(event) => select(yearPeriods.filter((period) => period.studyYear === Number(event.target.value)))}>
      {[...new Set(yearPeriods.map(({ studyYear }) => studyYear))].map((item) => <option key={item} value={item}>Year {item}</option>)}
    </select></label>
    <label>Term<select value={value?.id ?? ''} disabled={disabled || !value} onChange={(event) => select(studyPeriods.filter((period) => period.id === event.target.value))}>
      {studyPeriods.map((period) => <option key={period.id} value={period.id}>Term {period.term}</option>)}
    </select></label>
  </>
}
