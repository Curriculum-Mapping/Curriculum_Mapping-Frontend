import assert from 'node:assert/strict'
import { test } from 'node:test'
import { RetryAfter, retryDeadline, waitMessage } from '../src/features/auth/retryAfter.ts'

test('uses the Retry-After header with a validated JSON fallback', () => {
  const now = Date.parse('2026-12-10T12:00:00Z')
  assert.equal(retryDeadline('45', 12, now), now + 45_000)
  assert.equal(retryDeadline('Thu, 10 Dec 2026 12:02:00 GMT', 12, now), now + 120_000)
  assert.equal(retryDeadline('invalid', 12, now), now + 12_000)
  assert.equal(retryDeadline(null, -1, now), now)
  assert.equal(waitMessage('Too many extraction requests.', now + 45_000, now),
    'Too many extraction requests. You can retry in 45 seconds.')
})

test('operation cooldown covers other records without blocking related workflow actions', () => {
  const limiter = new RetryAfter()
  const suggestions = '/courses/c1/mapping/suggestions?specializationId=s1'
  limiter.remember(suggestions, { code: 'MAPPING_RATE_LIMIT', message: 'Try again.', status: 429, until: 1000 })
  assert.equal(limiter.active('/courses/c2/mapping/suggestions', 999)?.code, 'MAPPING_RATE_LIMIT')
  assert.equal(limiter.active('/courses/c1/mapping', 999), undefined)
  assert.equal(limiter.active('/syllabi/s1/extractions', 999), undefined)
  assert.equal(limiter.active(suggestions, 1000), undefined)
})

test('general API cooldown applies to polling and clears on session change', () => {
  const limiter = new RetryAfter()
  limiter.remember('/courses/c1/syllabi', { code: 'API_RATE_LIMIT', message: 'Try again.', status: 429, until: 1000 })
  limiter.remember('/extractions/e1', { code: 'API_RATE_LIMIT', message: 'Try again.', status: 429, until: 900 })
  assert.equal(limiter.active('/extractions/e2', 950)?.until, 1000)
  assert.equal(limiter.active('/auth/sign-in', 950), undefined)
  assert.equal(limiter.active('/auth/sign-out', 950), undefined)
  limiter.clear()
  assert.equal(limiter.active('/extractions/e2', 950), undefined)
})

test('daily cooldowns are independent and leave upload, review and mapping save available', () => {
  const limiter = new RetryAfter()
  const extraction = '/syllabi/s1/extractions'
  const mapping = '/courses/c1/mapping/suggestions'
  const cooldown = { message: 'Daily limit reached.', status: 429, until: 1000 }
  limiter.remember(extraction, { ...cooldown, code: 'EXTRACTION_DAILY_LIMIT' })
  assert.equal(limiter.active(mapping, 500), undefined)
  limiter.remember(mapping, { ...cooldown, code: 'MAPPING_DAILY_LIMIT' })
  assert.equal(limiter.active('/courses/c2/mapping/suggestions', 500)?.code, 'MAPPING_DAILY_LIMIT')
  assert.equal(limiter.active('/syllabi/s2/extractions', 500)?.code, 'EXTRACTION_DAILY_LIMIT')
  for (const path of ['/ai/allowances', '/courses/c1/syllabi', '/syllabi/s1/draft', '/courses/c1/mapping', '/curriculum-publications']) {
    assert.equal(limiter.active(path, 500), undefined)
  }
  assert.equal(limiter.active(extraction, 1000), undefined)
  assert.equal(limiter.active(mapping, 1000), undefined)
})
