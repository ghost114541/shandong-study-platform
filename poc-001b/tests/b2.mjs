import assert from 'node:assert/strict'
import { execFile, execFileSync, spawn } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { join, normalize, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { createHash, randomUUID } from 'node:crypto'
import { setMaxListeners } from 'node:events'
import { promisify } from 'node:util'
import { setTimeout as delay } from 'node:timers/promises'

const execute = promisify(execFile)

const [exeArg, identifier, outputDir] = process.argv.slice(2)
assert.match(identifier, /^org\.shandong-study\.score-b-test-[a-f0-9]{8}$/)
const seed = resolve(process.argv[5])
mkdirSync(outputDir)
const executable = resolve(exeArg)
assert.ok(
  readFileSync(executable).includes(Buffer.from(identifier)),
  'Executable must contain the isolated application identifier',
)
const appData = process.env.APPDATA
assert.ok(appData, 'Missing roaming profile location')
const profile = join(appData, identifier)
const marker = join(resolve(outputDir, '..'), identifier + '.b2-test')
if(process.argv.includes('--fresh-d')) assert.ok(!existsSync(marker))
if (!existsSync(marker)) {
  assert.ok(!existsSync(join(process.env.LOCALAPPDATA, identifier)))
  assert.ok(!existsSync(profile) && !existsSync(profile + '.knowpaper-libraries'))
  writeFileSync(marker, identifier, { flag: 'wx' })
} else assert.equal(readFileSync(marker, 'utf8'), identifier)
// Preview lifecycle constants also occur in isolated builds. Check the Tauri config context.
const binary = readFileSync(executable)
const embedded = (id) =>
  ['knowpaper-preview', 'knowpaper-preview0.2.1'].some((prefix) =>
    binary.includes(Buffer.from(prefix + id + 'mainindex.html')),
  )
assert.ok(embedded(identifier))
assert.ok(!binary.includes(Buffer.from('org.shandong-study.knowpaper-previewmainindex.html')))
const canonical = (path) => normalize(path.replace(/^\\\\\?\\/, '')).toLowerCase()
const server = createServer()
await new Promise((ok, fail) => server.once('error', fail).listen(0, '127.0.0.1', ok))
const { port } = server.address()
await new Promise((ok) => server.close(ok))
const shell = process.env.KNOWPAPER_TEST_PWSH === '1' ? 'pwsh.exe' : 'powershell.exe'
let processHandle
let socket

async function until(check, label) {
  for (let attempt = 0; attempt < 60; attempt++) {
    const result = await check()
    if (result) return result
    await delay(200)
  }
  throw new Error('Timed out: ' + label)
}

async function start() {
  processHandle = spawn(executable, [], {
    windowsHide: true,
    env: {
      ...process.env,
      WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:
        '--remote-debugging-port=' + port + ' --remote-debugging-address=127.0.0.1',
      WEBVIEW2_USER_DATA_FOLDER: join(resolve(outputDir), 'webview'),
    },
    stdio: 'ignore',
  })

  const target = await until(async () => {
    assert.equal(processHandle.exitCode, null, 'Application exited during startup')
    try {
      const response = await fetch('http://127.0.0.1:' + port + '/json/list', {
        signal: AbortSignal.timeout(2000),
      })
      return (await response.json()).find((item) => item.type === 'page' && /tauri\.localhost/.test(item.url))
    } catch {
      return null
    }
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
    const timer = setTimeout(() => {
      cleanup()
      fail(Error('CDP reply timed out'))
    }, 120_000)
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
      if (message.error || message.result.exceptionDetails)
        fail(Error(JSON.stringify(message.error ?? message.result.exceptionDetails)))
      else ok(expression === null ? message.result.data : message.result.result.value)
    }
    channel.addEventListener('message', receive)
    channel.addEventListener('close', closed, { once: true })
    channel.send(
      JSON.stringify({
        id: request,
        method: expression === null ? 'Page.captureScreenshot' : 'Runtime.evaluate',
        params: expression === null ? {} : { expression, awaitPromise: true, returnByValue: true },
      }),
    )
  })
  return reply
}

