import assert from 'node:assert/strict'
import { test } from 'node:test'
import { detectedLanguageNames, extractionProgress } from '../src/features/extractor/extractionStatus.ts'

test('shows actual preparation, normalization and validation states', () => {
  assert.match(extractionProgress({ status: 'QUEUED', preparationStatus: 'PENDING' }), /preview/)
  assert.match(extractionProgress({ status: 'QUEUED' }), /queued/)
  assert.match(extractionProgress({ status: 'PROCESSING', stage: 'NORMALIZING' }), /translating/)
  assert.match(extractionProgress({ status: 'PROCESSING', stage: 'EXTRACTING_CLOS' }), /learning outcomes/)
  assert.match(extractionProgress({ status: 'PROCESSING', stage: 'VALIDATING' }), /Checking/)
})

test('renders mixed source languages and leaves absent historical metadata empty', () => {
  assert.equal(detectedLanguageNames(['fr', 'km', 'en']), 'French, Khmer, English')
  assert.equal(detectedLanguageNames([]), '')
})
