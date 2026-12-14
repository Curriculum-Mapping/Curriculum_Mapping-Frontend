import type { ExtractionRun } from '../../types/domain'

export function extractionProgress(run?: Pick<ExtractionRun, 'status' | 'stage' | 'preparationStatus'>) {
  if (run?.preparationStatus === 'PENDING') return 'Waiting for the PDF preview…'
  if (run?.status === 'QUEUED') return 'Extraction queued…'
  switch (run?.stage) {
    case 'NORMALIZING': return 'Reading the syllabus and translating where needed…'
    case 'EXTRACTING_CLOS': return 'Identifying course learning outcomes…'
    case 'VALIDATING': return 'Checking extracted outcomes against the source…'
    default: return 'Extracting outcomes…'
  }
}

export function detectedLanguageNames(tags: string[]) {
  const names = new Intl.DisplayNames(['en'], { type: 'language' })
  return tags.map((tag) => {
    try {
      return names.of(tag) ?? tag
    } catch {
      return tag
    }
  }).join(', ')
}