function requestClose() {
  execFileSync(
    shell,
    [
      '-NoProfile',
      '-Command',
      'if (!(Get-Process -Id ' + processHandle.pid + ').CloseMainWindow()) { exit 1 }',
    ],
    { windowsHide: true },
  )
}

async function stop(close = requestClose) {
  socket?.close()
  socket = undefined
  if (!processHandle || processHandle.exitCode !== null) return
  close()
  await until(() => processHandle.exitCode !== null || processHandle.signalCode !== null, 'app exit')
  await until(async () => {
    try {
      await fetch('http://127.0.0.1:' + port + '/json/list', { signal: AbortSignal.timeout(2000) })
      return false
    } catch {
      return true
    }
  }, 'WebView target closed')
}

async function chooseFile(command, title, filename, reject = false, args) {
  console.log('dialog', command, title)
  const request = reject ? invoke(command, args) : call(command, args)
  const [, result] = await Promise.all([
    execute(
      shell,
      [
        '-NoProfile',
        '-File',
        'tests/windows-pdf-dialog.ps1',
        '-AppProcess',
        String(processHandle.pid),
        '-Title',
        title,
        '-Filename',
        filename,
      ],
      { windowsHide: true, timeout: 90000 },
    ),
    request,
  ])
  return result
}

const invoke = (name, args = {}) =>
  evaluate(
    `window.__TAURI_INTERNALS__.invoke(${JSON.stringify(name)},${JSON.stringify(args)}).then(value=>({value}),error=>({error}))`,
  )
async function call(name, args) {
  const result = await invoke(name, args)
  assert.ok(!result.error, name + ': ' + JSON.stringify(result.error))
  return result.value
}
async function click(label) {
  await until(
    () =>
      evaluate(`(() => {
    const button = [...document.querySelectorAll('button')].find(button => button.textContent.trim() === ${JSON.stringify(label)} && !button.disabled)
    if (!button) return false
    button.click()
    return true
  })()`),
    label,
  )
}
const sha256 = (path) => createHash('sha256').update(readFileSync(path)).digest('hex')
const hash = sha256(executable)
console.log('client', hash)
let begin = Date.now()
function mark(label) {
  console.log(Date.now() - begin, label)
}
const screen = async (name) => {
  await delay(350)
  writeFileSync(join(outputDir, name + '.png'), Buffer.from(await evaluate(null), 'base64'))
  mark(name)
}
const visible = (label) =>
  until(() => evaluate('document.body.innerText.includes(' + JSON.stringify(label) + ')'), label)
const L = (op, args = {}) => call('lesson', { request: { op, ...args } })
const root = async () => {
  const path = (await call('protection_status')).directory
  assert.ok(
    canonical(path) === canonical(profile) ||
      canonical(path).startsWith(canonical(profile + '.knowpaper-libraries') + '\\'),
  )
  return path
}
async function restore(file) {
  await root()
  assert.equal((await chooseFile('preview_restore', '选择知卷备份', file)).manifest.schema_version, 11)
  await call('confirm_restore')
  await stop()
  await start()
  assert.equal(await call('database_status'), 11)
  await root()
}
const check = (expr) => until(() => evaluate(expr), expr)
const press = async (sel) => {
  await check('!!document.querySelector(' + JSON.stringify(sel) + ')')
  await evaluate('document.querySelector(' + JSON.stringify(sel) + ').click()')
}
const input = (sel, value) =>
  evaluate(
    `(()=>{const e=document.querySelector(${JSON.stringify(sel)});Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e),'value').set.call(e,${JSON.stringify(value)});e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))})()`,
  )
