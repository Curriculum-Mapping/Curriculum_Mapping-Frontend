import { BadgeCheck, ChevronDown, ChevronUp, Plus, Save, Trash2, X } from 'lucide-react'
import { useState } from 'react'

interface CloEditorProps {
  description: string
  initialItems: string[]
  onCancel: () => void
  onConfirm: (items: string[]) => void
  onSave: (items: string[]) => Promise<void>
  title: string
}

export default function CloEditor({ description, initialItems, onCancel, onConfirm, onSave, title }: CloEditorProps) {
  const [items, setItems] = useState(initialItems.length ? initialItems : [''])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  function update(index: number, statement: string) {
    setItems((current) => current.map((item, position) => position === index ? statement : item))
  }

  function remove(index: number) {
    setItems((current) => current.length === 1 ? [''] : current.filter((_, position) => position !== index))
  }

  function move(index: number, direction: -1 | 1) {
    const target = index + direction
    if (target < 0 || target >= items.length) return
    setItems((current) => {
      const next = [...current]
      ;[next[index], next[target]] = [next[target], next[index]]
      return next
    })
  }

  function validatedItems() {
    const cleaned = items.map((item) => item.trim())
    if (cleaned.some((item) => !item)) {
      setError('Every CLO needs a statement. Complete or remove empty items before continuing.')
      return null
    }
    setError('')
    return cleaned
  }

  async function save() {
    const cleaned = validatedItems()
    if (!cleaned) return
    setSaving(true)
    try {
      await onSave(cleaned)
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Unable to save the CLO draft.')
    } finally {
      setSaving(false)
    }
  }

  function confirm() {
    const cleaned = validatedItems()
    if (cleaned) onConfirm(cleaned)
  }

  return (
    <section className="clo-editor" aria-labelledby="clo-editor-title">
      <header>
        <div><span className="section-kicker warning">Editable revision</span><h2 id="clo-editor-title">{title}</h2><p>{description}</p></div>
        <button type="button" className="button secondary" onClick={onCancel}><X />Cancel editing</button>
      </header>

      <div className="clo-editor__list">
        {items.map((item, index) => (
          <article key={index}>
            <header><span>CLO {index + 1}</span><div><button type="button" onClick={() => move(index, -1)} disabled={index === 0} aria-label={`Move CLO ${index + 1} up`}><ChevronUp /></button><button type="button" onClick={() => move(index, 1)} disabled={index === items.length - 1} aria-label={`Move CLO ${index + 1} down`}><ChevronDown /></button><button type="button" className="danger" onClick={() => remove(index)} aria-label={`Delete CLO ${index + 1}`}><Trash2 /></button></div></header>
            <label htmlFor={`clo-${index}`}>Learning outcome statement</label>
            <textarea id={`clo-${index}`} value={item} onChange={(event) => update(index, event.target.value)} rows={3} placeholder="Describe what students should be able to demonstrate…" />
            <small>{item.length} characters</small>
          </article>
        ))}
      </div>

      <button type="button" className="clo-add-button" onClick={() => setItems((current) => [...current, ''])}><Plus />Add new CLO</button>
      {error && <p className="form-error" role="alert">{error}</p>}
      <footer><button type="button" className="button secondary" onClick={onCancel}>Cancel</button><div><button type="button" className="button secondary" onClick={() => void save()} disabled={saving}><Save />{saving ? 'Saving…' : 'Save draft'}</button><button type="button" className="button success" onClick={confirm} disabled={saving}><BadgeCheck />Confirm latest CLOs</button></div></footer>
    </section>
  )
}
