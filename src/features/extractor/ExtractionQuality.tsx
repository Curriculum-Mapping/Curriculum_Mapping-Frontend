import { CircleHelp } from 'lucide-react'
import { useEffect, useId, useRef } from 'react'
import type { ExtractionRun } from '../../types/domain'
import { detectedLanguageNames } from './extractionStatus'
import { formatAgreement, formatProcessingTime, sourceEvidenceMessage } from './qualityPresentation'

function AccuracyMethod() {
  const id = useId()
  const wrapper = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)

  function position() {
    const tooltip = panel.current
    const anchor = button.current?.getBoundingClientRect()
    if (!anchor || !tooltip?.matches(':popover-open')) return
    const { width, height } = tooltip.getBoundingClientRect()
    const left = Math.max(8, Math.min(anchor.left, window.innerWidth - width - 8))
    const preferredTop = anchor.bottom + height + 8 <= window.innerHeight ? anchor.bottom : anchor.top - height
    const top = Math.max(8, Math.min(preferredTop, window.innerHeight - height - 8))
    tooltip.style.left = `${left}px`
    tooltip.style.top = `${top}px`
  }

  function show() {
    if (!panel.current?.matches(':popover-open')) panel.current?.showPopover()
    position()
  }

  function hide() {
    if (panel.current?.matches(':popover-open')) panel.current.hidePopover()
  }

  useEffect(() => {
    function outside(event: PointerEvent) {
      if (event.target instanceof Node && !wrapper.current?.contains(event.target)) hide()
    }
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape') hide()
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    window.addEventListener('resize', position)
    window.addEventListener('scroll', position, true)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
      window.removeEventListener('resize', position)
      window.removeEventListener('scroll', position, true)
    }
  }, [])

  return <div ref={wrapper} className="extractor-method"
    onPointerEnter={(event) => { if (event.pointerType === 'mouse') show() }}
    onPointerLeave={(event) => { if (event.pointerType === 'mouse') hide() }}>
    <button ref={button} type="button" className="extractor-method-button" aria-label="Accuracy calculation method"
      aria-describedby={id} onFocus={(event) => { if (event.currentTarget.matches(':focus-visible')) show() }}
      onBlur={hide} onClick={show}>
      <CircleHelp size={17} aria-hidden="true" />
    </button>
    <div id={id} ref={panel} popover="manual" role="tooltip" className="extractor-method-panel">
      <strong>Accuracy calculation method</strong>
      <dl>
        <div><dt>Precision</dt><dd>TP / (TP + FP)</dd></div>
        <div><dt>Recall</dt><dd>TP / (TP + FN)</dd></div>
        <div><dt>F1 score</dt><dd>2TP / (2TP + FP + FN)</dd></div>
      </dl>
      <p>TP means matched CLOs, FP means unmatched extracted CLOs, and FN means unmatched reference candidates. Scores range from 0 to 1.</p>
      <p>These scores measure agreement between the two AI processing stages using AI-generated reference CLOs. They do not represent independently verified extraction accuracy.</p>
    </div>
  </div>
}

export function ExtractionQuality({ result }: { result: NonNullable<ExtractionRun['result']> }) {
  const language = result.language
  const quality = result.quality?.status === 'available' ? result.quality : undefined
  const evidence = sourceEvidenceMessage(result)
  return <section className="extractor-workspace-bar extractor-quality" aria-label="Original extraction result">
    <h3>Extraction completed</h3>
    <dl className="extractor-quality-details">
      {language && language.sourceLanguages.length > 0 && <>
        <div><dt>{language.sourceLanguages.length === 1 ? 'Source language' : 'Source languages'}</dt>
          <dd>{detectedLanguageNames(language.sourceLanguages)}</dd></div>
        <div><dt>Output language</dt><dd>English</dd></div>
        <div><dt>Translation</dt><dd>{language.translationApplied ? 'Applied' : 'Unnecessary'}</dd></div>
      </>}
      <div><dt>Processing time</dt><dd>{formatProcessingTime(result.processing?.totalMs)}</dd></div>
      <div><dt>Extracted CLOs</dt><dd>{result.clos.length}</dd></div>
    </dl>
    <div className="extractor-quality-section">
      <div className="extractor-quality-heading">
        <h4>Accuracy</h4><AccuracyMethod /><span>AI-estimated</span>
      </div>
      <dl className="extractor-quality-details">
        <div><dt>Precision</dt><dd>{formatAgreement(quality?.precision)}</dd></div>
        <div><dt>Recall</dt><dd>{formatAgreement(quality?.recall)}</dd></div>
        <div><dt>F1 score</dt><dd>{formatAgreement(quality?.f1)}</dd></div>
      </dl>
      {!quality && <p>{result.quality ? 'A reliable reference comparison was unavailable for this extraction.' : 'Agreement scores are unavailable for this extraction.'}</p>}
    </div>
    <div className="extractor-quality-section">
      <strong>{evidence.title}</strong>
      {evidence.detail && <p>{evidence.detail}</p>}
    </div>
  </section>
}
