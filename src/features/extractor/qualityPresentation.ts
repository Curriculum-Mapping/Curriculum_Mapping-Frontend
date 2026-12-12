import type { ExtractionRun } from '../../types/domain'

export function formatAgreement(value: number | null | undefined) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1 ? value.toFixed(2) : 'N/A'
}

export function formatProcessingTime(totalMs: number | undefined) {
  return typeof totalMs === 'number' && Number.isSafeInteger(totalMs) && totalMs >= 0 ? `${(totalMs / 1000).toFixed(2)}s` : 'N/A'
}

export function sourceEvidenceMessage(result: NonNullable<ExtractionRun['result']>) {
  const evidence = result.sourceVerification
  if (!evidence || evidence.extractedCount !== result.clos.length || !Number.isInteger(evidence.verifiedCount)
    || evidence.verifiedCount < 0 || evidence.verifiedCount > evidence.extractedCount) {
    return { title: 'Source evidence unavailable' }
  }
  if (evidence.extractedCount === 0) return { title: 'No CLOs extracted for source verification.' }
  return {
    title: evidence.verifiedCount === evidence.extractedCount ? 'Source evidence verified' : 'Source evidence checked',
    detail: `${evidence.verifiedCount} of ${evidence.extractedCount} extracted CLOs matched the normalized document.`,
  }
}
