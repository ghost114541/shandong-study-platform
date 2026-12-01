import assert from 'node:assert/strict'
import { execFile, execFileSync, spawn } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { join, normalize, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { createHash, randomUUID } from 'node:crypto'
import { setMaxListeners } from 'node:events'
import { promisify } from 'node:util'
import { setTimeout as delay } from 'node:timers/promises'

const execute = promisify(execFile)

const [exeArg, identifier, outputDir, fault = 'none'] = process.argv.slice(2)
assert.ok(['none', 'source-write', 'candidate-draft', 'upgrade-kill-matrix', 'old-gates', 'restored-output'].includes(fault))
assert.equal(process.platform, 'win32')
assert.match(identifier, fault === 'old-gates'
  ? /^org\.shandong-study\.(?:score-b-old-[a-f0-9]{8}|dev012-74d09002)$/
  : /^org\.shandong-study\.score-b-test-[a-f0-9]{8}$/)
const executable = resolve(exeArg)
assert.ok(readFileSync(executable).includes(Buffer.from(identifier)), 'Executable must contain the isolated application identifier')
const appData = process.env.KNOWPAPER_TEST_ROAMING || process.env.APPDATA
assert.ok(appData, 'Missing roaming profile location')
const profile = join(appData, identifier)
if (fault === 'restored-output') {
  assert.ok(existsSync(join(resolve(outputDir), 'synthetic-schema10.knowbackup')), 'Requires the synthetic restore fixture')
} else {
  assert.ok(!existsSync(profile) && !existsSync(profile + '.knowpaper-libraries'), 'Fixture profile must be new')
}
const canonical = (path) => normalize(path.replace(/^\\\\\?\\/, '')).toLowerCase()
const server = createServer()
await new Promise((ok, fail) => server.once('error', fail).listen(0, '127.0.0.1', ok))
const { port } = server.address()
await new Promise((ok) => server.close(ok))
let processHandle
let socket

async function until(check, label) {
  for (let attempt = 0; attempt < 150; attempt++) {
    const result = await check()
    if (result) return result
    await delay(200)
  }
  throw new Error('Timed out: ' + label)
}

async function start(phase = '', connect = true) {
  processHandle = spawn(executable, [], {
    windowsHide: true,
    env: { ...process.env, KNOWPAPER_DEV010_PAUSE: phase, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: '--remote-debugging-port=' + port + ' --remote-debugging-address=127.0.0.1',
      WEBVIEW2_USER_DATA_FOLDER: join(resolve(outputDir), 'webview') },
    stdio: 'ignore',
  })
  if (!connect) return
  const target = await until(async () => {
    assert.equal(processHandle.exitCode, null, 'Application exited during startup')
    try {
      const response = await fetch('http://127.0.0.1:' + port + '/json/list', { signal: AbortSignal.timeout(2000) })
      return (await response.json()).find((item) => item.type === 'page' && /tauri\.localhost/.test(item.url))
    } catch { return null }
  }, 'WebView target')
  socket = new WebSocket(target.webSocketDebuggerUrl)
  setMaxListeners(0, socket)
  await new Promise((ok, fail) => {
    socket.addEventListener('open', ok, { once: true })
    socket.addEventListener('error', fail, { once: true })
  })
  await until(() => evaluate("typeof window.__TAURI_INTERNALS__?.invoke === 'function'"), 'Tauri IPC ready')
}

let id = 0
async function evaluate(expression) {
  const request = ++id
  const channel = socket
  const reply = await new Promise((ok, fail) => {
    const timer = setTimeout(() => { cleanup(); fail(Error('CDP reply timed out')) }, 45_000)
    function cleanup() {
      channel.removeEventListener('message', receive)
      channel.removeEventListener('close', closed)
      clearTimeout(timer)
    }
    function closed() {
      cleanup()
      fail(Error('CDP connection closed'))
    }
    function receive(event) {
      const message = JSON.parse(event.data)
      if (message.id !== request) return
      cleanup()
      if (message.error || message.result.exceptionDetails) fail(Error(JSON.stringify(message.error ?? message.result.exceptionDetails)))
      else ok(message.result.result.value)
    }
    channel.addEventListener('message', receive)
    channel.addEventListener('close', closed, { once: true })
    channel.send(JSON.stringify({ id: request, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } }))
  })
  return reply
}

