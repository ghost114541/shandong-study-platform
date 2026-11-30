import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { promisify } from 'node:util'

const execute = promisify(execFile)

function fixturePdf(path) {
  const objects = [
    '<</Type /Catalog /Pages 2 0 R>>',
    '<</Type /Pages /Kids [3 0 R] /Count 1>>',
    '<</Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources <<>> /Contents 4 0 R>>',
    '<</Length 0>>\nstream\n\nendstream',
  ]
  let pdf = '%PDF-1.4\n'
  const offsets = [0]
  for (const [index, object] of objects.entries()) {
    offsets.push(pdf.length)
    pdf += (index + 1) + ' 0 obj\n' + object + '\nendobj\n'
  }
  const start = pdf.length
  pdf += 'xref\n0 5\n0000000000 65535 f \n'
  pdf += offsets.slice(1).map((offset) => String(offset).padStart(10, '0') + ' 00000 n \n').join('')
  pdf += 'trailer\n<</Size 5 /Root 1 0 R>>\nstartxref\n' + start + '\n%%EOF\n'
  writeFileSync(path, pdf, 'ascii')
}

export async function verifyExactRevision({ click, invoke, call, evaluate, until, start, stop, pid, outputDir, legacyContent, legacyRevision }) {
  const questionId = 'score-upgrade-test'
  const pdfPath = join(resolve(outputDir), 'synthetic-original.pdf')
  fixturePdf(pdfPath)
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
  const original = await verifyValue(750)
  await until(() => evaluate("document.body.innerText.includes('已保存精确修订')"), 'saved UI status')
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
  await click('保存精确修订')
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
  await stop(true)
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
  await click('保存精确修订')
  const submitted = await verifyValue(25)
  assert.equal((await append(newer.content)).error?.kind, 'conflict')
  assert.equal((await invoke('save_exact_question', {
    questionId, expectedCurrent: submitted.id,
    contentJson: JSON.stringify({ ...submitted.content, source_snapshot: original.source_snapshot }),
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
  console.log('PASS Windows v3: 7.5 and 12.5 UI save, immutable source survives region correction, forced-exit draft restores and submits 0.25, v1/v2 and v3 tables, unknown and true zero, invalid IPC rejected')
}
