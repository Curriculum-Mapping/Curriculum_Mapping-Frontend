import { Check, ChevronDown, CircleAlert, LoaderCircle } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { CourseOption } from '../../services/workspaceService'
import { periodLabel } from '../../utils/courses'

export function CoursePicker({ courses, selected, onSelect, disabled }: {
  courses: CourseOption[]
  selected?: CourseOption
  onSelect: (id: string) => void
  disabled: boolean
}) {
  const picker = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const search = useRef<HTMLInputElement>(null)
  const options = useRef<HTMLDivElement>(null)
  const menu = useId()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const visible = courses.filter((course) =>
    `${course.code} ${course.title} ${periodLabel(course)}`.toLowerCase().includes(query.trim().toLowerCase()),
  )

  useEffect(() => {
    if (!open) return
    search.current?.focus()
    function outside(event: PointerEvent) {
      if (event.target instanceof Node && !picker.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open])

  function close() {
    setOpen(false)
    trigger.current?.focus()
  }

  return (
    <div
      className="extractor-course-picker"
      ref={picker}
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false)
      }}
      onKeyDown={(event) => {
        if (!open) return
        if (event.key === 'Escape') {
          event.preventDefault()
          close()
        }
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          const choices = Array.from(options.current?.querySelectorAll('button') ?? [])
          if (!choices.length) return
          event.preventDefault()
          const current = choices.findIndex((choice) => choice === document.activeElement)
          const step = event.key === 'ArrowDown' ? 1 : -1
          const next = current < 0 && step === -1 ? choices.length - 1 : (current + step + choices.length) % choices.length
          choices[next].focus()
        }
      }}
    >
      <div className="extractor-field-label" id={`${menu}-label`}>Course offering</div>
      <button
        type="button"
        ref={trigger}
        aria-labelledby={`${menu}-label ${menu}-selection`}
        aria-expanded={open}
        aria-controls={menu}
        className="extractor-course-trigger"
        disabled={disabled}
        onClick={() => {
          setQuery('')
          setOpen(!open)
        }}
      >
        <span id={`${menu}-selection`}>
          <strong>{selected ? `${selected.code} · ${selected.title}` : 'Select a course'}</strong>
          {selected && <small>{periodLabel(selected)}</small>}
        </span>
        <ChevronDown size={17} aria-hidden="true" />
      </button>
      <div className="extractor-course-menu" id={menu} hidden={!open} ref={options}>
        {courses.length > 6 && (
          <input ref={search} type="search" aria-label="Search course offerings" placeholder="Search courses…" value={query}
            onChange={(event) => setQuery(event.target.value)} />
        )}
        {visible.length === 0 ? <p>No matching courses.</p> : visible.map((course) => (
          <button
            type="button"
            key={course.id}
            aria-current={course.id === selected?.id ? 'true' : undefined}
            onClick={() => {
              onSelect(course.id)
              close()
            }}
          >
            <span>
              <strong>{course.code} · {course.title}</strong>
              <small>{periodLabel(course)}</small>
            </span>
            {course.id === selected?.id && <Check size={16} aria-hidden="true" />}
          </button>
        ))}
      </div>
    </div>
  )
}

export function Notice({ children, kind = 'info' }: { children: ReactNode; kind?: 'info' | 'error' | 'success' }) {
  const Icon = kind === 'success' ? Check : CircleAlert
  return (
    <div className={`extractor-notice extractor-notice--${kind}`} role={kind === 'error' ? 'alert' : 'status'}>
      <Icon size={17} aria-hidden="true" />
      <div>{children}</div>
    </div>
  )
}

export function Processing({ children }: { children: ReactNode }) {
  return (
    <div className="extractor-processing" role="status">
      <LoaderCircle size={18} className="extractor-spinner" aria-hidden="true" />
      <strong>{children}</strong>
      <progress aria-label="Syllabus processing progress" />
    </div>
  )
}

export function ConfirmDialog({ action, onCancel, onConfirm }: {
  action: { title: string; text: string; label: string }
  onCancel: () => void
  onConfirm: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const heading = useId()
  const body = useId()

  useEffect(() => {
    const element = dialog.current
    if (element && !element.open) element.showModal()
    return () => element?.close()
  }, [])

  return (
    <dialog className="extractor-dialog" ref={dialog} aria-labelledby={heading} aria-describedby={body}
      onCancel={(event) => { event.preventDefault(); onCancel() }}>
      <h3 id={heading}>{action.title}</h3>
      <p id={body}>{action.text}</p>
      <div className="extractor-dialog-actions">
        <button className="extractor-button" type="button" onClick={onCancel} autoFocus>Cancel</button>
        <button className="extractor-button extractor-button--primary" type="button" onClick={onConfirm}>{action.label}</button>
      </div>
    </dialog>
  )
}