function requestClose() {
  execFileSync('powershell.exe', ['-NoProfile', '-Command',
    'if (!(Get-Process -Id ' + processHandle.pid + ').CloseMainWindow()) { exit 1 }'], { windowsHide: true })
}

async function stop(force = false, close = requestClose) {
  socket?.close()
  socket = undefined
  if (!processHandle || processHandle.exitCode !== null) return
  if (force) processHandle.kill()
  else close()
  await until(() => processHandle.exitCode !== null || processHandle.signalCode !== null, 'app exit')
  await until(async () => {
    try { await fetch('http://127.0.0.1:' + port + '/json/list', { signal: AbortSignal.timeout(2000) }); return false }
    catch { return true }
  }, 'WebView target closed')
}

async function chooseFile(command, title, filename, reject = false, args) {
  const request = reject ? invoke(command, args) : call(command, args)
  const [, result] = await Promise.all([
    execute('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', 'tests/windows-pdf-dialog.ps1',
      '-AppProcess', String(processHandle.pid), '-Title', title, '-Filename', filename], { windowsHide: true, timeout: 30000 }),
    request,
  ])
  return result
}

async function exportRestoredPaper() {
  await start()
  assert.equal(await call('database_status'), 10)
  const status = await call('protection_status')
  const managed = canonical(profile + '.knowpaper-libraries')
  assert.ok(canonical(status.directory).startsWith(managed + '\\'))
  assert.ok(canonical(status.previous).startsWith(managed + '\\'))
  assert.notEqual(canonical(status.directory), canonical(status.previous))
  const { papers } = await exactObjects(status.directory)
  const fixed = papers.find((paper) => paper.total_units === 2275 && paper.header.previous_id === null)
  assert.ok(fixed)
  const pair = await call('preview_composition', { id: fixed.header.id })
  const paths = await call('export_composition', { id: fixed.header.id, identity: pair.identity, confirmed: false,
    scoring: { mode: 'exact_pair', confirmation: {
      paper_id: fixed.header.id, identity: pair.identity, mode: 'original', total_units: 2275,
    } },
  })
  for (const [kind, path] of [['paper', paths.paper], ['answers', paths.answers]]) {
    const target = join(resolve(outputDir), 'exact-pdf', 'restored-22.75-' + kind + '.pdf')
    copyFileSync(path, target)
    const { stdout } = await execute('pdftotext.exe', ['-layout', '-enc', 'UTF-8', target, '-'], { windowsHide: true })
    const text = stdout.replace(/\s/gu, '')
    assert.ok(text.includes('总分22.75分') && text.includes(kind === 'paper' ? 'STEMFIXTURE11' : 'ANSWERFIXTURE11'))
    assert.ok(!text.includes(kind === 'paper' ? 'ANSWERFIXTURE11' : 'STEMFIXTURE11'))
    await execute('pdftoppm.exe', ['-r', '110', '-png', target, target.slice(0, -4)], { windowsHide: true })
    console.log('Windows restored exact PDF SHA-256 ' + kind + ' ' + createHash('sha256').update(readFileSync(target)).digest('hex'))
  }
  console.log('PASS Windows exact backup: restored fixed revision exports both 22.75-point PDFs')
}

