// Run against a freshly built Windows executable, from poc-001b.
import assert from 'node:assert/strict'
import { spawn, execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { sqliteRegression } from './windows-sqlite.mjs'
import { knowledgeRegression, upgradeRegression } from './windows-knowledge.mjs'
import { advancedRegression, schemaTwoUpgrade } from './windows-advanced.mjs'
import { attachmentRegression, schemaThreeUpgrade } from './windows-attachments.mjs'
import { compositionRegression, schemaFourUpgrade } from './windows-composition.mjs'
import { readerRegression } from './windows-paper-reader.mjs'
import { favoritesRegression, favoritesPerformance } from './windows-favorites.mjs'
import { tableRegression } from './windows-tables.mjs'

const executable = resolve(process.argv[2] ?? 'src-tauri/target/release/shandong-poc-001b.exe')
const sqliteMode = process.argv.includes('--sqlite')
const knowledgeMode = process.argv.includes('--knowledge')
const upgradeMode = process.argv.includes('--upgrade')
const advancedMode = process.argv.includes('--advanced')
const attachmentsMode = process.argv.includes('--attachments')
const compositionMode = process.argv.includes('--composition')
const readerMode = ['--paper-reader', '--paper-print', '--schema-six'].some((flag) => process.argv.includes(flag))
const favoriteMode = ['--favorites', '--favorites-performance', '--schema-seven'].some((flag) => process.argv.includes(flag))
const crossPlatformMode = process.argv.includes('--dev012-fixture')
const tableMode = process.argv.includes('--dev013-tables')
const editorMode = sqliteMode || knowledgeMode || upgradeMode || advancedMode || attachmentsMode || compositionMode || readerMode || favoriteMode || crossPlatformMode || tableMode
const port = Number(process.env.POC001B_TEST_CDP_PORT ?? 19245)
const isolatedIdentifier = process.env.POC001B_TEST_APP_IDENTIFIER
assert.match(isolatedIdentifier ?? '', /^org\.shandong-study\.dev\d+-[a-f0-9]+$/i, 'Use an isolated build identifier')
const out = resolve(join('.test-output', isolatedIdentifier,
  tableMode ? 'dev013-tables' : crossPlatformMode ? 'dev012-fixture' : favoriteMode ? 'favorites' : readerMode ? 'paper-reader' : upgradeMode ? 'upgrade' : compositionMode ? 'composition' : attachmentsMode ? 'attachments' : advancedMode ? 'advanced' : knowledgeMode ? 'knowledge' : sqliteMode ? 'sqlite' : 'legacy'))
const profile = join(process.env.APPDATA, isolatedIdentifier)
const database = join(profile, 'study.sqlite3')
const storage = join(profile, 'questions.json')
assert.ok(!existsSync(storage), '请先关闭应用并备份现有 questions.json，再运行此测试。')
mkdirSync(out, { recursive: true })
const fixture = join(out, 'fixture.png')
writeFileSync(fixture, Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jQ1sAAAAASUVORK5CYII=', 'base64'))

let child
let socket
let serial = 0
const pending = new Map()

async function waitFor(get, description, timeout = 20000) {
  const end = Date.now() + timeout
  let error
  do {
    try {
      const result = await get()
      if (result) return result
    } catch (err) { error = err }
    await delay(150)
  } while (Date.now() < end)
  throw new Error('等待超时：' + description, { cause: error })
}

async function send(method, params = {}) {
  const id = ++serial
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      pending.delete(id)
      reject(new Error('CDP 请求超时 ' + method))
    }, method === 'Runtime.evaluate' && (compositionMode || readerMode) ? 150000 : 5000)
    pending.set(id, (reply) => {
      clearTimeout(timeout)
      if (reply.error) reject(new Error(reply.error.message))
      else resolve(reply.result)
    })
    socket.send(JSON.stringify({ id, method, params }))
  })
}

async function evaluate(expression) {
  const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text)
  return result.result.value
}