const topic = async (s) => {
  await press('[data-knowledge-id="study-' + s + '"]:enabled')
  await visible('新建讲解')
  await check('!!document.querySelector(".lessons:enabled")')
}
const home = async () => {
  await click('知识库')
  await topic('math')
}
const summary = (t) =>
  check(
    `[...document.querySelectorAll('.lessons summary')].some(s=>{if(s.textContent===${JSON.stringify(t)}){s.click();return true}})`,
  )
const shot = async (name, sel) => {
  await evaluate('document.querySelector(' + JSON.stringify(sel) + ").scrollIntoView({block:'center'})")
  await screen(name)
}
const restart = async () => {
  await stop()
  await start()
  assert.equal(await call('database_status'), 11)
  await root()
  await home()
}
async function inventory(name) {
  const dir = await root(),
    db = new DatabaseSync(join(dir, 'study.sqlite3'), { readOnly: true }),
    all = {}
  const digest = (v) => createHash('sha256').update(JSON.stringify(v)).digest('hex')
  try {
    assert.equal(db.prepare('pragma integrity_check').get().integrity_check, 'ok')
    assert.deepEqual(db.prepare('pragma foreign_key_check').all(), [])
    if (process.argv.includes('--d')) {
      for (const {name:t,seq} of db.prepare('select name,seq from sqlite_sequence').all()) {
        assert.ok(['lesson_revision','lesson_review','question_revision','verification_record'].includes(t))
        assert.equal(seq,db.prepare('select max(id) as n from '+t).get().n)
      }
      console.log('inventory',name,'integrity ok, FK empty, sequences checked')
    }
    for (const { name: t } of db.prepare("select name from sqlite_schema where type='table'").all()) {
      assert.match(t, /^\w+$/)
      const cols = db
        .prepare('select name from pragma_table_info(?) where pk>0 order by pk')
        .all(t)
        .map((c) => c.name)
      const st = db.prepare('select * from "' + t + '"')
      st.setReadBigInts(true)
      const rows = st
        .all()
        .map((row) => {
          const values = Object.fromEntries(
            Object.entries(row).map(([k, v]) => [
              k,
              typeof v === 'bigint'
                ? ['integer', String(v)]
                : v instanceof Uint8Array
                  ? ['blob', Buffer.from(v).toString('hex')]
                  : v,
            ]),
          )
          return [digest(cols.length ? cols.map((c) => values[c]) : values), digest(values)]
        })
        .sort()
      all[t] = { count: rows.length, rows }
    }
    for (const folder of ['attachments', 'paper-pdfs'])
      for (const shard of (process.argv.includes('--d') || (process.argv[6] === '--c1' && (folder === 'paper-pdfs' || process.argv[7]?.startsWith('--c1c')))) && !existsSync(join(dir, folder))
        ? [] : readdirSync(join(dir, folder)))
        for (const file of readdirSync(join(dir, folder, shard))) {
          const rel = folder + '/' + shard + '/' + file,
            path = join(dir, rel)
          all[rel] = { bytes: readFileSync(path).length, sha256: sha256(path) }
          assert.equal(all[rel].sha256, file)
        }
  } finally {
    db.close()
  }
  writeFileSync(join(outputDir, name + '.json'), JSON.stringify(all, null, 2))
  return all
}
import { readdirSync, renameSync } from 'node:fs'
try {
  await start()
  if (process.argv.includes('--fresh-d')) {
    assert.equal(await call('database_status'),9)
    assert.equal(canonical(await root()),canonical(profile))
    const initial=await inventory('fresh')
    assert.equal(initial.question.count,0)
    assert.equal(Object.keys(initial).length,45)
    assert.equal(await evaluate('!!document.querySelector(".workspace-switch")'),true)
    assert.equal(await evaluate('document.querySelector(".workspace-switch").innerText.includes("精确分值编辑")'),false)
    await click('知识库')
    await visible('数学')
    await screen('fresh')
    mark('D01 isolated first launch')
  }
  if(process.argv[7]==='--d1b1'){
    const { run } = await import('./d1b1.mjs')
    await run({call, invoke, inventory, root, L, shot, screen, home, click, press, visible, check, evaluate, chooseFile, stop, start,
      profile, outputDir:resolve(outputDir), pid:()=>processHandle.pid})
    assert.equal(sha256(executable),hash)
  } else if (process.argv[7]==='--daily') {
    await restore(seed)
    const {daily}=await import('./daily.mjs')
    await daily({call,inventory,press,shot,click,visible,check,input})
    assert.equal(sha256(executable),hash)
  } else if (['--c1c1','--c1c1-perf'].includes(process.argv[7])) {
    const { run } = await import(process.argv[7] === '--c1c1' ? './c1c1.mjs' : './c1c1-perf.mjs')
    await run({call, invoke, chooseFile, root, inventory, restore, outputDir:resolve(outputDir), sha256, press, shot, screen, click, visible, seed, check, input, evaluate})
    assert.equal(sha256(executable), hash)
  } else if (process.argv[7] === '--c1c') {
    const { run } = await import('./c1c.mjs')
    await run({call, invoke, chooseFile, root, inventory, restore, outputDir:resolve(outputDir), sha256, L, press, shot, screen, click, visible, seed, check, input, evaluate})
    assert.equal(sha256(executable), hash)
  } else {
    await restore(seed)
    mark(['--b21','--c1'].includes(process.argv[6]) ? 'seed restored' : 'T01')
    if(process.argv.includes('--d')) await inventory('seeded')
    await home()
    if (['--b21','--c1'].includes(process.argv[6])) {
      const { regression } = process.argv[6] === '--c1' ? await import('./c1.mjs') : await import('./b21.mjs')
      await regression({
        evaluate,
        check,
        click,
        press,
        topic,
        input,
        visible,
        call,
        invoke,
        L,
        mark,
        shot,
        inventory,
        root,
        sha256,
        restart,
        restore,
        home,
        chooseFile,
        outputDir,
      })
      assert.equal(sha256(executable), hash)
    } else await originalRegression()
    if(process.argv.includes('--d')) await inventory('end')
  }
} catch (e) {
  console.error(e)
  if (socket?.readyState === 1) {
    console.error((await evaluate('document.body.innerText')).slice(-1100))
    await screen('failure')
    if (process.argv[6] === '--c1' || process.argv.includes('--d')) await evaluate("document.querySelector('.context-dialog button[type=button]')?.click()")
    if (await evaluate("!!document.querySelector('.lessons .ProseMirror')")) await click('保留草稿')
    await delay(500)
  }
  throw e
} finally {
  await stop()
}