async function oldClientGates() {
  const fixtures = process.argv.slice(6).map((path) => resolve(path))
  assert.ok([3, 4].includes(fixtures.length), 'pass synthetic backup, synthetic v3 database, protocol 2 archive and optional pending root')
  const [backup, schema10, protocol2, pending] = fixtures
  const sha = (filename) => createHash('sha256').update(readFileSync(filename)).digest('hex')
  const inputs = fixtures.map(sha)
  const database = join(profile, 'study.sqlite3')
  const configuration = join(profile, 'data-protection', 'root.json')
  const seed = new DatabaseSync(schema10, { readOnly: true })
  try { assert.equal(seed.prepare('PRAGMA user_version').get().user_version, 10) }
  finally { seed.close() }
  await start()
  assert.equal(await call('database_status'), 9)
  const backupFailure = await chooseFile('preview_restore', '选择知卷备份', backup, true)
  assert.ok(backupFailure.error && /Schema|版本|不支持/u.test(backupFailure.error.message), JSON.stringify(backupFailure))
  const packFailure = await chooseFile('select_resource_pack', '选择本地知卷资源包', protocol2, true)
  assert.ok(packFailure.error && (/协议|版本|不支持/u.test(packFailure.error.message)
    || (pending && packFailure.error.kind === 'invalid_content' && /^资源包 JSON 无效/u.test(packFailure.error.message))),
  JSON.stringify(packFailure))
  await stop()

  const journal = existsSync(configuration) ? JSON.parse(readFileSync(configuration, 'utf8')) : {
    version: 1, active: profile, previous: null, candidate: null, phase: 'complete', error: null,
  }
  const pendingLog = pending ? readFileSync(pending) : Buffer.from(JSON.stringify({ ...journal, version: 2, candidate_schema: 10 }))
  if (pending) {
    const snapshot = JSON.parse(pendingLog.toString('utf8'))
    assert.equal(snapshot.version, 2)
    assert.equal(snapshot.phase, 'pending')
    assert.equal(snapshot.candidate_schema, 10)
  }
  writeFileSync(configuration, pendingLog)
  const rejectedConfiguration = readFileSync(configuration)
  await start()
  const configFailure = await invoke('database_status')
  assert.ok(configFailure.error?.message.includes('资源库切换记录'), JSON.stringify(configFailure))
  await stop()
  assert.deepEqual(readFileSync(configuration), rejectedConfiguration)
  writeFileSync(configuration, JSON.stringify(journal))

  renameSync(database, database + '.schema9-fixture')
  copyFileSync(schema10, database)
  const initialHash = createHash('sha256').update(readFileSync(database)).digest('hex')
  await start()
  const dataFailure = await invoke('database_status')
  assert.ok(dataFailure.error, JSON.stringify(dataFailure))
  await stop()
  assert.equal(createHash('sha256').update(readFileSync(database)).digest('hex'), initialHash)
  assert.deepEqual(fixtures.map(sha), inputs)
  console.log('PASS Windows old client ' + identifier + ' rejected Schema 10 archive, protocol 2 fixture, root journal v2 and Schema 10 data')
  console.log(JSON.stringify({ archive: backupFailure.error, pack: packFailure.error, journal: configFailure.error, data: dataFailure.error }))
}

async function upgradeKillMatrix(checkLegacy) {
  const marker = join(profile, 'dev010-test-ready')
  async function killAt(phase) {
    await until(() => existsSync(marker) && readFileSync(marker, 'utf8') === phase, 'checkpoint ' + phase)
    await stop(true)
    unlinkSync(marker)
  }
  async function begin() {
    await evaluate("void window.__TAURI_INTERNALS__.invoke('upgrade_exact_schema').catch(() => {})")
  }
  const interruptedBeforeQueue = ['candidate-created', 'archive-mid', 'unpack-mid', 'before-schema-upgrade',
    'after-schema-upgrade', 'candidate-verified']
  for (const phase of interruptedBeforeQueue) {
    await start(phase)
    await begin()
    await killAt(phase)
    await start()
    await checkLegacy(9)
    console.log('PASS Windows exact upgrade process killed at ' + phase + ' · Schema 9 preserved')
    await stop()
  }
  await start('pending')
  await begin()
  await killAt('pending')
  console.log('PASS Windows exact upgrade process killed at pending · restarting candidate validation')
  for (const phase of ['before-open', 'first-open', 'startup-verified', 'before-pointer', 'after-pointer']) {
    await start(phase, false)
    await killAt(phase)
    const source = new DatabaseSync(join(profile, 'study.sqlite3'), { readOnly: true })
    try { assert.equal(source.prepare('PRAGMA user_version').get().user_version, 9) }
    finally { source.close() }
    console.log('PASS Windows exact upgrade process killed at ' + phase)
  }
  await start()
  await checkLegacy(10)
  const final = await call('protection_status')
  assert.equal(final.phase, 'complete')
  assert.equal(canonical(final.previous), canonical(profile))
}

