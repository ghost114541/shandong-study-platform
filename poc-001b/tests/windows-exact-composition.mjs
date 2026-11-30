import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFileSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { promisify } from 'node:util'

const execute = promisify(execFile)
const doc = (text) => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] })
const units = (score_units, evidence) => ({ state: 'known', score_units, evidence })
const unknown = { state: 'unknown' }
const sha256 = (path) => createHash('sha256').update(readFileSync(path)).digest('hex')

export async function verifyExactComposition({ call, invoke, file, location, evidence, zero, legacyRevision, legacyTable, outputDir, libraryDir }) {
  const resultDir = join(resolve(outputDir), 'exact-pdf')
  mkdirSync(resultDir, { recursive: true })
  const newRevision = (key, original_score, extra = {}) => call('save_exact_question', {
    questionId: 'fixed-' + key, newSubject: 'math', source: { ...location, source_key: key },
    contentJson: JSON.stringify({ schema_version: 3, question_type: 'fixture', original_score,
      stem: doc('STEM FIXTURE ' + key), answer: doc('ANSWER FIXTURE ' + key),
      analysis: doc('ANALYSIS FIXTURE ' + key), parts: [], parts_cover_total: false, ...extra }),
  })
  const seven = await newRevision('11', units(750, evidence))
  const twelve = await newRevision('12', units(1250, evidence), {
    unmapped_scores: [{ label: 'SYNTHETIC RUBRIC DETAIL', original_score: units(50, evidence) }],
  })
  const derived = await newRevision('13', unknown, {
    parts_cover_total: true, parts: ['a', 'b'].map((id) => ({
      id, original_score: units(125, evidence),
      prompt: doc('PART STEM ' + id), answer: doc('PART ANSWER ' + id),
    })),
  })
  const quarter = await newRevision('14', units(25, evidence))
  const settings = { scope: '', duration_minutes: null, gap_mm: 4, answer_space_mm: 0, groups: ['fixture', 'B'] }
  const pick = (revision_id, group = 'fixture') => ({ revision_id, group })
  const selected = [seven, twelve, derived, quarter].map(({ id }) => pick(id))
  const fields = { title: 'Synthetic score acceptance', settings, mode: 'original', items: selected }
  const save = (patch = {}) => call('save_exact_composition', { draft: { ...fields, ...patch } })
  const comparePreview = async (id) => {
    const pair = await call('preview_composition', { id })
    const scores = (page) => page.entries.map((entry) => [entry.revision_id, entry.score, entry.parts.map((part) => part.score)])
    assert.deepEqual(scores(pair.paper), scores(pair.answers))
    assert.equal(pair.paper.total_units, pair.answers.total_units)
    return pair
  }
  const args = (paper, pair) => ({
    id: paper.header.id, identity: pair.identity, confirmed: false,
    scoring: paper.mode === 'practice' ? { mode: 'practice' } : { mode: 'exact_pair', confirmation: {
      paper_id: paper.header.id, identity: pair.identity, mode: paper.mode, total_units: paper.total_units ?? 0,
    } },
  })
  const exportPair = async (paper, pair, name) => {
    const files = await call('export_composition', args(paper, pair))
    assert.ok(files.paper && files.answers)
    assert.equal(dirname(files.paper), dirname(files.answers))
    const local = [files.paper, files.answers].map((path, i) => {
      const preserved = join(resultDir, name + (i ? '-answers.pdf' : '-paper.pdf'))
      copyFileSync(path, preserved)
      console.log('Windows exact PDF SHA-256 ' + name + (i ? ' answers ' : ' paper ') + sha256(preserved))
      return preserved
    })
    const text = await Promise.all(local.map(async (path) => {
      const { stdout } = await execute('pdftotext.exe', ['-layout', '-enc', 'UTF-8', path, '-'], { windowsHide: true })
      const prefix = path.slice(0, -4)
      await execute('pdftoppm.exe', ['-r', '110', '-png', path, prefix], { windowsHide: true })
      return stdout.replace(/\s/gu, '')
    }))
    return { text, outputRoot: dirname(dirname(files.paper)) }
  }

  for (const draft of [
    { ...fields, items: [pick(quarter.id, 'B'), pick(seven.id)] },
    { ...fields, items: [pick(seven.id), pick(seven.id)] },
    { ...fields, items: [pick(987654321)] },
    { ...fields, items: [{ ...pick(seven.id), custom: { score_units: 1250 } }] },
    { ...fields, total_units: 9999 },
  ]) assert.ok((await invoke('save_exact_composition', { draft })).error)
  const formal = await save()
  assert.equal(formal.snapshot_version, 2)
  assert.equal(formal.total_units, 2275)
  assert.deepEqual(formal.items.map((item) => item.score.score_units), [750, 1250, 250, 25])
  assert.equal(formal.items[2].score.source, 'derived_from_parts')
  assert.deepEqual(formal.items[2].part_scores, [125, 125])
  assert.equal(formal.items[1].content.unmapped_scores[0].original_score.score_units, 50)
  assert.deepEqual(await call('read_exact_composition', { id: formal.header.id }), formal)

  const formalPair = await comparePreview(formal.header.id)
  const formalOutput = await exportPair(formal, formalPair, 'original-22.75')
  for (const text of formalOutput.text) {
    for (const phrase of ['原卷计分', '总分22.75分', '7.5分', '12.5分', '2.5分', '0.25分', '1.25分', '0.5分']) {
      assert.ok(text.includes(phrase), phrase + ': ' + text)
    }
  }
  assert.ok(formalOutput.text[0].includes('STEMFIXTURE11') && !formalOutput.text[0].includes('ANSWERFIXTURE11'))
  assert.ok(formalOutput.text[1].includes('ANSWERFIXTURE11') && !formalOutput.text[1].includes('STEMFIXTURE11'))
  assert.ok(formalOutput.text[1].includes('PARTANSWERa') && !formalOutput.text[0].includes('PARTANSWERa'))

  const revised = await call('save_exact_question', { questionId: seven.question_id, expectedCurrent: seven.id,
    contentJson: JSON.stringify({ ...seven.content, stem: doc('LATER REVISION') }) })
  await call('link_paper_regions', { questionId: seven.question_id,
    link: { ...location, source_key: '11', regions: [{ page_index: 0, rect: [0.2, 0.2, 0.6, 0.6] }] }, correct: true })
  assert.deepEqual(await call('read_exact_composition', { id: formal.header.id }), formal)
  assert.equal((await comparePreview(formal.header.id)).identity, formalPair.identity)
  const replacement = await save({ previous_id: formal.header.id, items: [pick(revised.id), ...selected.slice(1)] })
  const newPair = await comparePreview(replacement.header.id)
  const stale = args(formal, formalPair)
  assert.ok((await invoke('export_composition', { ...stale, id: replacement.header.id })).error)
  assert.ok((await invoke('export_composition', { ...stale, id: replacement.header.id, identity: newPair.identity })).error)

  const mixed = await save({ items: [pick(legacyRevision.id), pick(legacyTable.id), pick(zero.id)] })
  const mixedPair = await comparePreview(mixed.header.id)
  assert.equal(mixed.total_units, null)
  assert.deepEqual(mixedPair.paper.entries.map((entry) => entry.score), [null, null, 0])
  assert.ok(String((await invoke('export_composition', args(mixed, mixedPair))).error).includes('未知'))
  assert.ok((await invoke('export_composition', { ...args(mixed, mixedPair), scoring: { mode: 'practice' } })).error)
  const zeroPaper = await save({ items: [pick(zero.id)] })
  assert.equal(zeroPaper.total_units, 0)
  const zeroOutput = await exportPair(zeroPaper, await comparePreview(zeroPaper.header.id), 'real-zero')
  assert.ok(zeroOutput.text.every((text) => text.includes('总分0分') && !text.includes('分值未知')))

  const practice = await save({ previous_id: mixed.header.id, items: [pick(legacyTable.id), pick(derived.id)], mode: 'practice' })
  const practicePair = await comparePreview(practice.header.id)
  assert.ok(practicePair.paper.entries.every(({ score, parts }) => score === null && parts.every((part) => part.score === null)))
  const practiceOutput = await exportPair(practice, practicePair, 'mixed-practice')
  assert.ok(practiceOutput.text.every((text) => text.includes('无计分练习') && !text.includes('1.25分') && !text.includes('总分')))

  const custom = await save({ mode: 'custom', items: [
    { ...pick(legacyTable.id), custom: { score_units: 25 } },
    { ...pick(seven.id), custom: { score_units: 800 } },
  ] })
  assert.equal(custom.total_units, 825)
  assert.equal(custom.items[1].content.original_score.score_units, 750)
  const customOutput = await exportPair(custom, await comparePreview(custom.header.id), 'mixed-custom')
  assert.ok(customOutput.text.every((text) => text.includes('自定义计分') && text.includes('总分8.25分')))
  assert.ok((await call('list_exact_compositions')).some(({ id }) => id === formal.header.id))
  assert.ok(!(await call('list_compositions')).some(({ id }) => id === formal.header.id))

  const originalPath = join(libraryDir, 'paper-pdfs', file.sha256.slice(0, 2), file.sha256)
  const original = readFileSync(originalPath)
  try {
    renameSync(originalPath, originalPath + '.missing')
    try {
      assert.equal((await invoke('read_exact_composition', { id: formal.header.id })).error?.kind, 'file_access')
      assert.ok((await invoke('export_composition', args(formal, formalPair))).error)
    } finally { renameSync(originalPath + '.missing', originalPath) }
    writeFileSync(originalPath, Buffer.alloc(original.length, 88))
    assert.equal((await invoke('read_exact_composition', { id: formal.header.id })).error?.kind, 'attachment_hash_mismatch')
    assert.ok((await invoke('export_composition', args(formal, formalPair))).error)
  } finally { writeFileSync(originalPath, original) }

  const bad = await newRevision('15', units(25, evidence), {
    answer: { type: 'doc', content: [{ type: 'blockMath', attrs: { latex: '\\invalidSyntheticFormula' } }] },
  })
  const failed = await save({ items: [pick(bad.id)] })
  const failingPair = await comparePreview(failed.header.id)
  const before = readdirSync(formalOutput.outputRoot).sort()
  const failure = await invoke('export_composition', args(failed, failingPair))
  assert.ok(String(failure.error).includes('无法排版的公式'),
    'invalid answer formula must fail after generating the question PDF: ' + JSON.stringify(failure))
  assert.deepEqual(readdirSync(formalOutput.outputRoot).sort(), before)
  console.log('PASS Windows v3 fixed composition and PDF: 22.75 original, 1.25+1.25 derived, unmapped, zero versus unknown, mixed v1/v2/v3, custom/practice, stale confirmation, frozen revisions/sources, missing/tampered PDF, answer failure rolls back pair')
}
