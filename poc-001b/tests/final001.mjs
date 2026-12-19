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

import {fixturePdf, assertRubricRegion} from './windows-exact-revision.mjs'
const [exeArg,identifier,outputDir] = process.argv.slice(2)
assert.match(identifier,/^org\.shandong-study\.score-b-test-[a-f0-9]{8}$/)
const fixturesOnly = process.argv[5] === '--b2-fixtures'
const routing = process.argv[5] === '--routing'
mkdirSync(outputDir)
const executable = resolve(exeArg)
assert.ok(readFileSync(executable).includes(Buffer.from(identifier)), 'Executable must contain the isolated application identifier')
const appData = process.env.APPDATA
assert.ok(appData, 'Missing roaming profile location')
const profile = join(appData, identifier)
assert.ok(!existsSync(profile) && !existsSync(profile+'.knowpaper-libraries'))
// Preview lifecycle constants also occur in isolated builds. Check the Tauri config context.
const binary = readFileSync(executable)
const embedded = id => ['knowpaper-preview','knowpaper-preview0.2.1'].some(prefix =>
  binary.includes(Buffer.from(prefix+id+'mainindex.html')))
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
    const timer = setTimeout(() => { cleanup(); fail(Error('CDP reply timed out')) }, 120_000)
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
      else ok(expression===null?message.result.data:message.result.result.value)
    }
    channel.addEventListener('message', receive)
    channel.addEventListener('close', closed, { once: true })
    channel.send(JSON.stringify({ id: request, method: expression===null?'Page.captureScreenshot':'Runtime.evaluate', params: expression===null?{}:{ expression, awaitPromise: true, returnByValue: true } }))
  })
  return reply
}

function requestClose() {
  execFileSync(shell, ['-NoProfile', '-Command',
    'if (!(Get-Process -Id ' + processHandle.pid + ').CloseMainWindow()) { exit 1 }'], { windowsHide: true })
}

async function stop(close = requestClose) {
  socket?.close()
  socket = undefined
  if (!processHandle || processHandle.exitCode !== null) return
  close()
  await until(() => processHandle.exitCode !== null || processHandle.signalCode !== null, 'app exit')
  await until(async () => {
    try { await fetch('http://127.0.0.1:' + port + '/json/list', { signal: AbortSignal.timeout(2000) }); return false }
    catch { return true }
  }, 'WebView target closed')
}

async function chooseFile(command, title, filename, reject = false, args) {
  console.log('dialog',command,title)
  const request = reject ? invoke(command, args) : call(command, args)
  const [, result] = await Promise.all([
    execute(shell, ['-NoProfile', ...(fixturesOnly ? [] : ['-ExecutionPolicy', 'Bypass']), '-File', 'tests/windows-pdf-dialog.ps1',
      '-AppProcess', String(processHandle.pid), '-Title', title, '-Filename', filename], { windowsHide: true, timeout: 90000 }),
    request,
  ])
  return result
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
const sha256 = (path) => createHash('sha256').update(readFileSync(path)).digest('hex')
const doc = (text) => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] })
const unknown = { state: 'unknown' }
const outputName = '保存知卷精确资源包'
const selectName = '选择本地知卷资源包'