async function exactObjects(libraryDir) {
  const probe = new DatabaseSync(join(libraryDir, 'study.sqlite3'), { readOnly: true })
  let revisionIds
  try {
    assert.equal(probe.prepare('PRAGMA integrity_check').get().integrity_check, 'ok')
    assert.deepEqual(probe.prepare('PRAGMA foreign_key_check').all(), [])
    revisionIds = probe.prepare('SELECT id FROM question_revision WHERE content_version=3 ORDER BY id').all()
  } finally { probe.close() }
  const exact = await Promise.all(revisionIds.map(({ id }) => call('read_exact_revision', { revisionId: id })))
  const papers = await Promise.all((await call('list_exact_compositions')).map(({ id }) => call('read_exact_composition', { id })))
  const drafts = await Promise.all((await call('list_drafts')).map(async ({ id }) => [id, await call('load_draft', { id })]))
  return { exact, papers, drafts }
}

function auditLibrary(root, name) {
  const filename = join(resolve(outputDir), name + '.json')
  const summary = JSON.parse(execFileSync('python', ['scripts/content004_stable_snapshot.py',
    root.replace(/^\\\\\?\\/, ''), filename, '--schema10-active'], { encoding: 'utf8', windowsHide: true }))
  return { summary, state: JSON.parse(readFileSync(filename, 'utf8')).state }
}

const invoke = (name, args = {}) => evaluate(
  `window.__TAURI_INTERNALS__.invoke(${JSON.stringify(name)},${JSON.stringify(args)}).then(value=>({value}),error=>({error}))`)
async function call(name, args) {
  const result = await invoke(name, args)
  assert.ok(!result.error, name + ': ' + JSON.stringify(result.error))
  return result.value
}
async function click(label) {
  await until(() => evaluate(`(() => {
    const button = [...document.querySelectorAll('button')].find(button => button.textContent.trim() === ${JSON.stringify(label)} && !button.disabled)
    if (!button) return false
    button.click()
    return true
  })()`), label)
}

if (fault === 'restored-output') {
  try { await exportRestoredPaper() }
  finally { await stop(true) }
  process.exit(0)
}

if (fault === 'old-gates') {
  try { await oldClientGates() }
  finally { await stop(true) }
  process.exit(0)
}

