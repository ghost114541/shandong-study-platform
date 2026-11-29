import assert from 'node:assert/strict'
import test from 'node:test'
import { MAX_SCORE, parseScoreInput } from '../src/score-input-value.ts'

test('SCORE-A02 rejects unsupported decimals and malformed input', () => {
  for (const value of ['7.5', '12.5', '2.5', '0.5', '.5', '7.']) {
    assert.throws(() => parseScoreInput(value), /只支持整数/)
  }
  for (const value of ['abc', '-1', '0x10', '1e2', 'NaN', 'Infinity']) {
    assert.throws(() => parseScoreInput(value), /非负整数/)
  }
  assert.throws(() => parseScoreInput(''), /真实零分请输入 0/)
  assert.throws(() => parseScoreInput('  '), /真实零分请输入 0/)
})

test('SCORE-A02 keeps explicit zero and refuses values beyond the item or part limit', () => {
  assert.equal(parseScoreInput('0'), 0)
  assert.equal(parseScoreInput('8'), 8)
  assert.equal(parseScoreInput(String(MAX_SCORE)), MAX_SCORE)
  assert.throws(() => parseScoreInput(String(MAX_SCORE + 1)), /超出/)
  assert.throws(() => parseScoreInput('9007199254740993'), /超出/)
  assert.throws(() => parseScoreInput('8', 7), /超出/)
})