async function start(offline = false) {
  child = spawn(executable, [], {
    env: {
      ...process.env,
      ...(crossPlatformMode || tableMode ? { WEBVIEW2_USER_DATA_FOLDER: join(out, 'webview2-profile') } : {}),
      WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:
        '--remote-debugging-port=' + port + ' --remote-debugging-address=127.0.0.1',
    },
    stdio: crossPlatformMode ? 'inherit' : 'ignore',
  })
  child.on('error', (err) => console.error(err.message))
  const target = await waitFor(async () => {
    if (child.exitCode !== null) throw new Error('KnowPaper exited before WebView2 start: ' + child.exitCode)
    const targets = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json()
    return targets.find((target) => target.type === 'page' && target.webSocketDebuggerUrl)
  }, 'Windows WebView2 页面')
  socket = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true })
    socket.addEventListener('error', reject, { once: true })
  })
  socket.addEventListener('message', ({ data }) => {
    const response = JSON.parse(data)
    const callback = pending.get(response.id)
    pending.delete(response.id)
    callback?.(response)
  })
  if (offline) {
    await waitFor(() => evaluate("document.querySelector('#root')?.childElementCount > 0"), '初始本地页面已加载')
    await send('Network.enable')
    await send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 })
    await send('Network.setCacheDisabled', { cacheDisabled: true })
    await send('Page.reload', { ignoreCache: true })
  }
  if (editorMode) await waitFor(() => evaluate(buttons('新建试题') + '?.disabled === false'), 'SQLite 工作区可用')
  else {
    await click('旧版 JSON 演示')
    await waitFor(() => evaluate("document.querySelector('.tiptap')?.isContentEditable"), '编辑器可用')
  }
  const state = execFileSync('powershell.exe', ['-NoProfile', '-Command',
    '$p = Get-Process -Id ' + child.pid + '; if (!$p.MainWindowHandle) { exit 1 }; $p.MainWindowTitle'], { encoding: 'utf8' })
  assert.ok(state.trim())
  const schema = process.argv.includes('--stage-a') ? 3 : isolatedIdentifier.startsWith('org.shandong-study.dev009-') ? 8
    : /^org\.shandong-study\.dev01[023]-/.test(isolatedIdentifier) ? 9
    : isolatedIdentifier.startsWith('org.shandong-study.dev008-') ? 7
    : isolatedIdentifier.startsWith('org.shandong-study.dev007-') ? 6
    : isolatedIdentifier.startsWith('org.shandong-study.dev006-') ? 5
    : isolatedIdentifier.startsWith('org.shandong-study.dev005-') ? 4 : isolatedIdentifier.startsWith('org.shandong-study.dev004-') ? 3
    : isolatedIdentifier.startsWith('org.shandong-study.dev003-') ? 2 : 1
  assert.equal(await evaluate("window.__TAURI_INTERNALS__.invoke('database_status')"), schema)
  assert.ok(existsSync(database), 'database created in the isolated profile')
  console.log('Native Win32 window hwnd present, process PID ' + child.pid + ', URL ' + await evaluate('location.href'))
  if (offline) assert.equal(await evaluate('navigator.onLine'), false)
}

function nativeClose() {
  execFileSync('powershell.exe', ['-NoProfile', '-Command',
    'if (!(Get-Process -Id ' + child.pid + ').CloseMainWindow()) { exit 1 }'])
}

async function close() {
  if (!child || child.exitCode !== null) return
  const exiting = new Promise((resolve) => child.once('exit', (code) => resolve({ code })))
  nativeClose()
  const result = await Promise.race([exiting, delay(12000)])
  assert.equal(result?.code, 0, 'application must close through the native window')
  socket?.close()
  child = undefined
}

const buttons = (text) => "Array.from(document.querySelectorAll('button')).find(element => element.textContent.trim() === " + JSON.stringify(text) + ')'
async function click(text) {
  const expr = buttons(text)
  await waitFor(() => evaluate(expr + "?.matches(':enabled')"), text)
  await evaluate(expr + '.click()')
}

async function status(text) {
  await waitFor(async () => {
    const error = await evaluate("document.querySelector('.status [role=alert]')?.textContent")
    if (error) throw new Error(error)
    const output = await evaluate("document.querySelector('.status')?.textContent")
    return output?.includes(text)
  }, text, 75000)
}

async function fillFormula(latex) {
  await waitFor(() => evaluate("document.querySelector('dialog[aria-labelledby=formula-title]')?.open"), 'LaTeX 编辑对话框')
  await evaluate("(() => { const box = document.querySelector('dialog textarea'); box.focus(); box.select(); return true })()")
  await send('Input.insertText', { text: latex })
  await click('应用公式')
  await waitFor(() => evaluate("document.querySelector('dialog[aria-labelledby=formula-title]')?.open === false"), '公式更新')
}

async function snapshot(name) {
  await send('Page.enable')
  const { data } = await send('Page.captureScreenshot', { format: 'png' })
  writeFileSync(join(out, name + '.png'), Buffer.from(data, 'base64'))
}