try {
  await start()
  assert.equal(await call('database_status'), 9)
  const before = await call('protection_status')
  assert.equal(canonical(before.directory), canonical(profile), 'Only the synthetic profile can be upgraded')
  const exactId = randomUUID()
  assert.equal((await invoke('put_draft', { draft: {
    token: { id: exactId, sequence: 1 }, object_type: 'composition', object_id: exactId, base_revision: null,
    payload: { exact_composition_version: 1, draft: {} }, attachments: [],
  } })).error?.kind, 'incompatible_database')
  const attachment = await evaluate(`(async () => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 16
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#7953aa'
    ctx.fillRect(0, 0, 16, 16)
    const png = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'))
    return window.__TAURI_INTERNALS__.invoke('import_attachment', await png.arrayBuffer(), {headers:{'x-image-media-type':'image/png'}})
  })()`)
  const content = { schema_version: 1, question_type: 'fixture', score: 4, parts: [], attachments: [attachment],
    stem: { type: 'doc', content: [
      { type: 'paragraph', content: [{ type: 'text', text: 'Original synthetic migration fixture' }] },
      { type: 'image', attrs: { src: 'attachment:' + attachment.id } },
    ] } }
  const revision = await call('create_question', { questionId: 'score-upgrade-test', subjectId: 'math', contentJson: JSON.stringify(content) })
  const previous = await call('read_revision', { revisionId: revision.id })
  const token = { id: 'ab37cd49-1a35-4a37-a943-807cb9e02012', sequence: 1 }
  const draft = { token, object_type: 'question', object_id: 'score-upgrade-test', base_revision: revision.id,
    payload: { field: 'stem', content }, attachments: [attachment.id] }
  assert.equal(await call('put_draft', { draft }), true)
  const savedDraft = await call('load_draft', { id: token.id })
  const paper = await call('save_composition', { draft: { title: 'Synthetic fixed paper',
    settings: { scope: '', duration_minutes: null, gap_mm: 4, answer_space_mm: 0, groups: ['fixture'] },
    items: [{ revision_id: revision.id, points: { group: 'fixture', score: 4, part_scores: [] } }],
  } })
  if (fault === 'upgrade-kill-matrix') {
    await stop()
    await upgradeKillMatrix(async (schema) => {
      assert.equal(await call('database_status'), schema)
      assert.deepEqual(await call('read_revision', { revisionId: revision.id }), previous)
      assert.deepEqual(await call('load_draft', { id: token.id }), savedDraft)
      assert.deepEqual(await call('read_composition', { id: paper.header.id }), paper)
      assert.ok((await call('protection_status')).directory)
    })
  } else {
    await click('数据管理')
    await click('升级资源库至 Schema 10')
    await click('确认操作')
    await until(async () => (await invoke('protection_status')).value?.phase === 'pending', 'upgrade queued')
    if (process.env.KNOWPAPER_TEST_CAPTURE_PENDING === '1') {
      mkdirSync(resolve(outputDir), { recursive: true })
      copyFileSync(join(profile, 'data-protection', 'root.json'), join(resolve(outputDir), 'synthetic-pending-root.json'))
    }
    assert.equal(await call('database_status'), 9)
    assert.equal((await invoke('upgrade_exact_schema')).error?.kind, 'file_access')
    assert.equal((await invoke('read_revision', { revisionId: revision.id })).error?.kind, 'busy')
    await stop()
    if (fault !== 'none') {
      const journal = JSON.parse(readFileSync(join(profile, 'data-protection', 'root.json'), 'utf8'))
      assert.equal(journal.version, 2)
      assert.equal(journal.phase, 'pending')
      assert.equal(canonical(journal.active), canonical(profile))
      const managed = profile + '.knowpaper-libraries'
      assert.ok(canonical(journal.candidate).startsWith(canonical(managed) + '\\'))
      const candidate = journal.candidate.replace(/^\\\\\?\\/, '')
      const archive = candidate + '-schema9.knowbackup'
      const path = join(fault === 'source-write' ? profile : candidate, 'study.sqlite3')
      const writer = new DatabaseSync(path)
      try {
        if (fault === 'source-write') writer.exec("INSERT INTO question(id,subject_id) VALUES('outside','math')")
        else writer.exec("UPDATE edit_draft SET payload_json=json_set(payload_json,'$.field','answer')")
      } finally { writer.close() }
      await start()
      assert.equal(await call('database_status'), 9)
      const failed = await call('protection_status')
      assert.equal(failed.phase, 'failed')
      assert.match(failed.error, /发生变化/)
      assert.equal(canonical(failed.directory), canonical(profile))
      assert.ok(existsSync(archive) && existsSync(join(candidate, 'study.sqlite3')))
      const source = new DatabaseSync(join(profile, 'study.sqlite3'), { readOnly: true })
      try {
        const observed = source.prepare("SELECT count(*) AS records FROM question WHERE id='outside'").get().records
        assert.equal(observed, fault === 'source-write' ? 1 : 0)
      } finally { source.close() }
      assert.deepEqual(await call('load_draft', { id: token.id }), savedDraft)
      console.log('PASS Windows WebView2: ' + fault + ' detected; prior library, candidate and backup retained')
    } else {
      await start()
      assert.equal(await call('database_status'), 10)
      const after = await call('protection_status')
      assert.equal(after.phase, 'complete')
      assert.equal(canonical(after.previous), canonical(profile))
      assert.ok(canonical(after.directory).startsWith(canonical(profile + '.knowpaper-libraries') + '\\'))
      assert.deepEqual(await call('read_revision', { revisionId: revision.id }), previous)
      assert.deepEqual(await call('load_draft', { id: token.id }), savedDraft)
      assert.deepEqual(await call('read_composition', { id: paper.header.id }), paper)
      const unsupported = await invoke('create_question', {
        questionId: 'v3-gated', subjectId: 'math', contentJson: JSON.stringify({ ...content, schema_version: 3 }),
      })
      assert.equal(unsupported.error?.kind, 'unsupported_content')
      assert.ok((await invoke('upgrade_exact_schema')).error, 'Schema 10 cannot be upgraded again')
      let exactBackup
      let persisted
      let fullAudit
      if (process.env.KNOWPAPER_TEST_EXACT_PACK === '1') {
        const { verifyExactPack } = await import('./windows-exact-pack.mjs')
        await verifyExactPack({ call, invoke, chooseFile, start, stop, until, outputDir, attachment,
          marker: join(profile, 'dev010-test-ready'),
        })
        process.exitCode = 0
      } else {
      if (process.env.KNOWPAPER_TEST_EXACT_V3 === '1') {
        if (process.env.KNOWPAPER_TEST_SCORE_01A === '1') {
          const { runExportFixtures } = await import('./content004-export-native.mjs')
          const image = (bytes) => evaluate(`
            window.__TAURI_INTERNALS__.invoke('import_attachment',
              Uint8Array.from(atob(${JSON.stringify(bytes.toString('base64'))}), char => char.charCodeAt(0)).buffer,
              { headers: { 'x-image-media-type': 'image/png' } })
          `)
          await runExportFixtures({ call, image, root: after.directory, workspace: resolve(outputDir) })
        }
        const { verifyExactRevision } = await import('./windows-exact-revision.mjs')
        await verifyExactRevision({ click, invoke, call, evaluate, until, start, stop,
          pid: () => processHandle.pid, requestClose, outputDir, libraryDir: after.directory,
          legacyContent: content, legacyRevision: revision })
        if (process.env.KNOWPAPER_TEST_SCORE_01A === '1') {
          const { runScoreFixtures } = await import('./content004-score-native.mjs')
          await runScoreFixtures({ call, ev: evaluate, root: after.directory })
        }
        const extraDraft = {
          token: { id: randomUUID(), sequence: 1 }, object_type: 'question', object_id: 'v3-draft-backup',
          attachments: [attachment.id], base_revision: null, payload: { new_subject: 'math', content: {
            schema_version: 3, question_type: 'fixture', original_score: { state: 'unknown' },
            stem: content.stem, attachments: [attachment], parts: [], parts_cover_total: false,
          } },
        }
        assert.equal(await call('put_draft', { draft: extraDraft }), true)
        persisted = await exactObjects(after.directory)
        fullAudit = auditLibrary(after.directory, 'schema10-before-backup')
        assert.ok(persisted.exact.length > 10 && persisted.papers.length >= 5)
        exactBackup = join(resolve(outputDir), 'synthetic-schema10.knowbackup')
        const manifest = await chooseFile('create_backup', '保存知卷完整备份', exactBackup)
        assert.equal(manifest.schema_version, 10)
        console.log('Windows synthetic Schema 10 backup SHA-256 ' + createHash('sha256').update(readFileSync(exactBackup)).digest('hex'))

      }
      await click('数据管理')
      await click('回退上一次资源库')
      await click('确认操作')
      await until(async () => (await invoke('protection_status')).value?.phase === 'pending', 'rollback queued')
      await stop()
      await start()
      assert.equal(await call('database_status'), 9)
      const rolledBack = await call('protection_status')
      assert.equal(canonical(rolledBack.directory), canonical(profile))
      assert.equal(canonical(rolledBack.previous), canonical(after.directory))
      assert.deepEqual(await call('read_revision', { revisionId: revision.id }), previous)
      console.log('PASS Windows WebView2: Schema 9 startup, upgrade UI, pending IPC guard, Schema 10 restart, legacy revision/draft/fixed paper, v3 write gated, repeated upgrade rejected and Schema 9 rollback')
      if (exactBackup) {
        await click('数据管理')
        await click('回退上一次资源库')
        await click('确认操作')
        await until(async () => (await invoke('protection_status')).value?.phase === 'pending', 're-enable exact data')
        await stop()
        await start()
        assert.equal(await call('database_status'), 10)
        const reenabled = await call('protection_status')
        assert.equal(canonical(reenabled.directory), canonical(after.directory))
        assert.deepEqual(await exactObjects(reenabled.directory), persisted)

        const preview = await chooseFile('preview_restore', '选择知卷备份', exactBackup)
        assert.equal(preview.manifest.schema_version, 10)
        await call('confirm_restore')
        await stop()
        await start()
        assert.equal(await call('database_status'), 10)
        const restored = await call('protection_status')
        assert.notEqual(canonical(restored.directory), canonical(reenabled.directory))
        assert.deepEqual(await exactObjects(restored.directory), persisted)
        assert.deepEqual(auditLibrary(restored.directory, 'schema10-restored'), fullAudit)
        console.log('PASS Windows Schema 10 complete synthetic fingerprint: ' + JSON.stringify(fullAudit.summary))
        console.log('PASS Windows Schema 10 backup/restore: exact revisions=' + persisted.exact.length
          + ' fixed papers=' + persisted.papers.length + ' open drafts=' + persisted.drafts.length
          + ' copied and verified after 9→10→9→10, with integrity and foreign-key checks')
      }
      }

    }
  }
} finally {
  await stop(true)
}
