import type { ExtractionRun } from '../../types/domain'
import { detectedLanguageNames } from './extractionStatus'
import { formatProcessingTime, sourceEvidenceMessage } from './qualityPresentation'

export function ExtractionQuality({ result }: { result: NonNullable<ExtractionRun['result']> }) {
  const language = result.language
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
      <strong>{evidence.title}</strong>
      {evidence.detail && <p>{evidence.detail}</p>}
    </div>
  </section>
}