async function legacyRegression() {
  await start()
  assert.equal(await evaluate("document.querySelector('.tiptap img').naturalWidth > 0"), true)
  await snapshot('desktop-editor')
  const singlePdf = async (name) => {
    await click('导出无计分 PDF')
    await status(name)
    const path = await evaluate("document.querySelector('.status p').textContent.replace('PDF 已保存到 ', '')")
    assert.equal(basename(path), name)
    const pdf = readFileSync(path)
    assert.ok(pdf.subarray(0, 5).equals(Buffer.from('%PDF-')))
    writeFileSync(join(out, name), pdf)
  }
  await click('题卷预览')
  await singlePdf('paper.pdf')
  await click('答案卷预览')
  await snapshot('desktop-answers')
  await singlePdf('answers.pdf')
  await click('题卷预览')
  await evaluate("document.querySelector('.mode-bar input[type=checkbox]').click()")
  await singlePdf('paper-long.pdf')
  console.log('Three real WebView2 PrintToPdf exports')
  await click('编辑试题')
  await evaluate("document.querySelector('.tiptap p').click(); document.querySelector('.tiptap [data-type=\"inline-math\"]').click()")
  await fillFormula('f(x)=x^2-8x+12')
  await evaluate("(() => { const p = document.querySelector('.tiptap p'); p.focus(); getSelection().collapse(p, 0); return true })()")
  await click('粗体')
  await click('斜体')
  await send('Input.insertText', { text: '回读回归 ABC 123 ' })
  await click('插入独立公式')
  await fillFormula('\\sqrt{313}')
  await send('DOM.enable')
  const { root } = await send('DOM.getDocument')
  const { nodeId } = await send('DOM.querySelector', { nodeId: root.nodeId, selector: 'input[type=file]' })
  await send('DOM.setFileInputFiles', { nodeId, files: [fixture] })
  await waitFor(() => evaluate("Array.from(document.querySelectorAll('.tiptap img')).some(img => img.alt === 'fixture.png' && img.naturalWidth > 0)"), '本地图片显示')
  const selectField = (value) => evaluate("(() => { const select = document.querySelector('.select-field select'); select.value = " + JSON.stringify(value) + "; select.dispatchEvent(new Event('change', { bubbles: true })); return true })()")
  await selectField('prompt:0')
  await waitFor(() => evaluate("document.querySelector('.tiptap')?.textContent.includes('求该函数')"), '打开小问')
  await evaluate("(() => { const p = document.querySelector('.tiptap p'); p.focus(); getSelection().collapse(p, 0); return true })()")
  await send('Input.insertText', { text: '小问回读 ' })
  await selectField('stem:0')
  await waitFor(() => evaluate("document.querySelector('.tiptap')?.textContent.includes('回读回归 ABC 123')"), '独立编辑后返回整题')
  await click('保存本地 JSON')
  await status('已保存到')
  const saved = JSON.parse(readFileSync(storage, 'utf8'))
  assert.ok(JSON.stringify(saved.questions[0].parts[0].prompt).includes('小问回读'))
  const stem = JSON.stringify(saved.questions[0].stem)
  for (const token of ['f(x)=x^2-8x+12', 'sqrt{313}', 'data:image/png;base64,', 'poc001:parabola', '回读回归 ABC 123', '"bold"', '"italic"']) {
    assert.ok(stem.includes(token), token)
  }
  assert.equal(saved.questions[0].id, 'poc-math-001')
  assert.equal(saved.questions[0].parts[0].id, 'p1')
  await close()

  await start(true)
  await status('已读取本地编辑版')
  assert.equal(await evaluate("document.querySelector('.tiptap').textContent.includes('回读回归 ABC 123')"), true)
  await waitFor(() => evaluate("document.fonts.ready.then(() => document.fonts.check('14px KaTeX_Main') && Array.from(document.querySelectorAll('.tiptap img')).every(img => img.naturalWidth > 0))"), '离线字体和图片加载')
  assert.equal(await evaluate("document.querySelectorAll('.tiptap .katex').length"), 2)
  const requests = await evaluate("performance.getEntriesByType('resource').map(value => value.name)")
  assert.ok(requests.some((value) => /KaTeX.*woff/i.test(value)), 'KaTeX must actually load a local font asset')
  assert.ok(requests.every((value) => !/^https?:\/\//.test(value) || /^https?:\/\/(?:tauri\.localhost|ipc\.localhost)\//.test(value)), JSON.stringify(requests))
  await evaluate("document.querySelector('.tiptap [data-type=\"block-math\"]').click()")
  await fillFormula('\\frac{21}{7}')
  await click('保存本地 JSON')
  await status('已保存到')
  const second = JSON.parse(readFileSync(storage, 'utf8'))
  assert.ok(JSON.stringify(second.questions[0].stem).includes('frac{21}{7}'))
  assert.deepEqual(second.questions[0].parts, saved.questions[0].parts)
  assert.deepEqual(
    second.questions[0].stem.content.filter((node) => node.type === 'image'),
    saved.questions[0].stem.content.filter((node) => node.type === 'image'),
  )
  await snapshot('desktop-reopened-offline')
  await close()
  console.log('Native close/restart, network-disabled resource reload, formula and attachment round trip PASS')

  const preserved = readFileSync(storage)
  try {
    for (const [value, error] of [['{', '无法解析'], ['{}', '无效'], ['{"schema_version":99}', '不兼容']]) {
      writeFileSync(storage, value)
      await start()
      const alert = await evaluate("document.querySelector('.status [role=alert]')?.textContent")
      assert.ok(alert?.includes(error), alert)
      assert.equal(await evaluate(buttons('保存本地 JSON') + '?.disabled'), true)
      assert.equal(readFileSync(storage, 'utf8'), value)
      await close()
    }
  } finally {
    writeFileSync(storage, preserved)
  }
  console.log('Native invalid JSON, invalid structure and unsupported schema messages PASS')
}

try {
  const harness = { out, profile, database, port, pid: () => child.pid, start, close, nativeClose, snapshot, click, send, evaluate, status, waitFor, fillFormula }
  if (tableMode) {
    assert.match(isolatedIdentifier, /^org\.shandong-study\.dev013-[a-f0-9]+$/)
    await tableRegression(harness)
  } else if (crossPlatformMode) {
    assert.match(isolatedIdentifier, /^org\.shandong-study\.dev01[023]-[a-f0-9]+$/)
    assert.ok(existsSync(database), 'Seed the isolated profile with the verified DEV-012 fixture')
    await start()
    await evaluate(readFileSync('tests/macos-app-smoke.js', 'utf8'))
    const result = await waitFor(() => evaluate('window.__knowpaperSmokeResult'), 'DEV-012 cross-platform fixture', 240000)
    writeFileSync(join(out, 'app-smoke.json'), JSON.stringify(result, null, 2))
    assert.equal(result.ok, true, result.error)
    console.log(JSON.stringify(result))
    await close()
  } else if (process.argv.includes('--schema-seven')) {
    await start(); await close(); await start(); await close()
    console.log('Actual Schema 6 profile opened and restarted natively at Schema 7')
  } else if (process.argv.includes('--favorites')) await favoritesRegression(harness)
  else if (process.argv.includes('--favorites-performance')) await favoritesPerformance(harness)
  else if (process.argv.includes('--schema-six')) {
    await start(); await close(); await start(); await close()
    console.log('Actual Schema 5 profile opened and restarted natively at Schema 6')
  } else if (readerMode) await readerRegression(harness)
  else if (compositionMode) await compositionRegression(harness)
  else if (upgradeMode && isolatedIdentifier.startsWith('org.shandong-study.dev006-')) await schemaFourUpgrade(harness)
  else if (attachmentsMode) await attachmentRegression(harness)
  else if (upgradeMode && isolatedIdentifier.startsWith('org.shandong-study.dev005-')) await schemaThreeUpgrade(harness)
  else if (upgradeMode && isolatedIdentifier.startsWith('org.shandong-study.dev004-')) await schemaTwoUpgrade(harness)
  else if (upgradeMode) await upgradeRegression(harness)
  else if (advancedMode) await advancedRegression(harness)
  else if (knowledgeMode) await knowledgeRegression(harness)
  else if (sqliteMode) await sqliteRegression(harness)
  else await legacyRegression()
} catch (error) {
  if (editorMode && socket?.readyState === WebSocket.OPEN) {
    console.error(await evaluate(`({
      status: document.querySelector('.status')?.textContent,
      editor: document.querySelector('.tiptap')?.textContent,
      images: Array.from(document.querySelectorAll('.tiptap img'), (image) => [image.alt, image.naturalWidth]),
      composition: document.querySelector('.composition-workspace')?.innerText.slice(0, 1500),
      reader: document.querySelector('.paper-library')?.innerText.slice(0, 1800),
    })`).catch(String))
    await snapshot('failure').catch(() => {})
  }
  throw error
} finally {
  socket?.close()
  if (child && child.exitCode === null) child.kill()
}
