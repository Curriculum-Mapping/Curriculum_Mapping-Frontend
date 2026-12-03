import { Check, Link2, Search, Sparkles, X } from 'lucide-react'
import { useState } from 'react'
import type { MappingLink, MappingState, Plo } from './api'

function CoverageTag({ count }: { count: number }) {
  return <span className={`mapper-tag ${count ? 'mapper-tag--covered' : 'mapper-tag--gap'}`}>
    {count > 0 && <Check size={13} aria-hidden="true" />}
    {count ? `${count} supporting CLO${count === 1 ? '' : 's'}` : 'No supporting CLOs'}
  </span>
}

export function PloCoverage({ plos, links, status, majorName, coordinator = false }: {
  plos: Plo[]
  links: MappingLink[]
  status: MappingState['status']
  majorName: string
  coordinator?: boolean
}) {
  const [query, setQuery] = useState('')
  if (!plos.length && !coordinator) return null
  const term = query.trim().toLowerCase()
  const visible = plos.filter(({ code, statement }) => `${code} ${statement}`.toLowerCase().includes(term))
  const covered = new Set(links.map(({ ploId }) => ploId))
  return <section className="extractor-panel mapper-card mapper-stack" aria-labelledby="mapper-coverage">
    <header className="mapper-pc-heading">
      <div><h2 id="mapper-coverage">PLO coverage</h2>
        <p className="mapper-muted">{majorName} · {status === 'SAVED' ? `${covered.size} of ${plos.length} PLOs covered`
          : status === 'NEEDS_REVIEW' ? 'Mapping needs review' : `${plos.length} PLOs · Awaiting saved mapping`}</p></div>
      {coordinator && plos.length > 6 && <label className="mapper-pc-search">
        <Search size={16} aria-hidden="true" />
        <span className="mapper-sr-only">Find a PLO</span>
        <input type="search" placeholder="Find a PLO" value={query} onChange={(event) => setQuery(event.target.value)} />
      </label>}
    </header>
    {!plos.length ? <p className="mapper-muted">Add a PLO to the selected catalog to review course coverage.</p>
      : !visible.length ? <p className="mapper-muted">No PLOs match your search.</p>
      : <ul className={`mapper-list${coordinator ? ' mapper-major-coverage' : ''}`}>{visible.map(({ id, code, statement }) => {
      const count = links.filter(({ ploId }) => ploId === id).length
      return <li className="mapper-coverage-item" key={id}>
        <div><strong>{code}</strong><p>{statement}</p></div>
        {status === 'SAVED' && <CoverageTag count={count} />}
      </li>
    })}</ul>}
  </section>
}

export function MappingComparison({ confirmed, plos, links, suggestions, editable, busy, onChange }: {
  confirmed: NonNullable<MappingState['confirmed']>
  plos: Plo[]
  links: MappingLink[]
  suggestions?: MappingLink[]
  busy: boolean
} & ({ editable: true; onChange: (links: MappingLink[]) => void } | { editable: false; onChange?: never })) {
  const ploById = new Map(plos.map((plo) => [plo.id, plo]))

  function addLink(link: MappingLink) {
    onChange?.([...links.filter(({ cloId, ploId }) => cloId !== link.cloId || ploId !== link.ploId), link])
  }

  return <div className="mapper-comparison" aria-label="Compare course and program learning outcomes">
    <div className="mapper-comparison-heading"><span>Confirmed CLOs</span><span>{editable ? 'PLO links and suggestions' : 'PLO links'}</span></div>
    {confirmed.items.map((clo) => {
      const label = clo.label || `CLO ${clo.position}`
      const currentLinks = links.filter(({ cloId }) => cloId === clo.id)
      const suggestedLinks = suggestions?.filter(({ cloId }) => cloId === clo.id) ?? []
      const available = plos.filter(({ id }) => !currentLinks.some(({ ploId }) => ploId === id))
      return <article className="mapper-comparison-row" key={clo.id} aria-label={label}>
        <div className="mapper-stack mapper-clo"><h3>{label}</h3><p>{clo.statement}</p></div>
        <div className="mapper-stack">
          {currentLinks.length === 0 && <p className="mapper-unlinked"><Link2 size={16} aria-hidden="true" /> No PLO linked</p>}
          {currentLinks.map(({ ploId, reason }) => {
            const plo = ploById.get(ploId)
            if (!plo) return null
            return <div className="mapper-linked mapper-stack" key={ploId}>
              <div className="mapper-linked-header">
                <strong>{plo.code}</strong>
                {editable && <button type="button" className="extractor-button mapper-icon-button" disabled={busy}
                  aria-label={`Remove ${plo.code} from ${label}`}
                  onClick={() => onChange(links.filter((link) => link.cloId !== clo.id || link.ploId !== ploId))}>
                  <X size={16} aria-hidden="true" />
                </button>}
              </div>
              <p>{plo.statement}</p>
              {reason && <p className="mapper-muted">{reason}</p>}
            </div>
          })}
          {editable && suggestedLinks.map((suggestion) => {
            const plo = ploById.get(suggestion.ploId)
            const alreadyUsed = currentLinks.some(({ ploId, reason }) => ploId === suggestion.ploId && reason === suggestion.reason)
            if (!plo || alreadyUsed) return null
            return <div className="mapper-suggestion mapper-stack" key={plo.id}>
              <strong><Sparkles size={15} aria-hidden="true" /> Gemini suggestion · {plo.code}</strong>
              <p>{plo.statement}</p>
              <p className="mapper-muted">{suggestion.reason}</p>
              <button type="button" className="extractor-button" disabled={busy}
                onClick={() => addLink(suggestion)}>Use suggestion</button>
            </div>
          })}
          {editable && Boolean(suggestions?.length) && !suggestedLinks.length && <p className="mapper-muted">Gemini found no clear match.</p>}
          {editable && available.length > 0 && <label className="mapper-add">
            <span className="mapper-sr-only">Add a PLO for {label}</span>
            <select value="" disabled={busy} onChange={(event) => addLink({ cloId: clo.id, ploId: event.target.value, reason: '' })}>
              <option value="" disabled>Add a PLO</option>
              {available.map(({ id, code, statement }) => <option key={id} value={id}>{code} · {statement}</option>)}
            </select>
          </label>}
        </div>
      </article>
    })}
  </div>
}
