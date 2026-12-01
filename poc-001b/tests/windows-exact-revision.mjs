import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { verifyExactComposition } from './windows-exact-composition.mjs'
import { readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { promisify } from 'node:util'

const execute = promisify(execFile)

export function fixturePdf(path, markings) {
  const operations = markings.map(({ text, y, x = 85 }) => {
    assert.match(text, /^[ -~]+$/)
    const literal = text.replace(/[\\()]/g, '\\$&')
    return `BT /F1 14 Tf ${x} ${Math.round(842 * (1 - y))} Td (${literal}) Tj ET`
  }).join('\n')
  const objects = [
    '<</Type /Catalog /Pages 2 0 R>>',
    '<</Type /Pages /Kids [3 0 R] /Count 1>>',
    '<</Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources <</Font <</F1 5 0 R>>>> /Contents 4 0 R>>',
    `<</Length ${operations.length}>>\nstream\n${operations}\nendstream`,
    '<</Type /Font /Subtype /Type1 /BaseFont /Helvetica>>',
  ]
  let pdf = '%PDF-1.4\n'
  const offsets = [0]
  for (const [index, object] of objects.entries()) {
    offsets.push(pdf.length)
    pdf += (index + 1) + ' 0 obj\n' + object + '\nendobj\n'
  }
  const start = pdf.length
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  pdf += offsets.slice(1).map((offset) => String(offset).padStart(10, '0') + ' 00000 n \n').join('')
  pdf += `trailer\n<</Size ${objects.length + 1} /Root 1 0 R>>\nstartxref\n` + start + '\n%%EOF\n'
  writeFileSync(path, pdf, 'ascii')
}

export function assertRubricRegion(geometry, anchor, region) {
  const line = [...geometry.matchAll(/<line ([^>]*)>([\s\S]*?)<\/line>/g)]
    .find((match) => match[2].includes('>' + anchor + '</word>'))
  assert.ok(line, anchor)
  const coordinates = [...line[1].matchAll(/(?:xMin|yMin|xMax|yMax)="([\d.]+)"/g)].map((match) => Number(match[1]))
  const [x0, y0, x1, y1] = region.rect
  assert.ok(coordinates[0] >= 595 * x0 && coordinates[1] >= 842 * y0
    && coordinates[2] <= 595 * x1 && coordinates[3] <= 842 * y1, anchor)
}

export async function verifyExactRevision({ click, invoke, call, evaluate, until, start, stop, pid, requestClose, outputDir, libraryDir, legacyContent, legacyRevision }) {
  const questionId = 'score-upgrade-test'
  const pdfPath = join(resolve(outputDir), 'synthetic-original.pdf')
  fixturePdf(pdfPath, [
    { text: 'SYNTHETIC RUBRIC 7.5 points', y: 0.16 },
    { text: 'SYNTHETIC RUBRIC 12.5 points', y: 0.21 },
    { text: 'HISTORICAL 0.25 points', y: 0.31, x: 125 },
    { text: 'EXPLICIT ZERO 0 points', y: 0.37 },
  ])
  const { stdout: rubric } = await execute('pdftotext.exe', ['-layout', '-enc', 'UTF-8', pdfPath, '-'], { windowsHide: true })
  assert.match(rubric, /HISTORICAL 0\.25 points/)
  const pendingImport = call('import_paper_pdf', { input: {
    title: 'Synthetic scoring source', subject_id: 'math', role: 'original',
  } })
  const [, file] = await Promise.all([
    execute('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', 'tests/windows-pdf-dialog.ps1',
      '-AppProcess', String(pid()), '-Title', '导入试卷 PDF', '-Filename', pdfPath], { windowsHide: true, timeout: 30000 }),
    pendingImport,
  ])
  const location = { file_id: file.id, source_key: '1', regions: [{ page_index: 0, rect: [0.1, 0.1, 0.5, 0.5] }] }
  await call('link_paper_regions', { questionId, link: location, correct: false })
  console.log('Windows v3: synthetic source imported and linked')
  const evidence = { paper_id: file.paper_id, paper_file_id: file.id, page: 1,
    checked_on: '2024-02-29', basis: 'Synthetic rubric', method: 'Fixture inspection' }
  const exactDraft = {
    schema_version: 3, question_type: legacyContent.question_type, stem: legacyContent.stem,
    original_score: { state: 'known', score_units: 750, evidence },
    parts_cover_total: false, parts: [], attachments: legacyContent.attachments,
  }
  async function rejectLegacyConsumption(id, base, source) {
    const draftToken = { id: randomUUID(), sequence: 2 }
    const payload = { content: exactDraft, ...(source ? { new_subject: 'math', source } : {}) }
    const draft = { token: draftToken, object_id: id, object_type: 'question', base_revision: base,
      payload, attachments: exactDraft.attachments.map(({ id }) => id) }
    const legacy = { questionId: id, contentJson: JSON.stringify(legacyContent), draftToken }
    const command = base ? 'save_user_revision' : 'create_question'
    const args = { ...legacy, ...(base ? { expectedCurrent: base } : { subjectId: 'math', source }) }
    assert.equal(await call('put_draft', { draft }), true)
    assert.equal((await invoke(command, args)).error?.kind, 'conflict')
    assert.deepEqual(await call('load_draft', { id: draftToken.id }), payload)
    const probe = new DatabaseSync(join(libraryDir, 'study.sqlite3'), { readOnly: true })
    try {
      const current = probe.prepare('SELECT id FROM current_question_revision WHERE question_id=?').get(id)
      assert.equal(current?.id ?? null, base)
      const links = probe.prepare('SELECT attachment_id FROM draft_attachment WHERE draft_id=? ORDER BY attachment_id')
        .all(draftToken.id).map((row) => row.attachment_id)
      assert.deepEqual(links, [...draft.attachments].sort())
    } finally { probe.close() }
    const exact = { questionId: id, expectedCurrent: base, newSubject: payload.new_subject,
      source, contentJson: JSON.stringify(exactDraft), draftToken }
    const stale = { ...draftToken, sequence: 1 }
    assert.equal((await invoke('discard_draft', { token: stale, kind: 'question', target: id })).error?.kind, 'conflict')
    assert.equal((await invoke('save_exact_question', { ...exact, draftToken: stale })).error?.kind, 'conflict')
    assert.equal((await invoke('save_exact_question', { ...exact, draftToken: { ...draftToken, sequence: 3 } })).error?.kind, 'conflict')
    assert.equal((await invoke('save_exact_question', { ...exact, contentJson: JSON.stringify({ ...exactDraft, question_type: 'altered' }) })).error?.kind, 'conflict')
    if (source) {
      assert.equal((await invoke('save_exact_question', { ...exact, newSubject: 'physics' })).error?.kind, 'conflict')
      assert.equal((await invoke('save_exact_question', { ...exact, source: { ...source, source_key: '99' } })).error?.kind, 'conflict')
      const submitted = await call('save_exact_question', exact)
      assert.equal(submitted.content.original_score.score_units, 750)
      assert.ok((await invoke('save_exact_question', exact)).error)
      assert.equal(await call('put_draft', { draft: { ...draft, token: { ...draftToken, sequence: 3 } } }), false)
    } else {
      await call('discard_draft', { token: draftToken, kind: 'question', target: id })
      assert.equal((await invoke('discard_draft', { token: draftToken, kind: 'question', target: id })).error?.kind, 'conflict')
    }
    assert.ok(!(await call('list_drafts')).some(({ id }) => id === draftToken.id))
  }
  await rejectLegacyConsumption(questionId, legacyRevision.id)
  await rejectLegacyConsumption('exact-new-draft', null, { ...location, source_key: '3' })
  const forged = { ...exactDraft, original_score: { state: 'historical_positive', stored_points: 999 } }
  assert.equal((await invoke('save_exact_question', {
    questionId, expectedCurrent: legacyRevision.id, contentJson: JSON.stringify(forged),
  })).error?.kind, 'invalid_content')
  assert.equal((await invoke('save_exact_question', {
    questionId: 'invented-history', newSubject: 'math',
    contentJson: JSON.stringify({ ...forged, original_score: { state: 'historical_zero' } }),
  })).error?.kind, 'invalid_content')
  assert.equal((await invoke('put_draft', { draft: {
    token: { id: randomUUID(), sequence: 1 }, object_type: 'question', object_id: questionId,
    base_revision: legacyRevision.id, attachments: exactDraft.attachments.map(({ id }) => id), payload: { content: forged },
  } })).error?.kind, 'invalid_content')
  console.log('PASS Windows v3 draft IPC: legacy append/create rejected, revisions/drafts/attachments preserved, exact payload/subject/source bound, stale/replay rejected, explicit discard accepted')
  async function assertFrozen() {
    await until(() => evaluate("document.querySelector('[aria-label=精确试题编辑区]')?.inert"), 'editor frozen')
    assert.equal(await evaluate(`(() => {
      const area = document.querySelector('[aria-label=精确试题编辑区]')
      const editor = area.querySelector('[aria-label=题目内容]')
      const type = area.querySelector('[aria-label=精确题型]')
      type.focus()
      const fieldsDisabled = [...area.querySelectorAll('input,select,button,textarea')].every(node => node.matches(':disabled'))
      return fieldsDisabled && editor.contentEditable === 'false' && document.activeElement !== type
        && [...document.querySelectorAll('nav.workspace-switch button')].every(node => node.disabled)
    })()`), true)
  }
  const fill = (label, value, select = false) => until(() => evaluate(`(() => {
    const field = document.querySelector('[aria-label=' + JSON.stringify(${JSON.stringify(label)}) + ']')
    if (!field) return false
    const prototype = ${select ? 'HTMLSelectElement' : 'HTMLInputElement'}.prototype
    Object.getOwnPropertyDescriptor(prototype, 'value').set.call(field, ${JSON.stringify(value)})
    field.dispatchEvent(new Event('input',{bubbles:true}))
    field.dispatchEvent(new Event('change',{bubbles:true}))
    return true
  })()`), label)
  const open = async () => {
    await click('精确分值编辑')
    await fill('试题 ID', questionId)
    await click('读取精确编辑')
    await assertFrozen()
    await until(() => evaluate("document.body.innerText.includes('已读取修订')"), 'load current exact editor')
  }
  const content = async () => (await call('current_exact_revision', { questionId })).content
  const verifyValue = (units) => until(async () => {
    const result = await invoke('current_exact_revision', { questionId })
    return result.value?.content.original_score.score_units === units && result.value
  }, 'persisted exact units ' + units)

  await open()
  await fill('整题状态', 'known', true)
  for (const [label, value] of Object.entries({
    分值: '7.5', '原卷 ID': file.paper_id, 'PDF 版本 ID': file.id, 页码: '1',
    核对依据: 'Original synthetic rubric', 核对日期: '2024-02-29', 核对方式: 'Fixture inspection',
  })) await fill('整题' + label, value)
  await click('保存精确修订')
  await assertFrozen()
  const original = await verifyValue(750)
  await until(() => evaluate("document.body.innerText.includes('已保存精确修订')"), 'saved UI status')
  assert.equal(await evaluate("[...document.querySelectorAll('button')].find(button => button.textContent === '保存精确修订').disabled"), true)
  assert.equal(original.source_snapshot[0].sha256, file.sha256)
  assert.equal(original.content.attachments.length, legacyContent.attachments.length)
  await stop()
  await start()
  assert.equal((await content()).original_score.score_units, 750)
  console.log('Windows v3: UI 7.5 saved and reloaded after restart')
  const revised = { ...location, regions: [{ page_index: 0, rect: [0.2, 0.2, 0.6, 0.6] }] }
  await call('link_paper_regions', { questionId, link: revised, correct: true })
  assert.deepEqual((await call('read_exact_revision', { revisionId: original.id })).source_snapshot, original.source_snapshot)
  await open()
  await fill('整题分值', '12.5')
  await fill('整题PDF 版本 ID', 'missing-fixture-file')
  await click('保存精确修订')
  await assertFrozen()
  await until(() => evaluate("!document.querySelector('[aria-label=精确试题编辑区]').inert && !!document.querySelector('main [role=alert]')"), 'failed save enabled')
  assert.equal(await evaluate("document.querySelector('[aria-label=整题分值]').value"), '12.5')
  assert.equal(await evaluate(`document.querySelector('[aria-label="整题PDF 版本 ID"]').value`), 'missing-fixture-file')
  assert.equal((await content()).original_score.score_units, 750)
  await fill('整题PDF 版本 ID', file.id)
  await click('保存精确修订')
  await assertFrozen()
  const newer = await verifyValue(1250)
  assert.equal(newer.base_revision_id, original.id)
  assert.notDeepEqual(newer.source_snapshot, original.source_snapshot)
  assert.equal((await call('read_exact_revision', { revisionId: original.id })).content.original_score.score_units, 750)
  assert.ok(await call('read_revision', { revisionId: legacyRevision.id }))
  const append = (value) => invoke('save_exact_question', {
    questionId, expectedCurrent: newer.id, contentJson: JSON.stringify(value),
  })
  assert.equal((await append({ ...newer.content, original_score: { ...newer.content.original_score, score_units: 25.1 } })).error?.kind, 'invalid_content')
  assert.equal((await append({ ...newer.content, original_score: { ...newer.content.original_score, evidence: { ...newer.content.original_score.evidence, paper_file_id: 'bad' } } })).error?.kind, 'invalid_content')
  assert.equal((await invoke('save_user_revision', { questionId, expectedCurrent: newer.id, contentJson: JSON.stringify(legacyContent) })).error?.kind, 'unsupported_content')
  await fill('整题分值', '0.25')
  await until(() => evaluate("document.body.innerText.includes('草稿已安全保存')"), 'exact autosave')
  const drafts = await call('list_drafts')
  const saved = await Promise.all(drafts.filter((draft) => draft.object_id === questionId).map((draft) => call('load_draft', { id: draft.id })))
  assert.ok(saved.some((draft) => draft.content?.original_score?.score_units === 25))
  await fill('整题分值', '0.251')
  await until(() => evaluate("document.body.innerText.includes('当前输入未通过校验')"), 'invalid fractional precision blocked')
  assert.equal(await evaluate("document.querySelector('[aria-label=整题分值]').value"), '0.251')
  assert.equal(await evaluate("[...document.querySelectorAll('button')].find(button => button.textContent === '保存精确修订').disabled"), true)
  assert.equal((await content()).original_score.score_units, 1250)
  assert.equal((await call('load_draft', { id: drafts.find(({ object_id }) => object_id === questionId).id })).content.original_score.score_units, 25)
  await fill('整题分值', '0.25')
  async function restoreDraft() {
    await start()
    await click('数据管理')
    await until(() => evaluate(`(() => {
      const button = [...document.querySelectorAll('button')].find(button => button.textContent.startsWith('草稿恢复'))
      if (!button) return false
      button.click()
      return true
    })()`), 'draft list')
    const currentDrafts = await call('list_drafts')
    for (const draft of currentDrafts.filter((entry) => entry.object_id === questionId)) {
      const payload = await call('load_draft', { id: draft.id })
      if (payload.content?.original_score?.score_units !== 25) continue
      await until(() => evaluate(`(() => {
        const row = [...document.querySelectorAll('[data-draft-id]')].find(row => row.dataset.draftId === ${JSON.stringify(draft.id)})
        const button = row && [...row.querySelectorAll('button')].find(button => button.textContent.trim() === '恢复草稿')
        if (!button) return false
        button.click()
        return true
      })()`), 'restore precise draft')
      break
    }
    await until(() => evaluate("document.querySelector('[aria-label=整题分值]')?.value === '0.25'"), 'recovered draft 0.25')
  }
  requestClose()
  await click('保留草稿并离开')
  await stop(false, () => {})
  await restoreDraft()
  assert.equal((await content()).original_score.score_units, 1250)
  await until(() => evaluate("document.body.innerText.includes('草稿已安全保存')"), 'restored draft durable')
  await stop(true)
  await restoreDraft()
  console.log('PASS Windows v3 editor: delayed IPC freezes loading/saving and navigation, failed save keeps edits, successful save clears dirty, normally closed and forcibly closed exact drafts recover')
  await click('保存精确修订')
  const submitted = await verifyValue(25)
  const review = { reviewer: 'Synthetic Windows test operator', checked_on: '2024-02-29',
    evidence: 'Synthetic test case with explicit answer content', verdict: 'passed' }
  assert.equal((await invoke('record_revision_review', { revisionId: submitted.id, input: review })).error?.kind, 'invalid_content')
  const complete = await call('save_exact_question', { questionId, expectedCurrent: submitted.id,
    contentJson: JSON.stringify({ ...submitted.content, answer: {
      type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'SYNTHETIC REVIEWED ANSWER' }] }],
    } }) })
  assert.equal((await call('record_revision_review', { revisionId: complete.id, input: review })).review_status, 'passed')
  const next = await call('save_exact_question', { questionId, expectedCurrent: complete.id, contentJson: JSON.stringify(complete.content) })
  assert.equal((await call('revision_review', { revisionId: next.id })).review_status, 'unreviewed')
  assert.equal((await call('revision_review', { revisionId: complete.id })).review_status, 'passed')
  assert.equal((await append(newer.content)).error?.kind, 'conflict')
  assert.equal((await invoke('save_exact_question', {
    questionId, expectedCurrent: next.id,
    contentJson: JSON.stringify({ ...next.content, source_snapshot: original.source_snapshot }),
  })).error?.kind, 'invalid_content')
  const v2 = JSON.parse(readFileSync(new URL('./dev013-table.json', import.meta.url), 'utf8'))
  const table = await call('create_question', { questionId: 'legacy-v2', subjectId: 'math', contentJson: JSON.stringify(v2) })
  assert.deepEqual((await call('read_revision', { revisionId: table.id })).revision.content.stem, v2.stem)
  const exactTable = { schema_version: 3, question_type: v2.question_type, stem: v2.stem,
    original_score: { state: 'unknown' }, parts_cover_total: false, parts: [] }
  const unknown = await call('save_exact_question', {
    questionId: 'exact-table', newSubject: 'math', contentJson: JSON.stringify(exactTable),
  })
  assert.deepEqual((await call('read_exact_revision', { revisionId: unknown.id })).content.stem, v2.stem)
  const zero = await call('save_exact_question', {
    questionId: 'exact-zero', newSubject: 'math', source: { ...location, source_key: '2' },
    contentJson: JSON.stringify({ ...exactTable, original_score: { state: 'known_zero', evidence: newer.content.original_score.evidence },
      parts: [{ id: 'a', prompt: exactTable.stem, original_score: { state: 'unknown' } }], parts_cover_total: true }),
  })
  assert.equal((await call('read_exact_revision', { revisionId: zero.id })).content.original_score.state, 'known_zero')
  if (process.env.KNOWPAPER_TEST_HISTORICAL_CHECK === '1') {
    const legacyQuestionId = 'synthetic-historical-check'
    const old = await call('create_question', {
      questionId: legacyQuestionId, subjectId: 'math', contentJson: JSON.stringify({ ...legacyContent, score: 0 }),
    })
    const legacy = await call('read_revision', { revisionId: old.id })
    const originalRegion = { ...location, source_key: 'score-check-fixture' }
    const { stdout: geometry } = await execute('pdftotext.exe', ['-bbox-layout', pdfPath, '-'], { windowsHide: true })
    assertRubricRegion(geometry, 'HISTORICAL', originalRegion.regions[0])
    await call('link_paper_regions', { questionId: legacyQuestionId, link: originalRegion, correct: false })
    const pending = await call('save_exact_question', { questionId: legacyQuestionId, expectedCurrent: old.id,
      contentJson: JSON.stringify({ ...exactDraft, original_score: { state: 'historical_zero' } }),
    })
    assert.equal(pending.content.original_score.state, 'historical_zero')
    assert.equal(pending.historical_verifications, undefined)
    const pendingPreview = await call('preview_single_question', { revisionId: pending.id, kind: 'paper' })
    assert.equal(pendingPreview.total_units, undefined)
    assert.equal(pendingPreview.entries[0].score, null)
    const check = { historical_revision_id: old.id, part_id: null, stored_points: 0,
      reason: 'Legacy trial stored 0 when the original score was blank',
      verifier: 'Synthetic fixture operator', independent_evidence: 'Original synthetic rubric contains 0.25 at the first designated region' }
    const checkedContent = { ...exactDraft, original_score: { state: 'known', score_units: 25, evidence } }
    const saveChecked = (base, fields = {}) => invoke('save_exact_question', {
      questionId: legacyQuestionId, expectedCurrent: base, contentJson: JSON.stringify(checkedContent),
      historicalChecks: [check], ...fields,
    })
    for (const invalid of [{ stored_points: 4 }, { historical_revision_id: legacyRevision.id },
      { part_id: 'other-part' }, { independent_evidence: '' }]) {
      assert.equal((await saveChecked(pending.id, { historicalChecks: [{ ...check, ...invalid }] })).error?.kind, 'invalid_content')
    }
    const draftToken = { id: randomUUID(), sequence: 1 }
    assert.equal(await call('put_draft', { draft: { token: draftToken, object_id: legacyQuestionId,
      object_type: 'question', base_revision: pending.id, attachments: exactDraft.attachments.map(({ id }) => id),
      payload: { content: checkedContent, historical_checks: [check] },
    } }), true)
    assert.equal((await saveChecked(pending.id, {
      draftToken, historicalChecks: [{ ...check, verifier: 'Different operator' }],
    })).error?.kind, 'conflict')
    assert.equal((await call('load_draft', { id: draftToken.id })).historical_checks[0].verifier, check.verifier)
    const result = await saveChecked(pending.id, { draftToken })
    assert.ifError(result.error)
    const confirmed = result.value
    assert.ok(!(await call('list_drafts')).some(({ id }) => id === draftToken.id))
    const first = confirmed.historical_verifications[0]
    assert.equal(first.conclusion, 'confirmed_placeholder')
    assert.equal(first.historical_question_id, legacyQuestionId)
    assert.match(first.historical_sha256, /^[0-9a-f]{64}$/)
    assert.equal(first.corrected_score.score_units, 25)
    assert.equal(first.source.sha256, file.sha256)
    assert.deepEqual(first.source.occurrences[0].region, originalRegion.regions[0])
    assert.deepEqual(await call('read_revision', { revisionId: old.id }), legacy)
    assert.equal((await call('revision_review', { revisionId: confirmed.id })).review_status, 'unreviewed')
    const reviewedContent = { ...checkedContent, answer: {
      type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'SYNTHETIC HISTORICAL ANSWER' }] }],
    } }
    const edit = (base, fields = {}) => invoke('save_exact_question', {
      questionId: legacyQuestionId, expectedCurrent: base, contentJson: JSON.stringify(reviewedContent), ...fields,
    })
    const ordinary = await edit(confirmed.id)
    assert.ifError(ordinary.error)
    assert.deepEqual(ordinary.value.source_snapshot, confirmed.source_snapshot)
    assert.deepEqual(ordinary.value.content.original_score, first.corrected_score)
    assert.equal(ordinary.value.historical_verifications, undefined)
    assert.equal((await call('record_revision_review', { revisionId: ordinary.value.id, input: review })).review_status, 'passed')
    const fixed = await call('save_exact_composition', { draft: {
      title: 'P1-09 fixed historical source', mode: 'original',
      settings: { scope: '', duration_minutes: null, gap_mm: 4, answer_space_mm: 0, groups: ['fixture'] },
      items: [{ revision_id: confirmed.id, group: 'fixture' }],
    } })
    const changedRegion = { ...originalRegion, regions: [{ page_index: 0, rect: [0.2, 0.2, 0.6, 0.6] }] }
    assertRubricRegion(geometry, 'HISTORICAL', changedRegion.regions[0])
    await call('link_paper_regions', { questionId: legacyQuestionId, link: changedRegion, correct: true })
    assert.equal((await saveChecked(ordinary.value.id)).error?.kind, 'invalid_content')
    assert.equal((await edit(ordinary.value.id)).error?.kind, 'invalid_content')
    assert.equal((await edit(ordinary.value.id, { historicalChecks: [] })).error?.kind, 'invalid_content')
    assert.equal((await edit(ordinary.value.id, { historicalChecks: [{ ...check,
      independent_evidence: 'Different text carrying the old basis' }] })).error?.kind, 'invalid_content')

    const onlyOldPdf = join(resolve(outputDir), 'different-version.pdf')
    fixturePdf(onlyOldPdf, [{ text: 'NEW VERSION HISTORICAL 0.25 points', y: 0.31, x: 125 }])
    const alternateImport = call('import_paper_pdf', { input: {
      title: 'Synthetic scoring source', paper_id: file.paper_id, subject_id: 'math', role: 'original',
    } })
    const [, alternate] = await Promise.all([
      execute('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', 'tests/windows-pdf-dialog.ps1',
        '-AppProcess', String(pid()), '-Title', '导入试卷 PDF', '-Filename', onlyOldPdf], { windowsHide: true, timeout: 30000 }),
      alternateImport,
    ])
    assert.notEqual(alternate.sha256, file.sha256)
    const oldClaimsNewVersion = { ...checkedContent, original_score: { ...checkedContent.original_score,
      evidence: { ...evidence, paper_file_id: alternate.id } } }
    assert.ok((await edit(ordinary.value.id, { contentJson: JSON.stringify(oldClaimsNewVersion) })).error)
    await call('link_paper_regions', { questionId: legacyQuestionId, link: { ...changedRegion, file_id: alternate.id }, correct: false })
    for (const fields of [{}, { retainHistoricalSources: true }, { historicalChecks: [check] }]) {
      assert.equal((await edit(ordinary.value.id, { ...fields,
        contentJson: JSON.stringify(oldClaimsNewVersion) })).error?.kind, 'invalid_content')
    }
    const fake = { ...checkedContent, original_score: { ...checkedContent.original_score,
      evidence: { ...evidence, paper_id: 'other-paper' } } }
    assert.equal((await edit(ordinary.value.id, { contentJson: JSON.stringify(fake) })).error?.kind, 'invalid_content')
    const keepToken = { id: randomUUID(), sequence: 1 }
    assert.equal(await call('put_draft', { draft: { token: keepToken, object_id: legacyQuestionId,
      object_type: 'question', base_revision: ordinary.value.id, attachments: exactDraft.attachments.map(({ id }) => id),
      payload: { content: reviewedContent, retain_historical_sources: true },
    } }), true)
    assert.equal((await edit(ordinary.value.id, { draftToken: keepToken })).error?.kind, 'invalid_content')
    assert.equal((await call('load_draft', { id: keepToken.id })).retain_historical_sources, true)
    await call('discard_draft', { token: keepToken, kind: 'question', target: legacyQuestionId })

    await click('精确分值编辑')
    await fill('试题 ID', legacyQuestionId)
    await click('读取精确编辑')
    await until(() => evaluate("document.body.innerText.includes('已读取修订')"), 'load historical exact editor')
    await fill('精确题型', 'SYNTHETIC P1-09 EDIT')
    await click('保存精确修订')
    await until(() => evaluate("document.querySelector('main [role=alert]')?.textContent.includes('重新核验') || document.querySelector('main [role=alert]')?.textContent.includes('来源区域')"), 'omitted historical evidence refused in editor')
    await evaluate(`[...document.querySelectorAll('label')].find(label => label.textContent === '保留原历史来源快照').querySelector('input').click()`)
    await click('保存精确修订')
    await until(() => evaluate("document.body.innerText.includes('已选择沿用原历史来源快照')"), 'retained historical snapshot acknowledged')
    const plain = await call('current_exact_revision', { questionId: legacyQuestionId })
    assert.equal(plain.historical_verifications, undefined)
    assert.deepEqual(plain.source_snapshot, confirmed.source_snapshot)
    assert.equal((await call('revision_review', { revisionId: plain.id })).review_status, 'unreviewed')
    assert.equal((await call('revision_review', { revisionId: ordinary.value.id })).review_status, 'passed')
    assert.deepEqual((await call('read_exact_revision', { revisionId: confirmed.id })).historical_verifications, [first])

    const unverified = await edit(plain.id, { contentJson: JSON.stringify({
      ...reviewedContent, original_score: { state: 'unknown' },
    }) })
    assert.ifError(unverified.error)
    assert.equal((await edit(unverified.value.id, { contentJson: JSON.stringify(oldClaimsNewVersion) })).error?.kind, 'invalid_content')
    const snapshot = await call('preview_single_question', { revisionId: unverified.value.id, kind: 'paper' })
    assert.equal(snapshot.total_units, undefined)
    assert.equal(snapshot.entries[0].score, null)
    const skippedPdf = await call('export_pdf', { revisionId: unverified.value.id, kind: 'paper',
      longSample: false, identity: snapshot.identity })
    const { stdout: skippedText } = await execute('pdftotext.exe', ['-layout', '-enc', 'UTF-8', skippedPdf, '-'], { windowsHide: true })
    assert.doesNotMatch(skippedText.replace(/\s/gu, ''), /0\.25分|总分0分/u)

    const second = await saveChecked(unverified.value.id, {
      historicalChecks: [{ ...check, independent_evidence: 'Repeated inspection at the corrected rectangle in the replacement PDF.' }],
      contentJson: JSON.stringify({ ...oldClaimsNewVersion, original_score: { ...oldClaimsNewVersion.original_score,
        evidence: { ...oldClaimsNewVersion.original_score.evidence, checked_on: '2024-03-01',
          basis: 'Rubric checked again at corrected coordinates in the replacement PDF' },
      } }),
    })
    assert.ifError(second.error)
    assert.equal(second.value.historical_verifications[0].source.sha256, alternate.sha256)
    assert.deepEqual(second.value.historical_verifications[0].source.occurrences[0].region, changedRegion.regions[0])
    assert.deepEqual(await call('read_exact_composition', { id: fixed.header.id }), fixed)
    const completed = [confirmed, ordinary.value, plain, unverified.value, second.value, zero]
      .flatMap((revision) => (revision.historical_verifications ?? [])
        .map((record) => [revision.question_id, record.historical_sha256, record.input.part_id]))
    assert.equal(completed.length, 2)
    assert.equal(new Set(completed.map((key) => JSON.stringify(key))).size, 1)
    console.log('PASS Windows historical placeholder: zero stays unknown until explicit checks, previous revision and snapshot preserved, draft binding and corrected region require new verification, human review remains separate')
  }
  await verifyExactComposition({ call, invoke, file, location, evidence, zero,
    legacyRevision, legacyTable: table, outputDir, libraryDir, click, evaluate, until, start, stop, requestClose })
  const pointId = 'score-v4-knowledge'
  await call('create_knowledge', { id: pointId, subjectId: 'math', title: 'Synthetic score knowledge', sortOrder: 0 })
  const folders = await call('favorite_collections')
  await call('change_favorites', { command: { action: 'add', collection: folders[0].id,
    targets: [{ kind: 'question', id: questionId }] } })
  await click('试题检索')
  await fill('题干关键词', 'Original synthetic migration fixture')
  await click('搜索试题')
  await until(() => evaluate(`(() => {
    const button = document.querySelector('[data-search-question-id="score-upgrade-test"]')
    if (!button || button.disabled) return false
    button.click()
    return true
  })()`), 'exact search result')
  await click('打开完整试题')
  await until(() => evaluate("document.querySelector('main > h1')?.textContent === '精确分值编辑' && document.body.innerText.includes('已读取修订')"), 'exact navigation from search')
  await click('阅读当前修订')
  await until(() => evaluate("document.body.innerText.includes('SYNTHETIC REVIEWED ANSWER')"), 'read exact content and answer')
  await until(() => evaluate("!![...document.querySelectorAll('[aria-label=关联知识点] option')].find(option => option.value === 'score-v4-knowledge')"), 'knowledge choices ready')
  await fill('关联知识点', pointId, true)
  await click('添加关联')
  await until(() => evaluate("document.body.innerText.includes('已关联知识点')"), 'link knowledge from exact revision')
  assert.equal((await call('question_knowledge_links', { questionId }))[0].knowledge_id, pointId)
  await click('我的收藏')
  await click('打开题目')
  await until(() => evaluate("document.querySelector('main > h1')?.textContent === '精确分值编辑' && document.body.innerText.includes('已读取修订')"), 'exact navigation from favorites')
  await until(() => evaluate(`(() => {
    const button = [...document.querySelectorAll('.paper-sources button')].find(node => node.textContent.startsWith('查看原卷'))
    if (!button || button.disabled) return false
    button.click()
    return true
  })()`), 'navigate to linked original')
  await click('打印原卷')
  await until(() => evaluate("[...document.querySelectorAll('dialog[open] button')].some(node => node.textContent === '打开系统打印' && node.disabled)"), 'source print requires preparation')
  assert.ok((await invoke('show_source_print_dialog', { fileId: file.id, first: 1, last: 1 })).error)
  await click('准备打印页面')
  await until(() => evaluate("document.body.innerText.includes('已准备第 1 至 1 页')"), 'source print prepared')
  await fill('结束页', '0')
  await until(() => evaluate("!document.querySelector('.source-print-pages') && [...document.querySelectorAll('dialog[open] button')].some(node => node.textContent === '打开系统打印' && node.disabled)"), 'changing the range invalidates preparation')
  await click('关闭打印')
  assert.equal((await call('open_region_question', { fileId: file.id, sourceKey: '1', ordinal: 0 })).current_revision_id, next.id)
  await click('返回试题')
  await until(() => evaluate("document.querySelector('main > h1')?.textContent === '精确分值编辑' && document.body.innerText.includes('已读取修订')"), 'return from original to exact question')
  console.log('PASS Windows v3 compatibility: exact search/favorites/source navigation, knowledge association, history read, source readiness invalidation, review completeness and revision isolation')
  console.log('PASS Windows v3: 7.5 and 12.5 UI save, immutable source survives region correction, forced-exit draft restores and submits 0.25, v1/v2 and v3 tables, unknown and true zero, invalid IPC rejected')
}
