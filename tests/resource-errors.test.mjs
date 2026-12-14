import assert from 'node:assert/strict'
import { test } from 'node:test'
import { preparationFailure } from '../src/features/extractor/preparation.ts'
import { RetryAfter } from '../src/features/auth/retryAfter.ts'

test('DOCX failures distinguish temporary preparation from storage restrictions', () => {
  assert.match(preparationFailure('DOCX_PREPARATION_UNAVAILABLE'), /temporarily unavailable/)
  assert.match(preparationFailure('DOCX_PREPARATION_EXPIRED'), /retry preparation/)
  assert.match(preparationFailure('DOCUMENT_USER_STORAGE_LIMIT'), /Coordinator/)
  assert.match(preparationFailure('DOCUMENT_GLOBAL_STORAGE_LIMIT'), /Contact support/)
  assert.doesNotMatch(preparationFailure('DOCUMENT_USER_STORAGE_LIMIT'), /midnight|reset/i)
  assert.doesNotMatch(preparationFailure('/host/private/workspace'), /host|workspace/)
})

test('counter saturation cooldown keeps sign-out available', () => {
  const retry = new RetryAfter()
  const pause = { code: 'RATE_LIMIT_STORE_BUSY', message: 'Service busy.', status: 503, until: 20_000 }
  retry.remember('/auth/sign-in', pause)
  assert.equal(retry.active('/courses', 10_000), undefined)
  retry.remember('/courses/course-id/syllabi', pause)
  assert.equal(retry.active('/ai/allowances', 10_000)?.code, pause.code)
  assert.equal(retry.active('/auth/sign-out', 10_000), undefined)
})
