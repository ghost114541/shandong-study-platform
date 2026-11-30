import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { effectiveOriginalTotal, parseExactDraftContent, parseExactRevisionContent, parseRevisionContent } from '../src/model.ts'
import { formatScoreUnits, knownUnits, parseScoreUnits, projectLegacyScore, totalPaperUnits } from '../src/score-units.ts'

const evidence = {
  paper_id: 'synthetic-paper', paper_file_id: 'synthetic-version',
  page: 1, basis: 'Synthetic rubric', checked_on: '2024-02-29', method: 'fixture',
}
const document = { type: 'doc', content: [{ type: 'paragraph' }] }
const table = { type: 'doc', content: [{
  type: 'table', content: [{ type: 'tableRow', content: [{ type: 'tableHeader', content: document.content }] }],
}] }
const exact = {
  schema_version: 3, question_type: 'synthetic', original_score: { state: 'unknown' },
  stem: table, parts_cover_total: true,
  parts: [150, 250, 50].map((score_units, index) => ({
    id: String(index), prompt: document, original_score: { state: 'known', score_units, evidence },
  })),
}

const partCases = JSON.parse(readFileSync(new URL('./exact-score-part-cases.json', import.meta.url), 'utf8')) as {
  name: string
  whole: number | null
  parts: (number | null)[]
  covers?: boolean
  valid: boolean
  effective?: ReturnType<typeof effectiveOriginalTotal>
}[]

for (const scenario of partCases) {
  test('SCORE-B-P1-01 ' + scenario.name, () => {
    function original(units: number | null) {
      if (units === null) return { state: 'unknown' }
      if (units === 0) return { state: 'known_zero', evidence }
      return { state: 'known', score_units: units, evidence }
    }
    const payload = {
      ...exact, original_score: original(scenario.whole), parts_cover_total: scenario.covers ?? true,
      parts: scenario.parts.map((units, index) => ({
        id: String(index), prompt: document, original_score: original(units),
      })),
    }
    if (!scenario.valid) {
      assert.throws(() => parseExactDraftContent(payload))
      assert.throws(() => parseExactRevisionContent(payload))
      return
    }
    const parsed = parseExactRevisionContent(payload)
    assert.deepEqual(parsed.parts.map((part) => knownUnits(part.original_score) ?? null), scenario.parts)
    assert.deepEqual(effectiveOriginalTotal(payload), scenario.effective)
  })
}

test('exact decimal parsing, display and total enforce the new limits', () => {
  for (const [input, units, display] of [
    ['7.500', 750, '7.5'], ['12.5', 1250, '12.5'], ['0.25', 25, '0.25'], ['0', 0, '0'], ['1000', 100000, '1000'],
  ] as const) {
    assert.equal(parseScoreUnits(input), units)
    assert.equal(formatScoreUnits(units), display)
  }
  for (const input of ['', ' ', '-0', '+1', '7.501', '1e2', '1.', '.25', '1x', '1000.01', '999999999999999999999']) {
    assert.throws(() => parseScoreUnits(input))
  }
  assert.equal(totalPaperUnits([750, 1250, 250, 25]), 2275)
  assert.equal(totalPaperUnits(Array(100).fill(100000)), 10000000)
  assert.throws(() => totalPaperUnits(Array(101).fill(100000)))
  assert.throws(() => totalPaperUnits(Array(501).fill(0)))
  assert.throws(() => formatScoreUnits(Number.MAX_SAFE_INTEGER + 1))
  assert.equal(formatScoreUnits(500 * 0xffffffff * 100), '2147483647500')
})

test('content v3 retains tables and separates original, historical and zero scores', () => {
  assert.deepEqual(parseExactRevisionContent(exact).stem, table)
  assert.throws(() => parseRevisionContent(exact))
  assert.throws(() => parseExactRevisionContent({ ...exact, score: 750 }))
  assert.throws(() => parseExactRevisionContent({ ...exact, original_score: { state: 'known', score_units: 451, evidence } }))
  const zero = { ...exact, parts: [], parts_cover_total: false, original_score: { state: 'known_zero', evidence } }
  assert.equal(knownUnits(parseExactRevisionContent(zero).original_score), 0)
  assert.equal(knownUnits(projectLegacyScore(0)), undefined)
  assert.equal(knownUnits(projectLegacyScore(0xffffffff)), undefined)
  assert.throws(() => parseExactRevisionContent({ ...zero,
    original_score: { state: 'known_zero', evidence: { ...evidence, checked_on: '2025-02-29' } } }))
  const partial = { ...exact, original_score: { state: 'known', score_units: 750, evidence },
    parts: [...exact.parts.slice(0, 1), { ...exact.parts[1], original_score: { state: 'unknown' } }] }
  assert.equal(knownUnits(parseExactRevisionContent(partial).original_score), 750)
  assert.equal(parseExactDraftContent({ ...partial, question_type: '' }).question_type, '')
  assert.throws(() => parseExactRevisionContent({ ...partial, question_type: '' }))
})
