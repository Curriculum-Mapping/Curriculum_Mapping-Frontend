import { ChevronDown } from 'lucide-react'
import type { Specialization } from '../majors/api'

export function MajorPicker({ majors, selectedId, disabled, onChange }: {
  majors: Specialization[]; selectedId?: string; disabled: boolean; onChange: (id: string) => void
}) {
  if (!majors.length) return null

  return <label className="mapper-scope-field">
    Major
    <span className="mapper-scope-select">
      <select value={selectedId ?? ''} disabled={disabled} onChange={(event) => onChange(event.target.value)}>
        <option value="" disabled>Choose a major</option>
        {majors.map(({ id, name, code }) => <option key={id} value={id}>{name} ({code})</option>)}
      </select>
      <ChevronDown size={16} aria-hidden="true" />
    </span>
  </label>
}
