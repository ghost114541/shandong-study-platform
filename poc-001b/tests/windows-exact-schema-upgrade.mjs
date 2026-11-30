import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { join, normalize, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { setTimeout as delay } from 'node:timers/promises'

const [exeArg, identifier, outputDir, fault = 'none'] = process.argv.slice(2)
assert.ok(['none', 'source-write', 'candidate-draft'].includes(fault))
assert.equal(process.platform, 'win32')
assert.match(identifier, /^org\.shandong-study\.score-b-test-[a-f0-9]{8}$/)
const executable = resolve(exeArg)
assert.ok(readFileSync(executable).includes(Buffer.from(identifier)), 'Executable must contain the isolated application identifier')
const appData = process.env.KNOWPAPER_TEST_ROAMING || process.env.APPDATA
assert.ok(appData, 'Missing roaming profile location')
const profile = join(appData, identifier)
assert.ok(!existsSync(profile) && !existsSync(profile + '.knowpaper-libraries'), 'Fixture profile must be new')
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

async function start() {
  processHandle = spawn(executable, [], {
    windowsHide: true,
    env: { ...process.env, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: '--remote-debugging-port=' + port + ' --remote-debugging-address=127.0.0.1',
      WEBVIEW2_USER_DATA_FOLDER: join(resolve(outputDir), 'webview') },
    stdio: 'ignore',
  })
  const target = await until(async () => {
    assert.equal(processHandle.exitCode, null, 'Application exited during startup')
    try {
      const response = await fetch('http://127.0.0.1:' + port + '/json/list', { signal: AbortSignal.timeout(2000) })
      return (await response.json()).find((item) => item.type === 'page' && /tauri\.localhost/.test(item.url))
    } catch { return null }
  }, 'WebView target')
  socket = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((ok, fail) => {
    socket.addEventListener('open', ok, { once: true })
    socket.addEventListener('error', fail, { once: true })
  })
  await until(() => evaluate("typeof window.__TAURI_INTERNALS__?.invoke === 'function'"), 'Tauri IPC ready')
}

let id = 0
async function evaluate(expression) {
  const request = ++id
  const reply = await new Promise((ok, fail) => {
    const timer = setTimeout(() => { socket.removeEventListener('message', receive); fail(Error('CDP reply timed out')) }, 45_000)
    function receive(event) {
      const message = JSON.parse(event.data)
      if (message.id !== request) return
      socket.removeEventListener('message', receive)
      clearTimeout(timer)
      if (message.error || message.result.exceptionDetails) fail(Error(JSON.stringify(message.error ?? message.result.exceptionDetails)))
      else ok(message.result.result.value)
    }
    socket.addEventListener('message', receive)
    socket.send(JSON.stringify({ id: request, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } }))
  })
  return reply
}

async function stop(force = false) {
  socket?.close()
  socket = undefined
  if (!processHandle || processHandle.exitCode !== null) return
  if (force) processHandle.kill()
  else execFileSync('powershell.exe', ['-NoProfile', '-Command',
    'if (!(Get-Process -Id ' + processHandle.pid + ').CloseMainWindow()) { exit 1 }'], { windowsHide: true })
  await until(() => processHandle.exitCode !== null || processHandle.signalCode !== null, 'app exit')
  await until(async () => {
    try { await fetch('http://127.0.0.1:' + port + '/json/list', { signal: AbortSignal.timeout(2000) }); return false }
    catch { return true }
  }, 'WebView target closed')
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

try {
  await start()
  assert.equal(await call('database_status'), 9)
  const before = await call('protection_status')
  assert.equal(canonical(before.directory), canonical(profile), 'Only the synthetic profile can be upgraded')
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
  await click('数据管理')
  await click('升级资源库至 Schema 10')
  await click('确认操作')
  await until(async () => (await invoke('protection_status')).value?.phase === 'pending', 'upgrade queued')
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
    if (process.env.KNOWPAPER_TEST_EXACT_V3 === '1') {
      const { verifyExactRevision } = await import('./windows-exact-revision.mjs')
      await verifyExactRevision({ click, invoke, call, evaluate, until, start, stop,
        pid: () => processHandle.pid, outputDir, legacyContent: content, legacyRevision: revision })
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
  }
} finally {
  await stop(true)
}
