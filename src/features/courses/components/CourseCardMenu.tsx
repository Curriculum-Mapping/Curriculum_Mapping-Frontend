import { EllipsisVertical, Pencil, Trash2 } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'

export default function CourseCardMenu({ code, onEdit, onDelete }: {
  code: string
  onEdit: () => void
  onDelete: () => void
}) {
  const [open, setOpen] = useState(false)
  const menu = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const actionsId = useId()

  useEffect(() => {
    if (!open) return
    function dismiss(event: PointerEvent) {
      if (event.target instanceof Node && !menu.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', dismiss)
    return () => document.removeEventListener('pointerdown', dismiss)
  }, [open])

  function close() {
    setOpen(false)
    trigger.current?.focus()
  }

  return <div ref={menu} className="course-card-menu" onBlur={(event) => {
    if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)
  }} onKeyDown={(event) => {
    if (open && event.key === 'Escape') {
      event.stopPropagation()
      close()
    }
  }}>
    <button type="button" className="course-card-menu__trigger" ref={trigger} aria-label={`Actions for ${code}`}
      aria-expanded={open} aria-controls={actionsId} onClick={() => setOpen((value) => !value)}>
      <EllipsisVertical size={18} aria-hidden="true" />
    </button>
    <div className="course-card-menu__actions" id={actionsId} hidden={!open}>
      <button type="button" aria-label={`Edit ${code}`} onClick={() => { close(); onEdit() }}>
        <Pencil size={15} aria-hidden="true" /> Edit
      </button>
      <button type="button" className="course-card-menu__delete" aria-label={`Delete ${code}`}
        onClick={() => { close(); onDelete() }}>
        <Trash2 size={15} aria-hidden="true" /> Delete
      </button>
    </div>
  </div>
}
