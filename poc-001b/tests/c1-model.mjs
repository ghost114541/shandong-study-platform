import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { cases } from '../output/final002c0/samples.mjs'
import { parseExactRevisionContent, parseRevisionContent } from '../src/model.ts'

const bundle = await build({
  entryPoints: ['src/context-check.tsx'],
  write: false,
  bundle: true,
  platform: 'node',
  format: 'cjs',
  loader: { '.css': 'empty', '.svg': 'text' },
})
const mod = { exports: {} }
const { createRequire } = await import('node:module')
new Function('module', 'exports', 'require', bundle.outputFiles[0].text)(
  mod,
  mod.exports,
  createRequire(import.meta.url),
)
const { appendTemplate } = mod.exports
for (const { id, content } of cases) {
  const before = JSON.stringify(content)
  for (let i = 0; i < 7; i++) {
    const updated = { ...content, ...appendTemplate(content, i) }
    const c = parseExactRevisionContent(updated)
    assert.deepEqual(c.stem.content.slice(0, content.stem.content.length), content.stem.content)
    assert.deepEqual(c.parts, content.parts)
    if (i !== 6) assert.deepEqual(c.answer, content.answer)
    else assert.equal(c.analysis.content.at(-1).content[0].text, '评分依据：')
  }
  assert.equal(JSON.stringify(content), before, id)
}
for (const schema_version of [1, 2]) {
  const c = {
    schema_version,
    question_type: '阅读',
    score: 1,
    parts: [],
    attachments: [],
    stem: cases[0].content.stem,
    answer: null,
    analysis: null,
  }
  if (schema_version === 2) c.stem = cases.find((x) => x.id === 'C14').content.stem
  if (schema_version === 2) c.attachments = cases.find((x) => x.id === 'C14').content.attachments
  for (let i = 0; i < 7; i++)
    assert.equal(parseRevisionContent({ ...c, ...appendTemplate(c, i) }).schema_version, schema_version)
}
console.log('PASS 7 templates x 17 v3 + v1/v2 parser and original unchanged. Model only. No library.')

import { legal } from './c1a1.mjs'
for (const item of legal) parseExactRevisionContent(item)
console.log('PASS legal model',legal.length)
