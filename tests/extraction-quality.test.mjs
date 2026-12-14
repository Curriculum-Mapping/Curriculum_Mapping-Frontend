import assert from 'node:assert/strict'
import { test } from 'node:test'
import { formatAgreement, formatProcessingTime, sourceEvidenceMessage } from '../src/features/extractor/qualityPresentation.ts'

test('formats backend milliseconds and unit-interval scores with two decimals', () => {
  assert.deepEqual([0, 8420, 12556, undefined, -1, NaN].map(formatProcessingTime),
    ['0.00s', '8.42s', '12.56s', 'N/A', 'N/A', 'N/A'])
  assert.deepEqual([0, 6 / 7, 6 / 8, 12 / 15, 1, null, undefined, NaN, -1, 2].map(formatAgreement),
    ['0.00', '0.86', '0.75', '0.80', '1.00', 'N/A', 'N/A', 'N/A', 'N/A', 'N/A'])
})

test('distinguishes verified, empty and historical source evidence', () => {
  const clos = [{ statement: 'Compare models.' }]
  assert.deepEqual(sourceEvidenceMessage({ clos }), { title: 'Source evidence unavailable' })
  assert.deepEqual(sourceEvidenceMessage({ clos: [], sourceVerification: { extractedCount: 0, verifiedCount: 0 } }),
    { title: 'No CLOs extracted for source verification.' })
  assert.deepEqual(sourceEvidenceMessage({ clos, sourceVerification: { extractedCount: 1, verifiedCount: 1 } }),
    { title: 'Source evidence verified', detail: '1 of 1 extracted CLOs matched the normalized document.' })
  assert.equal(sourceEvidenceMessage({ clos, sourceVerification: { extractedCount: 1, verifiedCount: 0 } }).title,
    'Source evidence checked')
})
