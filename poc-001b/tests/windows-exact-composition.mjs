import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { copyFileSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { promisify } from 'node:util'

const execute = promisify(execFile)
const doc = (text) => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] })
const units = (score_units, evidence) => ({ state: 'known', score_units, evidence })
const unknown = { state: 'unknown' }
const sha256 = (path) => createHash('sha256').update(readFileSync(path)).digest('hex')

export async function verifyExactComposition({ call, invoke, file, location, evidence, zero, legacyRevision, legacyTable,
  outputDir, libraryDir, click, evaluate, until, start, stop, requestClose }) {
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

  for (const [kind, wanted, forbidden] of [
    ['paper', ['STEMFIXTURE12'], ['ANSWERFIXTURE12', 'ANALYSISFIXTURE12']],
    ['answers', ['ANSWERFIXTURE12', 'ANALYSISFIXTURE12'], ['STEMFIXTURE12']],
  ]) {
    const snapshot = await call('preview_single_question', { revisionId: twelve.id, kind })
    assert.equal(snapshot.total_units, 1250)
    assert.equal(snapshot.entries[0].score, 1250)
    assert.ok((await invoke('export_pdf', { revisionId: twelve.id, kind, longSample: false, identity: 'stale' })).error)
    const path = await call('export_pdf', { revisionId: twelve.id, kind, longSample: false, identity: snapshot.identity })
    const preserved = join(resultDir, 'single-v3-' + kind + '.pdf')
    copyFileSync(path, preserved)
    const { stdout } = await execute('pdftotext.exe', ['-layout', '-enc', 'UTF-8', preserved, '-'], { windowsHide: true })
    const text = stdout.replace(/\s/gu, '')
    assert.ok([...wanted, '总分12.5分', '0.5分'].every((value) => text.includes(value)), text)
    assert.ok(forbidden.every((value) => !text.includes(value)), text)
    await execute('pdftoppm.exe', ['-r', '110', '-png', preserved, preserved.slice(0, -4)], { windowsHide: true })
    console.log('Windows v3 single PDF SHA-256 ' + kind + ' ' + sha256(preserved))
  }
  const zeroSingle = await call('preview_single_question', { revisionId: zero.id, kind: 'paper' })
  assert.equal(zeroSingle.total_units, 0)
  console.log('PASS Windows v3 single question PDF: precise units, separated answer and analysis, stale preview rejected')
  for (const [version, id] of [[1, legacyRevision.id], [2, legacyTable.id]]) {
    const kind = 'paper'
    const snapshot = await call('preview_single_question', { revisionId: id, kind })
    assert.equal(snapshot.exact_mode, undefined)
    const sourcePath = await call('export_pdf', { revisionId: id, kind, longSample: false, identity: snapshot.identity })
    const preserved = join(resultDir, 'single-v' + version + '-paper.pdf')
    copyFileSync(sourcePath, preserved)
    const { stdout } = await execute('pdftotext.exe', ['-layout', '-enc', 'UTF-8', preserved, '-'], { windowsHide: true })
    assert.match(stdout.replace(/\s/gu, ''), /无计分练习/u)
    await execute('pdftoppm.exe', ['-r', '110', '-png', preserved, preserved.slice(0, -4)], { windowsHide: true })
    console.log('Windows legacy single PDF SHA-256 v' + version + ' ' + sha256(preserved))
  }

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

  const control = (label, value, index = 0) => evaluate(`(() => {
    const labels = [...document.querySelectorAll('main[aria-label="精确组卷工作区"] label')]
    const row = labels.filter(label => label.firstChild?.textContent.trim() === ${JSON.stringify(label)})[${index}]
    const input = row?.querySelector('input, select')
    if (!input) throw new Error('Missing composition control')
    const value = ${JSON.stringify(value ?? null)}
    if (value !== null) {
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'value').set.call(input, value)
      input.dispatchEvent(new Event(input.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }))
    }
    return input.value
  })()`)
  async function findDraft() {
    return (await call('list_drafts')).find((record) => record.exact_composition_version === 1)
  }
  async function restoreDraft(record) {
    await click('数据管理')
    await until(() => evaluate(`(() => {
      const button = [...document.querySelectorAll('button')].find(button => button.textContent.startsWith('草稿恢复'))
      if (!button) return false
      button.click()
      return true
    })()`), 'exact composition draft list')
    await until(() => evaluate(`(() => {
      const row = document.querySelector('[data-draft-id="${record.id}"]')
      const button = row && [...row.querySelectorAll('button')].find(button => button.textContent.trim() === '恢复草稿')
      if (!button) return false
      button.click()
      return true
    })()`), 'exact composition recovery button')
    await until(() => evaluate("document.querySelector('main[aria-label=精确组卷工作区]') !== null"), 'recovered composition UI')
  }
  async function durable(title) {
    return await until(async () => {
      const record = await findDraft()
      if (record && (await call('load_draft', { id: record.id })).draft.title === title) return record
    }, 'saved exact composition ' + title)
  }
  const addUI = async (id) => {
    await control('固定修订 ID', String(id))
    await click('添加固定修订')
  }
  await click('精确组卷')
  await control('试卷标题', 'Synthetic draft')
  await control('学科或范围', 'Synthetic scope')
  await control('考试时长（分钟）', '75')
  await control('题目间距（mm）', '8')
  await control('每题作答空间（mm）', '18')
  await addUI(quarter.id)
  await addUI(derived.id)
  await addUI(revised.id)
  await click('上移')
  await control('新分组名称', 'Synthetic second group')
  await click('添加分组')
  await control('分组', 'Synthetic second group', 2)
  await control('计分方式', 'custom')
  await control('自定义整题分', '2.5')
  await control('自定义小问分（可选，用 / 分隔）', '1.25 / 1.25')
  await control('自定义整题分', '0.25', 1)
  await control('自定义整题分', '7.5', 2)
  const record = await durable('Synthetic draft')
  const payload = await call('load_draft', { id: record.id })
  assert.deepEqual(payload.draft.items.map(({ revision_id, group, custom }) => [revision_id, group, custom.score_units]),
    [[derived.id, '试题', 250], [quarter.id, '试题', 25], [revised.id, 'Synthetic second group', 750]])
  assert.deepEqual(payload.draft.items[0].custom.part_scores, [125, 125])
  assert.deepEqual(payload.draft.settings, { scope: 'Synthetic scope', duration_minutes: 75,
    gap_mm: 8, answer_space_mm: 18, groups: ['试题', 'Synthetic second group'] })
  assert.equal(payload.resources[0].sources[0].sha256, file.sha256)
  await control('自定义整题分', '2.501')
  await until(() => evaluate("document.body.innerText.includes('草稿保留最近有效内容')"), 'invalid precision is visible')
  assert.deepEqual(await call('load_draft', { id: record.id }), payload)
  await control('自定义整题分', '')
  assert.deepEqual(await call('load_draft', { id: record.id }), payload)
  const token = { id: record.id, sequence: record.sequence }
  const draftWrite = { token: { ...token, sequence: token.sequence + 1 }, object_type: 'composition',
    object_id: record.id, base_revision: null, attachments: [] }
  const { resources: _, ...writePayload } = payload
  assert.equal(await call('put_draft', { draft: { ...draftWrite, payload: { title: 'legacy overwrite' } } }), false)
  assert.ok((await invoke('put_draft', { draft: { ...draftWrite, payload: {
    ...writePayload, draft: { ...payload.draft, items: [pick(987654321, '试题')] },
  } } })).error)
  assert.equal((await invoke('put_draft', { draft: { ...draftWrite, payload: {
    ...writePayload, draft: { ...payload.draft, items: payload.draft.items.map((item, index) => index ? item : { ...item, custom: null }) },
  } } })).error?.kind, 'invalid_content')
  assert.deepEqual(await call('load_draft', { id: record.id }), payload)
  renameSync(originalPath, originalPath + '.missing')
  try { assert.equal((await invoke('load_draft', { id: record.id })).error?.kind, 'file_access') }
  finally { renameSync(originalPath + '.missing', originalPath) }
  const legacy = { title: 'Legacy draft compatibility', settings: { ...settings, groups: ['fixture'] }, items: [
    { revision_id: legacyRevision.id, points: { group: 'fixture', score: 4, part_scores: [] } },
  ] }
  const legacyBefore = await call('list_compositions')
  assert.match((await invoke('save_composition', { draft: legacy, draftToken: token })).error?.message ?? '', /精确组卷/u)
  assert.deepEqual(await call('list_compositions'), legacyBefore)
  assert.ok((await invoke('save_exact_composition', {
    draft: payload.draft, draftToken: { ...token, sequence: token.sequence - 1 },
  })).error)
  assert.ok((await invoke('save_exact_composition', {
    draft: { ...payload.draft, title: 'Modified without autosave' }, draftToken: token,
  })).error)

  await click('数据管理')
  await click('保留草稿并离开')
  const boundBefore = (await call('read_exact_revision', { revisionId: derived.id })).source_snapshot
  await call('link_paper_regions', { questionId: derived.question_id, link: {
    ...location, source_key: '13', regions: [{ page_index: 0, rect: [0.08, 0.08, 0.55, 0.55] }],
  }, correct: true })
  assert.deepEqual(await call('load_draft', { id: record.id }), payload)
  await restoreDraft(record)
  assert.deepEqual((await call('read_exact_revision', { revisionId: derived.id })).source_snapshot, boundBefore)
  assert.equal(await control('自定义整题分'), '2.5')
  await control('试卷标题', 'Synthetic normal close')
  requestClose()
  await click('保留草稿并离开')
  await stop(false, () => {})
  await start()
  await restoreDraft(await durable('Synthetic normal close'))
  await control('试卷标题', 'Synthetic forced exit')
  const last = await durable('Synthetic forced exit')
  await stop(true)
  await start()
  await restoreDraft(last)
  assert.equal(await control('学科或范围'), 'Synthetic scope')
  assert.equal(await control('自定义小问分（可选，用 / 分隔）'), '1.25 / 1.25')
  await click('保存精确组卷')
  await until(() => evaluate("document.querySelector('.composition-paper')?.textContent.includes('10.25')"), 'formal exact UI preview')
  const formallySaved = (await call('list_exact_compositions')).find(({ title }) => title === 'Synthetic forced exit')
  assert.ok(formallySaved)
  const submitted = await call('read_exact_composition', { id: formallySaved.id })
  assert.deepEqual(submitted.items.map((item) => item.selection), payload.draft.items)
  assert.deepEqual(submitted.items[0].locations, payload.resources[0].locations)
  assert.deepEqual(submitted.items[0].score_sources, boundBefore)
  assert.equal(await findDraft(), undefined)
  assert.ok((await invoke('save_exact_composition', { draft: { ...payload.draft, title: 'Synthetic forced exit' },
    draftToken: { id: last.id, sequence: last.sequence },
  })).error)
  await click('新建空白精确组卷')
  await control('已保存精确组卷', formallySaved.id)
  await until(() => evaluate("document.querySelector('.composition-paper')?.textContent.includes('10.25')"), 'reopened fixed composition')
  await click('预览答案卷')
  await until(() => evaluate(`document.querySelector('.composition-paper[aria-label="答案解析卷"]') !== null`), 'answers preview')
  await evaluate("document.querySelector('main[aria-label=精确组卷工作区] input[type=checkbox]').click()")
  await click('导出精确双 PDF')
  await until(() => evaluate("document.body.innerText.includes('双 PDF 已导出')"), 'confirmed UI export')
  await control('试卷标题', 'Synthetic discard')
  const discarded = await durable('Synthetic discard')
  await click('放弃精确组卷草稿')
  await until(async () => !(await call('list_drafts')).some(({ id }) => id === discarded.id), 'explicit discard persisted')
  await control('已保存精确组卷', formallySaved.id)
  await until(() => evaluate("document.querySelector('.composition-paper') !== null"), 'fixed parent opened')
  await control('试卷标题', 'Synthetic backup draft')
  const backupRecord = await durable('Synthetic backup draft')
  assert.equal((await call('load_draft', { id: backupRecord.id })).draft.previous_id, formallySaved.id)
  await click('数据管理')
  await click('保留草稿并离开')
  const legacyToken = { id: randomUUID(), sequence: 1 }
  assert.equal(await call('put_draft', { draft: { token: legacyToken, object_id: legacyToken.id,
    object_type: 'composition', base_revision: null, payload: legacy, attachments: [],
  } }), true)
  assert.deepEqual(await call('load_draft', { id: legacyToken.id }), legacy)
  assert.deepEqual((await call('hydrate_composition_draft', { draft: legacy })).map(({ question }) => question.revision.id), [legacyRevision.id])
  await call('save_composition', { draft: legacy, draftToken: legacyToken })
  assert.ok(!(await call('list_drafts')).some(({ id }) => id === legacyToken.id))
  console.log('PASS Windows exact composition workspace: auto-save, invalid input, stale/changed token, legacy guard, leave/recover, normal close, kill/recover, transactional submit, reopen, confirm/export, discard, backup candidate')
}
