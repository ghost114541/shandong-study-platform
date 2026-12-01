import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, unlinkSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { assertRubricRegion, fixturePdf } from './windows-exact-revision.mjs'

const sha256 = (path) => createHash('sha256').update(readFileSync(path)).digest('hex')
const doc = (text) => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] })
const unknown = { state: 'unknown' }
const outputName = '保存知卷精确资源包'
const selectName = '选择本地知卷资源包'

export async function verifyExactPack({ call, invoke, chooseFile, start, stop, until, outputDir, attachment, marker }) {
  const path = (name) => join(resolve(outputDir), name)
  const libraryA = (await call('protection_status')).directory
  const seed = path('pack-schema10-seed.knowbackup')
  assert.equal((await chooseFile('create_backup', '保存知卷完整备份', seed)).schema_version, 10)
  const pdfPath = path('pack-authored-source.pdf')
  const rubric = ['Q1 7.5 points, advisory 0.5', 'Q2 12.5 points', 'Q3 0.25 points', 'Q4 0 points',
    'Q5 total not stated', 'Q6 a 0.25 points, b not stated', 'Q7 a 1.25 points, b 1.25 points']
  fixturePdf(pdfPath, rubric.map((text, i) => ({ text, y: 0.14 + i * 0.1 })))
  const layout = execFileSync('pdftotext.exe', ['-layout', pdfPath, '-'], { encoding: 'utf8', windowsHide: true })
  const geometry = execFileSync('pdftotext.exe', ['-bbox-layout', pdfPath, '-'], { encoding: 'utf8', windowsHide: true })
  const region = (i) => ({ page_index: 0, rect: [0.1, 0.1 + i * 0.1, 0.6, 0.18 + i * 0.1] })
  for (const [i, line] of rubric.entries()) {
    assert.ok(layout.includes(line), line)
    assertRubricRegion(geometry, 'Q' + (i + 1), region(i))
  }
  execFileSync('pdftoppm.exe', ['-r', '110', '-png', pdfPath, path('pack-authored-source')], { windowsHide: true })
  console.log('PASS Windows v2 original rubric PDF: all seven rendered score rows match their registered regions')
  const file = await chooseFile('import_paper_pdf', '导入试卷 PDF', pdfPath, false, {
    input: { title: 'Original synthetic public PDF', subject_id: 'math', role: 'original' },
  })
  const rightsId = 'synthetic-rights'
  const paperId = 'public-exact-fixture-paper'
  const evidence = { paper_id: paperId, paper_file_id: file.sha256, page: 1,
    checked_on: '2024-02-29', basis: 'Original synthetic score rubric', method: 'Fixture inspection' }
  const known = (score_units) => ({ state: 'known', score_units, evidence })
  const part = (id, original_score) => ({ id, prompt: doc(id), original_score })
  const questions = [
    { original_score: known(750), unmapped_scores: [{ label: 'Separate detail', original_score: known(50) }] },
    { original_score: known(1250), attachments: [attachment], stem: {
      type: 'doc', content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'Public table and image', marks: [{ type: 'bold' }] }] },
        { type: 'table', content: [{ type: 'tableRow', content: [
          { type: 'tableCell', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Cell' }] }] },
        ] }] },
        { type: 'image', attrs: { src: 'attachment:' + attachment.id } },
      ],
    } },
    { original_score: known(25) },
    { original_score: { state: 'known_zero', evidence } },
    { original_score: unknown },
    { original_score: unknown, parts_cover_total: true, parts: [part('a', known(25)), part('b', unknown)] },
    { original_score: unknown, parts_cover_total: true, parts: [part('a', known(125)), part('b', known(125))] },
  ].map((fields, i) => ({
    id: 'public-exact-fixture-q' + i, subject_id: 'math', revision: 'r1', knowledge: [], rights_id: rightsId,
    content: {
      revision: { schema_version: 3, question_type: 'fixture', original_score: unknown,
        stem: doc('ORIGINAL PUBLIC FIXTURE ' + i), answer: doc('PUBLIC ANSWER ' + i), analysis: doc('PUBLIC ANALYSIS ' + i),
        parts: [], parts_cover_total: false, ...fields },
      source_snapshot: i === 4 ? [] : [{
        paper_id: paperId, paper_file_id: file.sha256, sha256: file.sha256, page: 1,
        occurrences: [{ source_key: String(i + 1), ordinal: 0, region: region(i) }],
      }],
    },
  }))
  const authoring = { pack_id: 'synthetic-exact-pack', version: '1.0.0', upgrades_from: null,
    display_name: 'Synthetic exact public test', source: 'Original synthetic acceptance fixture',
    rights: { entries: [{ id: rightsId, source: 'Acceptance fixture authoring', author: 'Synthetic fixture author',
      license: 'CC0-1.0', statement: 'Original fixture', redistribution_claimed: true, scope: 'All synthetic records' }] },
    knowledge: [], questions, papers: [{
      id: paperId, subject_id: 'math', title: 'Original synthetic evidence paper',
      metadata: { year: 2024, region: 'Synthetic', source: 'Original synthetic' }, rights_id: rightsId,
      files: [{ role: 'original', sha256: file.sha256, name: 'synthetic.pdf', rights_id: rightsId }],
      occurrences: questions.map(({ id }, i) => ({ question_id: id, source_key: String(i + 1), regions: [region(i)] })),
    }],
  }
  const first = path('exact-public-1.studyzip')
  const updated = path('exact-public-2.studyzip')
  const exported = path('exact-public-reexport.studyzip')
  const backup = path('exact-installed-backup.knowbackup')
  assert.ok(await chooseFile('create_exact_resource_pack', outputName, first, false, { authoring }))
  const v2 = structuredClone(authoring)
  v2.version = '1.1.0'
  v2.upgrades_from = '1.0.0'
  v2.questions[0].revision = 'r2'
  v2.questions[0].content.revision.stem = doc('PUBLIC UPDATED STEM')
  assert.ok(await chooseFile('create_exact_resource_pack', outputName, updated, false, { authoring: v2 }))

  const select = (filename, reject = false) => chooseFile('select_resource_pack', selectName, filename, reject)
  const install = async (filename) => {
    const preview = await select(filename)
    assert.deepEqual(preview.conflicts, [])
    assert.equal(preview.manifest.protocol_version, 2)
    assert.equal(preview.manifest.db_schema, 10)
    assert.equal(preview.manifest.content_version, 3)
    assert.match(preview.archive_sha, /^[0-9a-f]{64}$/)
    assert.equal((await call('install_resource_pack', { archiveSha: preview.archive_sha })).already_installed, false)
  }
  const read = (index) => call('current_exact_revision', { questionId: questions[index].id })
  const normalize = (item) => {
    const body = structuredClone(item)
    const ids = new Map(body.source_snapshot.map((source) => [source.paper_file_id, source.sha256]))
    for (const source of body.source_snapshot) source.paper_file_id = source.sha256
    for (const state of [body.content.original_score, ...body.content.parts.map((p) => p.original_score),
      ...(body.content.unmapped_scores ?? []).map((p) => p.original_score)]) {
      if (state.evidence) state.evidence.paper_file_id = ids.get(state.evidence.paper_file_id)
    }
    return { question_id: body.question_id, content: body.content, source_snapshot: body.source_snapshot }
  }
  const audit = async () => {
    const { directory } = await call('protection_status')
    const db = new DatabaseSync(join(directory, 'study.sqlite3'), { readOnly: true })
    try {
      assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok')
      assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), [])
      const versions = db.prepare('SELECT version,manifest_sha FROM pack_version WHERE pack_id=? ORDER BY id').all(authoring.pack_id)
      const installedFiles = db.prepare(`SELECT DISTINCT f.sha256,f.role
          FROM pack_file f JOIN pack_version v ON f.version_id=v.id WHERE v.pack_id=? AND f.role IN ('image','pdf')
          ORDER BY f.sha256`).all(authoring.pack_id)
      for (const { sha256: hash, role } of installedFiles) {
        assert.equal(sha256(join(directory, role === 'image' ? 'attachments' : 'paper-pdfs', hash.slice(0, 2), hash)), hash)
      }
      return { versions, installedFiles, revisions: db.prepare(`SELECT question_id,scope,content_version,count(*) AS records
        FROM question_revision WHERE question_id LIKE 'public-exact-fixture-q%' GROUP BY question_id,scope,content_version
        ORDER BY question_id,scope,content_version`).all() }
    } finally { db.close() }
  }
  const snapshot = await audit()
  assert.deepEqual(snapshot.versions, [])
  assert.deepEqual(snapshot.revisions, [])
  await install(first)
  const publicBefore = await Promise.all(questions.map((_, i) => read(i)))
  assert.equal(publicBefore[0].content.original_score.score_units, 750)
  assert.equal(publicBefore[1].content.original_score.score_units, 1250)
  assert.equal(publicBefore[2].content.original_score.score_units, 25)
  assert.equal(publicBefore[3].content.original_score.state, 'known_zero')
  assert.equal(publicBefore[4].content.original_score.state, 'unknown')
  assert.equal(publicBefore[5].content.parts[1].original_score.state, 'unknown')
  assert.deepEqual(publicBefore[6].content.parts.map((part) => part.original_score.score_units), [125, 125])
  assert.equal(publicBefore[0].content.unmapped_scores[0].original_score.score_units, 50)
  assert.deepEqual(publicBefore[1].content.stem, questions[1].content.revision.stem)
  assert.equal((await audit()).installedFiles.length, 2)
  const fixed = await call('save_exact_composition', { draft: {
    title: 'Synthetic public fixed reference', settings: { scope: '', duration_minutes: null, gap_mm: 4, answer_space_mm: 0, groups: ['fixture'] },
    mode: 'original', items: [{ revision_id: publicBefore[0].id, group: 'fixture' }],
  } })
  const user = await call('save_exact_question', { questionId: questions[0].id, expectedCurrent: publicBefore[0].id,
    contentJson: JSON.stringify({ ...publicBefore[0].content, stem: doc('PRIVATE EDIT WITNESS') }),
  })
  const conflict = structuredClone(v2)
  conflict.questions[0].revision = 'r1'
  const conflictPath = path('revision-key-conflict.studyzip')
  assert.ok(await chooseFile('create_exact_resource_pack', outputName, conflictPath, false, { authoring: conflict }))
  const beforeRejectedUpdates = await audit()
  assert.match((await select(conflictPath)).conflicts.join(' '), /公共修订标识/u)
  const ownership = { ...v2, pack_id: 'synthetic-exact-impostor', upgrades_from: null }
  const ownerPath = path('owner-conflict.studyzip')
  assert.ok(await chooseFile('create_exact_resource_pack', outputName, ownerPath, false, { authoring: ownership }))
  assert.match((await select(ownerPath)).conflicts.join(' '), /另一个资源包/u)
  assert.deepEqual(await audit(), beforeRejectedUpdates)
  const corrected = { file_id: publicBefore[0].source_snapshot[0].paper_file_id, source_key: '1',
    regions: [{ page_index: 0, rect: [0.23, 0.23, 0.4, 0.4] }] }
  await call('link_paper_regions', { questionId: questions[0].id, link: corrected, correct: true })
  await call('record_revision_review', { revisionId: publicBefore[0].id, input: {
    reviewer: 'Synthetic operator', checked_on: '2024-02-29', evidence: 'Public fixture review witness', verdict: 'passed',
  } })
  await install(updated)
  assert.equal((await read(0)).id, user.id)
  const publicUpdated = await until(async () => {
    const { directory } = await call('protection_status')
    const db = new DatabaseSync(join(directory, 'study.sqlite3'), { readOnly: true })
    try { return db.prepare("SELECT max(id) AS id FROM question_revision WHERE question_id=? AND scope='public'").get(questions[0].id).id }
    finally { db.close() }
  }, 'updated public revision')
  assert.notEqual(publicUpdated, publicBefore[0].id)
  const updatedData = await call('read_exact_revision', { revisionId: publicUpdated })
  assert.deepEqual(updatedData.source_snapshot, publicBefore[0].source_snapshot)
  assert.equal((await call('revision_review', { revisionId: publicUpdated })).review_status, 'unreviewed')
  assert.deepEqual(await call('read_exact_composition', { id: fixed.header.id }), fixed)
  assert.ok(await chooseFile('reexport_exact_resource_pack', outputName, exported, false, { packId: authoring.pack_id, version: '1.1.0' }))
  assert.equal(sha256(exported), sha256(updated))
  assert.equal((await select(exported)).already_installed, true)
  const a = await audit()
  const fingerprint = (directory, name) => {
    const filename = path(name + '.json')
    const summary = JSON.parse(execFileSync('python', ['scripts/content004_stable_snapshot.py',
      directory.replace(/^\\\\\?\\/, ''), filename, '--schema10-active'], { encoding: 'utf8', windowsHide: true }))
    return { summary, state: JSON.parse(readFileSync(filename, 'utf8')).state }
  }
  const full = fingerprint(libraryA, 'pack-schema10-before-backup')
  assert.equal((await chooseFile('create_backup', '保存知卷完整备份', backup)).schema_version, 10)

  const restore = async (archive) => {
    assert.equal((await chooseFile('preview_restore', '选择知卷备份', archive)).manifest.schema_version, 10)
    await call('confirm_restore')
    await stop()
    await start()
    assert.equal(await call('database_status'), 10)
  }
  await restore(seed)
  const libraryB = (await call('protection_status')).directory
  assert.notEqual(libraryA, libraryB)
  assert.deepEqual(await audit(), snapshot)

  const variants = ['wrong-protocol', 'wrong-schema', 'precision', 'historical', 'wrong-source', 'missing-pdf',
    'pdf-hash', 'snapshot', 'missing-image', 'duplicate', 'personal-scope']
  execFileSync('python', ['tests/windows-exact-pack-fixtures.py', first, resolve(outputDir), ...variants], { windowsHide: true })
  for (const name of variants) {
    const result = await select(path(name + '.studyzip'), true)
    assert.ok(result.error, name)
    assert.deepEqual(await audit(), snapshot)
  }

  await stop()
  await start('pack-before-commit')
  const pending = await select(exported)
  const interrupted = invoke('install_resource_pack', { archiveSha: pending.archive_sha }).catch(() => undefined)
  await until(() => existsSync(marker) && readFileSync(marker, 'utf8') === 'pack-before-commit', 'actual v2 commit checkpoint')
  await stop(true)
  unlinkSync(marker)
  await start()
  const recovered = await call('recover_resource_packs')
  assert.ok(recovered.operations.some((item) => item.pack_id === authoring.pack_id && item.state === 'interrupted' && !item.pending_cleanup))
  assert.deepEqual(await audit(), snapshot)
  const root = (await call('protection_status')).directory
  assert.equal(existsSync(join(root, 'paper-pdfs', file.sha256.slice(0, 2), file.sha256)), false)
  void interrupted
  await install(exported)
  assert.deepEqual(normalize(await read(0)), normalize(updatedData))
  assert.deepEqual((await Promise.all(questions.slice(1).map((_, i) => read(i + 1)))).map(normalize), publicBefore.slice(1).map(normalize))
  assert.equal((await call('revision_review', { revisionId: (await read(0)).id })).review_status, 'unreviewed')
  assert.equal((await audit()).revisions.some((row) => row.scope === 'user'), false)
  assert.ok(!(await call('list_exact_compositions')).some(({ id }) => id === fixed.header.id))
  await restore(backup)
  assert.deepEqual(await audit(), a)
  assert.deepEqual(fingerprint((await call('protection_status')).directory, 'pack-schema10-restored'), full)
  console.log('PASS Windows v2 backup complete synthetic fingerprint: ' + JSON.stringify(full.summary))
  assert.equal((await read(0)).id, user.id)
  assert.deepEqual(await call('read_exact_composition', { id: fixed.header.id }), fixed)
  console.log('PASS Windows v2: native create/install/re-export, independent libraries, private revision/review exclusion, immutable source/score data, negative inputs, true process termination, and backup restore')
  console.log('Windows v2 SHA-256 initial ' + sha256(first) + ' update and re-export ' + sha256(exported) + ' backup ' + sha256(backup))
}