async function originalRegression() {
  for (const [name, key] of Object.entries({
    物理: 'physics',
    生物: 'biology',
    语文: 'chinese',
    英语: 'english',
    化学: 'chemistry',
    历史: 'history',
    地理: 'geography',
    思想政治: 'politics',
    数学: 'math',
  })) {
    await click(name)
    await topic(key)
    if (['history', 'geography', 'politics'].includes(key)) {
      await visible('本知识点暂无讲解')
      await click('关联练习')
      await visible('未找到试题')
      await click('返回讲解')
    } else {
      await check('!!document.querySelector(".lessons article")')
      if (key === 'physics') await check('!!document.querySelector(".lessons article table")')
    }
  }
  mark('T02 T03 T08')
  await check(
    'document.querySelector(".lessons article img")?.naturalWidth>0 && !!document.querySelector(".lessons .katex")',
  )
  for (const v of [1, 2, 3]) await check(`!!document.querySelector('[data-question-version="${v}"]')`)
  await summary('展开答案与解析')
  await visible('把负数放进括号')
  await shot('read', '.lessons article h2')
  await click('平移与顶点')
  await visible('向右平移两格')
  await visible('我的顶点笔记')
  await click('公共版')
  await visible('公共修订示例')
  await click('个人版')
  await visible('我的顶点笔记')
  mark('T23 post-update')
  await click('从图像读二次函数')
  await visible('横轴每格')
  mark('T04-T12')
  const original = await L('read', { id: 'lesson-0' })
  const pin = original.body.blocks.find((b) => b.kind === 'example' && b.question === 'table')
  assert.ok(pin)
  const old = (await call('read_revision', { revisionId: pin.pinned })).revision
  await call('save_user_revision', {
    questionId: pin.question,
    expectedCurrent: pin.pinned,
    contentJson: JSON.stringify({
      ...old.content,
      analysis: {
        type: 'doc',
        content: [{ type: 'paragraph', content: [{ type: 'text', text: '新版试题' }] }],
      },
    }),
  })
  assert.deepEqual((await L('read', { id: 'lesson-0' })).body, original.body)
  await evaluate('document.querySelector(".lessons article").scrollIntoView()')
  const pos = await evaluate('scrollY')
  await click('关联练习')
  await check('document.querySelectorAll(".lessons dialog section > [data-question-version]").length===2')
  await press('.lessons dialog input[type=checkbox]')
  await check('document.querySelectorAll(".lessons dialog section > [data-question-version]").length===3')
  await click('返回讲解')
  await delay(400)
  assert.equal(await evaluate('scrollY'), pos)
  mark('T13-T16')
  await click('新建讲解')
  await visible('编辑个人版 · 派生自')
  await delay(600)
  await input('.lessons fieldset label input', '我的推导')
  await delay(400)
  await check(`document.querySelector('.lessons fieldset label input').value==='我的推导'`)
  await evaluate(
    "document.querySelector('.lessons .ProseMirror').focus();document.execCommand('insertText',false,'平方后为非负数')",
  )
  await click('插入独立公式')
  await input('.lessons textarea', 'y=x^2')
  await click('应用公式')

  await evaluate(
    `(async()=>{const f=document.querySelector('.lessons input[type=file]'),dt=new DataTransfer(),canvas=document.createElement('canvas');canvas.width=48;canvas.height=48;canvas.getContext('2d').fillRect(5,5,20,20);dt.items.add(new File([await new Promise(r=>canvas.toBlob(r))],'square.png',{type:'image/png'}));f.files=dt.files;f.dispatchEvent(new Event('change',{bubbles:true}))})()`,
  )
  await delay(900)
  console.log(
    await evaluate(
      "[document.querySelector('.lessons fieldset label input').value,document.querySelector('.ProseMirror').innerText,document.querySelector('.lessons [role=alert]')?.innerText]",
    ),
  )
  await check('!!document.querySelector(".ProseMirror img")')
  await click('添加正文')
  await press('.lessons section:nth-of-type(2) .toolbar button:nth-of-type(5)')
  await delay(1200)
  await visible('草稿已保存')
  await shot('editor', '.lessons .ProseMirror')
  await click('保存个人修订')
  await visible('我的推导')
  await check(
    '!!document.querySelector(".lessons article table")&&!!document.querySelector(".lessons article img")&&!!document.querySelector(".lessons article .katex")',
  )
  await summary('管理讲解')
  await input('.lessons [name=position]', '90')
  await click('设置排序')
  await delay(400)
  mark('T17-T20')
  const editor = async (title) => {
    await visible('编辑个人版 · 派生自')
    await delay(400)
    await input('.lessons fieldset label input', title)
    await delay(1000)
    await visible('草稿已保存')
  }
  const article = async (title) =>
    check(`document.querySelector('.lessons article h2')?.textContent===${JSON.stringify(title)}`)
  const d = process.argv.includes('--d')
  const ids = original.body.blocks.filter(b=>b.kind==='example').map(b=>b.pinned)
  const confirmExamples = async () => {
    if (!d) return
    await check('document.querySelectorAll(".context-dialog input[type=checkbox]").length===' + ids.length)
    await evaluate('document.querySelectorAll(".context-dialog input[type=checkbox]").forEach(x=>x.click())')
    await input('.context-dialog [name=reference]', 'D synthetic examples only')
    await click('本次已核对，继续')
  }
  const save = async (title) => {
    await click('保存个人修订')
    await confirmExamples()
    await article(title)
  }
  await click('从图像读二次函数')
  await article('从图像读二次函数')
  await click('基于此版编辑个人版')
  await editor('图像笔记')
  await save('图像笔记')
  await click('公共版')
  await article('从图像读二次函数')
  await click('个人版')
  await article('图像笔记')
  await summary('审核历史与追加 · 修订 #' + (await L('read', { id: 'lesson-0' })).revision)
  await input('[name=reviewer]', '合成演示员')
  await input('[name=evidence]', '代入复算')
  await input('[name=verdict]', 'pass')
  await click('追加记录')
  await visible('人工审核 通过')
  await shot('review', '.lessons article h2')
  await input('[aria-label=历史修订]', String(original.revision))
  await article('从图像读二次函数')
  await click('基于此版编辑个人版')
  await editor('历史另存')
  await save('历史另存')
  await visible('暂无审核')
  const base = await L('read', { id: 'lesson-0' })
  assert.deepEqual(base.reviews, [])
  mark('T21 T22 T24 T25 T33 T34')
  await click('基于此版编辑个人版')
  await editor('正常恢复')
  requestClose()
  await click('保留草稿并离开')
  await stop(() => {})
  await start()
  await root()
  await home()
  await visible('正常恢复')
  await click('恢复草稿')
  await visible('编辑个人版 · 派生自')
  assert.equal(await evaluate('document.querySelector(".lessons fieldset label input").value'), '正常恢复')
  await editor('异常恢复')
  const tokens = await L('drafts')
  assert.equal(tokens.length, 1)
  assert.equal((await L('recover', { token: tokens[0] })).body.title, '异常恢复')
  await stop(() => processHandle.kill())
  await start()
  await root()
  await home()
  await visible('异常恢复')
  await click('恢复草稿')
  await visible('编辑个人版 · 派生自')
  assert.equal(await evaluate('document.querySelector(".lessons fieldset label input").value'), '异常恢复')
  await shot('recovery', '.lessons fieldset label input')
  mark('T26 T27')
  const winner = await L('start', {
    id: 'lesson-0',
    token: randomUUID(),
    base: base.revision,
    expected: base.revision,
    scope: 'user',
    body: { ...base.body, title: '并行版本' },
  })
  const confirmation = d ? {
    nonce:(await call('context_snapshot',{ids,action:'lesson/'+winner.token+'/1'})).nonce,
    reference:'D synthetic parallel edit'
  } : undefined
  await L('commit', { token: winner.token, seq: 1, confirmation })
  await click('保存个人修订')
  await confirmExamples()
  await visible('版本已变化')
  if(d) await screen('conflict')
  await click('保留草稿')
  await click('对照冲突')
  await visible('当前个人版')
  await visible('并行版本')
  await visible('异常恢复')
  await click('取消并保留原稿')
  await click('对照冲突')
  await click('以当前版本为基线转入新会话')
  await editor('合并笔记')
  await save('合并笔记')
  assert.equal((await L('recover', { token: tokens[0] })).body.title, '异常恢复')
  await click('新建讲解')
  await click('取消编辑')
  await click('继续编辑')
  await click('取消编辑')
  await click('放弃本次创建')
  await visible('合并笔记')
  assert.deepEqual(await L('drafts'), tokens)
  assert.equal((await L('list', { node: 'study-math' })).length, 3)
  mark('T28-T30')
  await click('平移与顶点')
  await article('平移与顶点')
  await evaluate(
    "[...document.querySelectorAll('.lessons summary')].find(x=>x.textContent==='管理讲解').parentElement.open=true",
  )
  await click('回收本篇讲解')
  await article('合并笔记')
  await restart()
  await summary('讲解回收站')
  await visible('恢复讲解')
  await shot('bin', '.lessons details:last-child')
  await click('恢复讲解')
  await article('平移与顶点')
  mark('T35 T36')
  if(d) return
  const hide = async (kind, id) => {
    await call('trash_resource', { kind, id, operation: randomUUID() })
    const item = (await call('list_trash')).find((x) => x.target_id === id && x.resource_type === kind)
    assert.ok(item)
    return () => call('restore_trash', { id: item.id })
  }
  const draftStatus = async () => (await L('diagnose', { token: tokens[0] })).status
  const asset = original.body.images[0].slice(7)
  assert.match(asset, /^[a-f0-9]{64}$/)
  const pic = join(await root(), 'attachments', asset.slice(0, 2), asset)
  assert.equal(sha256(pic), asset)
  assert.ok(!existsSync(pic + '.held'))
  renameSync(pic, pic + '.held')
  try {
    assert.equal(await draftStatus(), 'repair')
    await click('英语')
    await click('数学')
    await topic('math')
    await visible('需要修复依赖')
    await shot('repair', '.lessons')
  } finally {
    renameSync(pic + '.held', pic)
  }
  const restoreQuestion = await hide('question', pin.question)
  try {
    assert.equal(await draftStatus(), 'repair')
    await click('英语')
    await click('数学')
    await topic('math')
    await visible('例题修订不可用')
  } finally {
    await restoreQuestion()
  }
  assert.equal(await draftStatus(), 'conflict')
  const operation = randomUUID()
  await L('remove', { id: 'lesson-2', operation })
  const restorePoint = await hide('knowledge', 'study-physics')
  assert.ok((await L('trash')).find((x) => x.operation === operation).reason)
  await restorePoint()
  assert.deepEqual(await L('list', { node: 'study-physics' }), [])
  assert.equal((await L('trash')).find((x) => x.operation === operation).reason, null)
  mark('T31 T32 T37')
  const before = await inventory('before'),
    dir = await root(),
    archive = resolve(outputDir, 'round.knowbackup')
  assert.equal((await chooseFile('create_backup', '保存知卷完整备份', archive)).schema_version, 11)
  await restore(archive)
  assert.notEqual(await root(), dir)
  const after = await inventory('after')
  const auditDb = new DatabaseSync(join(await root(), 'study.sqlite3'), { readOnly: true })
  assert.equal(
    auditDb
      .prepare(
        "select count(*) n from backup_record where location_label='round.knowbackup' and schema_version=11 and verified=0",
      )
      .get().n,
    1,
  )
  auditDb.close()
  const changed = Object.keys(before).filter((k) => JSON.stringify(before[k]) !== JSON.stringify(after[k]))
  console.log('changed', changed)
  assert.deepEqual(changed, ['backup_record'])
  assert.equal(after.backup_record.count, before.backup_record.count + 1)
  for (const row of before.backup_record.rows)
    assert.ok(after.backup_record.rows.some((r) => JSON.stringify(r) === JSON.stringify(row)))
  assert.deepEqual({ ...before, backup_record: after.backup_record }, after)
  await home()
  await article('合并笔记')
  await click('关联练习')
  await visible('仅直接关联')
  await click('返回讲解')
  await article('合并笔记')
  await shot('restored', '.lessons article h2')
  await check('document.querySelector(".lessons article img")?.naturalWidth>0')
  await check('document.querySelectorAll(".lessons article [data-question-version]").length===3')
  await click('相关知识点 · 代入计算')
  await visible('本知识点暂无讲解')
  await topic('math')
  await article('合并笔记')
  await click('基于此版编辑个人版')
  await editor('重启后笔记')
  await save('重启后笔记')
  await restart()
  await article('重启后笔记')
  assert.equal(sha256(executable), hash)
  mark('T38-T40')
}