const hash=sha256(executable)
console.log('client',hash)
let begin=Date.now()
function mark(label){console.log(Date.now()-begin,label)}
const screen=async name=>{
  await delay(350)
  writeFileSync(join(outputDir,name+'.png'),Buffer.from(await evaluate(null),'base64'))
  mark(name)
}
const visible=label=>until(()=>evaluate('document.body.innerText.includes('+JSON.stringify(label)+')'),label)
async function showRevision(id, text) {
  const selector = JSON.stringify('article[aria-label="修订 '+id+'"]')
  await until(()=>evaluate('document.querySelector('+selector+')?.innerText.includes('+JSON.stringify(text)+')'), 'revision '+id+' '+text)
  await evaluate("document.querySelector("+selector+").scrollIntoView({block:'center'})")
}
const press=async selector=>{
  await until(()=>evaluate("!!document.querySelector("+JSON.stringify(selector)+")"),selector)
  await evaluate("document.querySelector("+JSON.stringify(selector)+").click()")
}
const selectValue=async (name,value)=>{
 const s='select[aria-label="'+name+'"]'
 await until(()=>evaluate('!!document.querySelector('+JSON.stringify(s+' option[value="'+value+'"]')+')'),name)
 await evaluate('(()=>{let e=document.querySelector('+JSON.stringify(s)+');e.value='+JSON.stringify(value)+';e.dispatchEvent(new Event("change",{bubbles:true}))})()')
 await delay(250)
}
try{
 await start()
 const root=async()=>{
  const dir=(await call('protection_status')).directory
  assert.ok(canonical(dir)===canonical(profile)||canonical(dir).startsWith(canonical(profile+'.knowpaper-libraries')+'\\'))
  return dir
 }
 await root()
 if (routing) {
   await visible('最近试题')
   assert.deepEqual(await call('list_questions'), [])
 }
 await screen('startup')
 if(await call('database_status')===9){await call('upgrade_exact_schema');await stop();await start()}
 assert.equal(await call('database_status'),10)
 await root()
  const path = (name) => join(resolve(outputDir), name)

  const seed = path('pack-schema10-seed.knowbackup')
  assert.equal((await chooseFile('create_backup', '保存知卷完整备份', seed)).schema_version, 10)
  const attachment = await evaluate(`(async () => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 16
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#7953aa'
    ctx.fillRect(0, 0, 16, 16)
    const png = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'))
    return window.__TAURI_INTERNALS__.invoke('import_attachment', await png.arrayBuffer(), {headers:{'x-image-media-type':'image/png'}})
  })()`)
  const pdfPath = path('pack-authored-source.pdf')
  const rubric = ['Q1 Solve 2x=8. 7.5 points, advisory 0.5', 'Q2 12.5 points', 'Q3 0.25 points', 'Q4 0 points',
    'Q5 total not stated', 'Q6 a 0.25 points, b not stated', 'Q7 a 1.25 points, b 1.25 points']
  fixturePdf(pdfPath, rubric.map((text, i) => ({ text, y: 0.14 + i * 0.1 })))
  const layout = execFileSync('pdftotext.exe', ['-layout', pdfPath, '-'], { encoding: 'utf8', windowsHide: true })
  const geometry = execFileSync('pdftotext.exe', ['-bbox-layout', pdfPath, '-'], { encoding: 'utf8', windowsHide: true })
  const region = (i) => ({ page_index: 0, rect: [0.1, 0.1 + i * 0.1, 0.88, 0.18 + i * 0.1] })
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
    id: 'public-exact-fixture-q' + i, subject_id: 'math', revision: 'r1', knowledge: ['linear'], rights_id: rightsId,
    content: {
      revision: { schema_version: 3, question_type: 'fixture', original_score: unknown,
        stem: doc('求解 2x = 8 · 练习 ' + i), answer: doc('x = 4 · 答案 ' + i), analysis: doc('等式两边同时除以 2 · 解析 ' + i),
        parts: [], parts_cover_total: false, ...fields },
      source_snapshot: i === 4 ? [] : [{
        paper_id: paperId, paper_file_id: file.sha256, sha256: file.sha256, page: 1,
        occurrences: [{ source_key: String(i + 1), ordinal: 0, region: region(i) }],
      }],
    },
  }))
  if (routing) {
    Object.assign(questions[2].content.revision,{question_type:'多选题',stem:doc('Select even values. A. 2 B. 3 C. 4'),
      answer:doc('ChoiceAC'),analysis:doc('Both divide by two.')})
    const lab = questions[6].content.revision
    Object.assign(lab,{question_type:'实验题',stem:doc('LabData: temperatures 10 and 25 C'),answer:null,analysis:null})
    Object.assign(lab.parts[0],{prompt:doc('FindRise'),answer:doc('Rise15')})
    Object.assign(lab.parts[1],{prompt:doc('DoubleRise'),answer:doc('Double30')})
  }
  const authoring = { pack_id: 'synthetic-exact-pack', version: '1.0.0', upgrades_from: null,
    display_name: 'Synthetic exact public test', source: 'Original synthetic acceptance fixture',
    rights: { entries: [{ id: rightsId, source: 'Acceptance fixture authoring', author: 'Synthetic fixture author',
      license: 'CC0-1.0', statement: 'Original fixture', redistribution_claimed: true, scope: 'All synthetic records' }] },
    knowledge: [{id:'linear',subject_id:'math',parent_id:null,title:'一次方程',aliases:[],sort_order:1,rights_id:rightsId}], questions, papers: [{
      id: paperId, subject_id: 'math', title: '一次方程练习卷 2024',
      metadata: { year: 2024, region: 'Synthetic', source: 'Original synthetic' }, rights_id: rightsId,
      files: [{ role: 'original', sha256: file.sha256, name: 'synthetic.pdf', rights_id: rightsId }],
      occurrences: questions.map(({ id }, i) => ({ question_id: id, source_key: String(i + 1), regions: [region(i)] })),
    }],
  }

  const importFile=async(name,line)=>{
    const filename=path(name+'.pdf')
    fixturePdf(filename,[{text:line,y:.14}])
    return chooseFile('import_paper_pdf','导入试卷 PDF',filename,false,{input:{title:name,subject_id:'math',role:'original'}})
  }
  for(const [role,line] of [['answer','Q1 x = 4'],['analysis','Q1 Divide by 2: x = 4']]){
    const f=await importFile(role,line)
    authoring.papers[0].files.push({role,sha256:f.sha256,name:role+'.pdf',rights_id:rightsId})
  }
  const next=await importFile('year2025','Q1 Solve 2x=10')
  const annual=structuredClone(authoring)
  annual.version='1.1.0'
  annual.upgrades_from='1.0.0'
  const extra=structuredClone(questions[4])
  extra.id='public-exact-fixture-q7'
  Object.assign(extra.content.revision,{stem:doc('2025 求解 2x=10'),answer:doc('5'),analysis:doc('两边除以 2')})
  annual.questions.push(extra)
  annual.papers.push({...authoring.papers[0],id:'paper2025',title:'一次方程练习卷 2025',metadata:{...authoring.papers[0].metadata,year:2025},
    files:[{role:'original',sha256:next.sha256,name:'year2025.pdf',rights_id:rightsId}],
    occurrences:[{question_id:extra.id,source_key:'1',regions:[region(0)]}]})
  const fix=structuredClone(annual)
  fix.version='1.2.0'
  fix.upgrades_from='1.1.0'
  fix.questions[0].revision='r2'
  fix.questions[0].content.revision.analysis=doc('同除以非零数 2，得到 x = 4')
  const [first,year,update]=await (async()=>{
    const result=[]
    for(const spec of [authoring,annual,fix]){
      const file=path(spec.version+'.studyzip')
      assert.ok(await chooseFile('create_exact_resource_pack',outputName,file,false,{authoring:spec}))
      console.log(spec.version,sha256(file))
      result.push(file)
    }
    return result
  })()
  if (!fixturesOnly) execFileSync('python',['tests/windows-exact-pack-fixtures.py',first,resolve(outputDir),'wrong-protocol'],{windowsHide:true})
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
      return { counts: db.prepare("select (select count(*) from question) as q,(select count(*) from paper) as p").get(), versions, installedFiles, revisions: db.prepare(`SELECT question_id,scope,content_version,count(*) AS records
        FROM question_revision WHERE question_id LIKE 'public-exact-fixture-q%' GROUP BY question_id,scope,content_version
        ORDER BY question_id,scope,content_version`).all() }
    } finally { db.close() }
  }
  const restore = async (archive) => {
    assert.equal((await chooseFile('preview_restore', '选择知卷备份', archive)).manifest.schema_version, 10)
    await call('confirm_restore')
    await stop()
    await start()
    assert.equal(await call('database_status'), 10)
  }

  await restore(seed)
  const before=await root()
  const check=async(q,p)=>{
    assert.equal(await call('database_status'),10)
    assert.equal(sha256(executable),hash)
    const snapshot=await audit()
    assert.deepEqual({...snapshot.counts},{q,p})
    console.log(JSON.stringify({q,p,files:snapshot.installedFiles.length,versions:snapshot.versions.map(v=>v.version)}))
    return snapshot
  }
  await check(0,0)
  begin=Date.now()
  await install(first)
  const base=await check(7,1)
  mark('base')
  const rows = () => call('list_questions', {limit:25})
  const fingerprint = async () => {
    const db = new DatabaseSync(join(await root(), 'study.sqlite3'), {readOnly:true})
    try {
      const data = ['question_revision','composition','composition_item'].map(table =>
        db.prepare('select * from '+table+' order by rowid').all())
      return createHash('sha256').update(JSON.stringify(data)).digest('hex')
    } finally { db.close() }
  }
  async function unchanged(before,label) {
    const after = await fingerprint()
    console.log(label,before,after)
    assert.equal(after,before)
  }
  async function restartFirst(version) {
    const before = await fingerprint()
    const [first] = await rows()
    await stop()
    await start()
    assert.deepEqual((await rows())[0],first)
    await visible(version===3 ? '已读取修订 '+first.current_revision_id : '修订 #'+first.current_revision_id+' · 用户版')
    assert.ok(!(await evaluate("document.body.innerText.includes('不支持的富文本')")))
    await screen('first-v'+version)
    await unchanged(before,'restart-v'+version)
  }
  if (routing) {
    const legacy = await invoke('current_revision',{questionId:(await rows())[0].id})
    assert.equal(legacy.error.kind,'unsupported_content')
    console.log('legacy probe',legacy.error)
    await restartFirst(3)
  }
  const publicBefore=await Promise.all(questions.map((_,i)=>read(i)))
  assert.equal(publicBefore[0].content.original_score.score_units,750)
  assert.equal(publicBefore[3].content.original_score.state,'known_zero')
  assert.equal(publicBefore[4].content.original_score.state,'unknown')
  const id0=questions[0].id
  const partial=[]
  const attempt=async(name,action)=>{
    try{await action();mark(name)}catch(err){partial.push(name);console.log('PARTIAL',name,String(err).slice(0,240));await screen('failed-'+name)}
  }
  if (!fixturesOnly) await attempt('study',async()=>{
    await click('知识库')
    await screen('knowledge')
    await click('试题检索')
    await selectValue('筛选学科','math')
    await selectValue('筛选知识点','linear')
    await click('搜索试题')
    await delay(400)
    await press('[data-search-question-id="'+id0+'"]')
    await click('展开答案')
    await visible('x = 4')
    await screen('answer')
    await click('加入精确组卷')
    await click('打开完整试题')
    await click('阅读当前修订')
    await visible('等式两边同时除以')
    await evaluate("document.querySelector('article[aria-label^=修订]').scrollIntoView({block:'center'})")
    await screen('analysis')
    await press('.paper-sources button')
    await visible('截取题目')
    await delay(850)
    await screen('original')
    await click('已关联试题（7）')
    await click('打开试题')
    await visible('返回原卷定位')
    await until(()=>evaluate("!!document.querySelector('.paper-sources')"),'paper source link')
    await evaluate("document.querySelector('.paper-sources').scrollIntoView({block:'center'})")
    await screen('paper-open')
  })
  const target={kind:'question',id:id0}
  await call('change_favorite_collection',{command:{action:'create',name:'错题复习'}})
  const collection=(await call('favorite_collections')).find(x=>x.name==='错题复习').id
  await call('change_favorites',{command:{action:'add',collection,targets:[target,{kind:'question',id:questions[1].id}]}})
  await call('change_favorites',{command:{action:'mark',target,important:true}})
  const favorites=()=>call('favorite_status',{targets:[target,{kind:'question',id:questions[1].id}]})
  const fav=await favorites()
  assert.ok(fav[0].important)
  await click('我的收藏')
  await screen('favorites')
  if (routing) {
    await press('[data-favorite-id="'+id0+'"] .actions button')
    await visible('已读取修订 '+publicBefore[0].id)
    await screen('favorite-open')
  }
  if (routing) {
    await click('试题检索')
    await delay(400)
    await press('[data-search-question-id="'+id0+'"]:enabled')
    await visible('修订 #'+publicBefore[0].id)
  }
  const fixed = await call('save_exact_composition', { draft: {
    title: '一次方程复习', settings: { scope: '', duration_minutes: null, gap_mm: 4, answer_space_mm: 0, groups: ['fixture'] },
    mode: 'original', items: [{ revision_id: publicBefore[0].id, group: 'fixture' }],
  } })
  const user = await call('save_exact_question', { questionId: questions[0].id, expectedCurrent: publicBefore[0].id,
    contentJson: JSON.stringify({ ...publicBefore[0].content, stem: doc('个人版 2x = 8') }),
  })

  mark('fixed+personal')
  if (routing) {
    const before = await fingerprint()
    await click('打开完整试题')
    await visible('指定历史修订 #'+publicBefore[0].id)
    await visible('等式两边同时除以')
    assert.ok(!(await evaluate("document.body.innerText.includes('个人版 2x = 8')")))
    await screen('pinned')
    await unchanged(before,'stale-search')
  }
  if (!fixturesOnly) {
  const pair=await call('preview_composition',{id:fixed.header.id})
  const paths=await call('export_composition',{id:fixed.header.id,identity:pair.identity,confirmed:false,
    scoring:{mode:'exact_pair',confirmation:{paper_id:fixed.header.id,identity:pair.identity,mode:'original',total_units:750}}})
  for(const kind of ['paper','answers']){
    const pdf=path(kind+'.pdf')
    copyFileSync(paths[kind],pdf)
    const s=execFileSync('pdftotext.exe',['-layout','-enc','UTF-8',pdf,'-'],{encoding:'utf8',windowsHide:true}).replace(/\s/gu,'')
    console.log(kind,s.slice(0,200))
    assert.ok(s.includes('7.5'))
    assert.equal(s.includes('x=4'),kind==='answers')
    execFileSync('pdftoppm.exe',['-scale-to','720','-png',pdf,path(kind)],{windowsHide:true})
  }
  mark('pair')
  }
  const token={id:randomUUID(),sequence:1}
  const draft={token,object_type:'question',object_id:id0,base_revision:user.id,
    payload:{content:{...user.content,stem:doc('草稿 2x = 8')}},attachments:[]}
  assert.equal(await call('put_draft',{draft}),true)
  const draftRead=()=>call('load_draft',{id:token.id})
  const initialDraft=await draftRead()
  const preserved=async()=>{
    assert.deepEqual(await favorites(),fav)
    assert.deepEqual(await draftRead(),initialDraft)
    assert.deepEqual(await read(0),user)
    assert.deepEqual(await call('read_exact_composition',{id:fixed.header.id}),fixed)
    assert.deepEqual(await call('read_exact_revision',{revisionId:publicBefore[0].id}),publicBefore[0])
  }
  await preserved()
  if (!fixturesOnly) {
  const prior=await audit()
  const wrong=await select(path('wrong-protocol.studyzip'),true)
  assert.ok(wrong.error)
  assert.deepEqual(await audit(),prior)
  console.log('rejected',wrong.error.kind??'protocol')
  const again=await select(first)
  console.log('repeat',again.conflicts)
  assert.equal(again.already_installed,true)
  assert.deepEqual(again.conflicts,[])
  console.log('already_installed',again.already_installed)
  assert.deepEqual(await check(7,1),prior)
  }
  await install(year)
  await check(8,2)
  await preserved()
  await install(update)
  const final=await check(8,2)
  await preserved()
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

  assert.deepEqual(updatedData.content.analysis,fix.questions[0].content.revision.analysis)
  mark('versions+preserved')
  await click('试卷库')
  await screen('papers')
  await click('资源管理')
  await screen('packs')
  const backup=path('final.knowbackup')
  await chooseFile('create_backup','保存知卷完整备份',backup)
  mark('backup')
  if (fixturesOnly) {
    assert.equal((await call('database_status')),10)
    console.log('B2 baseline',sha256(backup))
  } else {
  const backedUp = routing && await fingerprint()
  await restore(backup)
  if (routing) await unchanged(backedUp,'backup-restore')
  assert.notEqual(await root(),before)
  assert.deepEqual(await check(8,2),final)
  await preserved()
  assert.deepEqual(await call('read_exact_revision',{revisionId:publicUpdated}),updatedData)
  assert.deepEqual((await call('diagnose_library')).issues,[])
  mark('restore+restart')
  if (routing) {
    const restored = await rows()
    await visible('已读取修订 '+restored[0].current_revision_id)
    await screen('restored-first')
    assert.equal(restored.find(q=>q.id===id0).current_revision_id,user.id)
    await click('SQLite 题库')
    await press('[data-question-id="'+id0+'"]:enabled')
    await visible('已读取修订 '+user.id)
    await click('阅读当前修订')
    await showRevision(user.id,'个人版 2x = 8')
    await screen('personal')
    await click('阅读公共原版')
    await showRevision(publicBefore[0].id,'等式两边同时除以')
    await screen('original-revision')
    await preserved()
  }
  await click('我的收藏')
  await screen('restored')
  await attempt('versions',async()=>{
    await click('试卷库')
    await delay(500)
    await evaluate("[...document.querySelectorAll('.paper-library-list article')].find(x=>x.innerText.includes('2024')).querySelector('button[title^=SHA]').click()")
    await visible('打印原卷')
    const options=await evaluate("[...document.querySelector('[aria-label=\"PDF 版本\"]').options].map(x=>[x.value,x.text])")
    for(const [role,name] of [['答案','key'],['解析','solution'],['原卷','return']]){
      await selectValue('PDF 版本',options.find(x=>x[1].includes(role))[0])
      await visible('打印原卷')
      await delay(700)
      await screen(name)
    }
  })
  await attempt('print-entry',async()=>{
    await click('打印原卷')
    await visible('打开系统打印')
    await screen('print')
    await click('关闭打印')
  })
  await attempt('trash',async()=>{
    const id=randomUUID()
    await call('create_knowledge',{id,subjectId:'math',parentId:null,title:'移项练习',sortOrder:5})
    await call('trash_resource',{kind:'knowledge',id,operation:randomUUID()})
    const item=(await call('list_trash')).find(x=>x.target_id===id)
    await call('restore_trash',{id:item.id})
    assert.ok((await call('list_knowledge',{subjectId:'math'})).some(x=>x.id===id))
  })
  await attempt('auto',async()=>{
    await click('精确分值编辑')
    await visible('读取精确编辑')
    await delay(500)
    await evaluate(`(()=>{const e=document.querySelector('[aria-label="精确题型"]')
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,'合成练习')
      e.dispatchEvent(new Event('input',{bubbles:true}))})()`)
    await delay(3200)
    console.log('drafts',(await call('list_drafts')).length)
    await screen('auto')
    await click('知识库')
    await click('保留草稿并离开')
    assert.ok((await call('list_drafts')).length>=2)
  })
  if (routing) {
    for(const i of [2,6]) assert.deepEqual(await read(i),publicBefore[i])
    const labPaper=await call('save_exact_composition',{draft:{
      title:'实验与选择',settings:{scope:'',duration_minutes:null,gap_mm:4,answer_space_mm:0,groups:['fixture']},
      mode:'original',items:[2,6].map(i=>({revision_id:publicBefore[i].id,group:'fixture'}))}})
    const labId=labPaper.header.id
    const {identity}=await call('preview_composition',{id:labId})
    const pairPaths=await call('export_composition',{id:labId,identity,confirmed:false,
      scoring:{mode:'exact_pair',confirmation:{paper_id:labId,identity,mode:'original',total_units:275}}})
    for(const kind of ['paper','answers']){
      const pdf=path('lab-'+kind+'.pdf')
      copyFileSync(pairPaths[kind],pdf)
      const t=execFileSync('pdftotext.exe',['-layout','-enc','UTF-8',pdf,'-'],{encoding:'utf8',windowsHide:true}).replace(/\s/gu,'')
      console.log('lab',kind,t)
      execFileSync('pdftoppm.exe',['-scale-to','720','-png',pdf,path('lab-'+kind)],{windowsHide:true})
      for(const token of ['LabData','A.2B.3C.4','FindRise','DoubleRise']) assert.equal(t.includes(token),kind==='paper')
      for(const token of ['ChoiceAC','Rise15','Double30']) assert.equal(t.includes(token),kind==='answers')
    }
    for(const version of [1,2]) {
      const stem = doc('共享材料：水温记录。A 10℃ B 20℃ · v'+version)
      if(version===2) stem.content.push(questions[1].content.revision.stem.content[1])
      const created = await call('create_question',{questionId:randomUUID(),subjectId:'math',
        contentJson:JSON.stringify({schema_version:version,question_type:'单选题',stem,parts:[],score:4,answer:doc('B')})})
      assert.equal(created.content.schema_version,version)
      await restartFirst(version)
    }
    const before = await fingerprint()
    const recent = await rows()
    assert.equal(recent.length,10)
    const labels = await evaluate("[...document.querySelectorAll('[data-question-id]')].map(e=>e.innerText)")
    assert.equal(new Set(labels).size,recent.length)
    console.log('labels',labels)
    await screen('mixed')
    for (const [i,q] of recent.entries()) {
      await click('SQLite 题库')
      await press('[data-question-id="'+q.id+'"]:enabled')
      await visible(i<2 ? '修订 #'+q.current_revision_id+' · 用户版' : '已读取修订 '+q.current_revision_id)
      console.log('opened',q.id,q.current_revision_id)
      if(i===2 || [2,4,5,6].some(index=>q.id===questions[index].id)){
        await click('阅读当前修订')
        await until(()=>evaluate("!!document.querySelector('article[aria-label^=修订]')"),'revision article')
        await evaluate("document.querySelector('article[aria-label^=修订]').scrollIntoView({block:'center'})")
        await screen('read-'+i)
      }
    }
    await unchanged(before,'recent')
    await preserved()
    // Inject only an additional unsupported fixture into this fresh, verified test library.
    const directory = await root()
    const bad = randomUUID()
    const db = new DatabaseSync(join(directory,'study.sqlite3'))
    try {
      db.prepare("insert into question(id,subject_id) values (?,'math')").run(bad)
      db.prepare("insert into question_revision(question_id,scope,content_version,content_json) values (?,'user',99,?)")
        .run(bad,JSON.stringify({schema_version:99,stem:doc('未知版本'),parts:[]}))
    } finally {db.close()}
    const injected = await fingerprint()
    await click('SQLite 题库')
    await press('[data-question-id="'+bad+'"]:enabled')
    await visible('不支持的富文本内容版本 99')
    await screen('unsupported')
    await press('[data-question-id="'+recent[0].id+'"]:enabled')
    await visible('修订 #'+recent[0].current_revision_id+' · 用户版')
    await screen('recovered')
    await unchanged(injected,'unsupported+recovery')
    await stop()
    await start()
    await visible('不支持的富文本内容版本 99')
    await screen('unsupported-first')
    await press('[data-question-id="'+id0+'"]:enabled')
    await visible('已读取修订 '+user.id)
    await unchanged(injected,'unsupported-startup')
    await preserved()
  }
  assert.deepEqual(partial,[])
  console.log('END',sha256(executable))
  }
} catch(e){
  console.error(e)
  if(socket?.readyState===1)await screen('failure')
  throw e
} finally { await stop() }
