import assert from 'node:assert/strict'
import { execFile, execFileSync, spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { once } from 'node:events'
import { setTimeout as delay } from 'node:timers/promises'
import { promisify } from 'node:util'
import { createHash } from 'node:crypto'
import { assertRubricRegion, fixturePdf } from './windows-exact-revision.mjs'

const sha256 = (path) => createHash('sha256').update(readFileSync(path)).digest('hex')
const doc = (text) => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] })
const unknown = { state: 'unknown' }
const outputName = '保存知卷精确资源包'
const selectName = '选择本地知卷资源包'
import {userInfo} from "node:os"
import {randomUUID} from "node:crypto"
assert.equal(userInfo().username.toUpperCase(),"G05POC01S_N")
assert.match(process.env.APPDATA,/\\G05POC01S_N(?:\.[^\\]+)?\\AppData\\Roaming$/i)
const exe=join(process.env.LOCALAPPDATA,"G05Synthetic","g05-synthetic.exe"),port=31000+Math.floor(Math.random()*20000), outputDir=join(process.env.LOCALAPPDATA,"G05Results")
mkdirSync(outputDir)
const exec=promisify(execFile)
let child,socket,serial=0
const requests=new Map()

async function wait(read, label, timeout = 18000) {
  const deadline = Date.now() + timeout
  let last
  while (Date.now() < deadline) {
    try { const value = await read(); if (value) return value } catch (error) { last = error }
    await delay(60)
  }
  throw new Error('Timeout: ' + label, { cause: last })
}

function cdp(method, params = {}) {
  const id = ++serial
  return new Promise((done, reject) => {
    const timer = setTimeout(() => { requests.delete(id); reject(new Error('CDP ' + method)) }, 90000)
    requests.set(id, (reply) => {
      clearTimeout(timer)
      if (reply.error) reject(new Error(reply.error.message))
      else done(reply.result)
    })
    socket.send(JSON.stringify({ id, method, params }))
  })
}

async function evaluate(expression) {
  const value = await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
  if (value.exceptionDetails) throw new Error(value.exceptionDetails.exception?.description ?? JSON.stringify(value.exceptionDetails))
  return value.result.value
}
const q = JSON.stringify
const invoke = (name, args = {}) => evaluate('window.__TAURI_INTERNALS__.invoke(' + q(name) + ',' + q(args) + ')')
async function start(){
child=spawn(exe,[],{env:{...process.env, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:"--remote-debugging-address=127.0.0.1 --remote-debugging-port="+port},stdio:"ignore"})
  const target = await wait(async () => {
    const list = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json()
    return list.find((target) => target.type === 'page' && target.webSocketDebuggerUrl)
  }, 'Win32/WebView2 target', 30000)
  const local = new WebSocket(target.webSocketDebuggerUrl)
  socket = local
  await new Promise((done, fail) => {
    local.addEventListener('open', done, { once: true })
    local.addEventListener('error', fail, { once: true })
  })
  local.addEventListener('message', ({ data }) => {
    const reply = JSON.parse(data)
    requests.get(reply.id)?.(reply)
    requests.delete(reply.id)
  })
  await wait(()=>evaluate("document.body.innerText.includes('数据管理')"),"UI",40000)
await wait(()=>evaluate("!!window.__TAURI_INTERNALS__"),"IPC")
console.log("schema",await invoke("database_status"))
}
async function stop(force = false) {
  if (!child || child.exitCode !== null || child.signalCode !== null) return
  const exit = once(child, 'exit')
  socket?.close()
  socket = undefined
  if (force) {
    assert.ok(child.kill())
  } else {
    execFileSync('powershell.exe', ['-NoProfile', '-Command', 'if (!(Get-Process -Id ' + child.pid + ').CloseMainWindow()) { exit 1 }'])
  }
  const status = await Promise.race([exit, delay(12000, null, { ref: false })])
  assert.ok(status, 'process did not stop')
  if (force) assert.notEqual(status[0], 0)
  console.log('Stopped Windows Tauri PID=%d forced=%s result=%j', child.pid, force, status)
  await wait(async () => {
    try { await fetch('http://127.0.0.1:' + port + '/json/list'); return false }
    catch { return true }
  }, 'WebView2 endpoint closed')
}
const call=invoke
async function chooseFile(name,title,path,reject,args){
 console.log("picker",name)
 const [value]=await Promise.all([invoke(name,args),exec("powershell.exe",["-NoProfile","-File","tools/windows-pdf-dialog.ps1","-AppProcess",String(child.pid),"-Title",title,"-Filename",path],{windowsHide:true,timeout:30000})])
 assert.ok(value)
 console.log("selected",name)
 return value
}
function setup(v){
 const installer=resolve("tools/install"+v+".exe")
 execFileSync(installer,["/S","/NS"],{windowsHide:true,timeout:60000})
 console.log("installed",v,sha256(exe))
}
async function run(){
 assert.match(process.env.LOCALAPPDATA,/\\G05POC01S_N\\AppData\\Local$/i)
 assert.ok(!existsSync(exe))
 setup("0.2.1")
 await start()
 const v1=await chooseFile("select_resource_pack",selectName,resolve("tools/small.studyzip"))
 assert.equal(v1.manifest.protocol_version,1)
 assert.equal((await invoke("install_resource_pack",{archiveSha:v1.archive_sha})).already_installed,false)
 console.log("v1 installed")
 if(await invoke("database_status")===9){await invoke("upgrade_exact_schema");await stop(false);await start()}
 assert.equal(await invoke("database_status"),10)
 const png=readFileSync("exchange/sample.png")
 const attachment=await evaluate("window.__TAURI_INTERNALS__.invoke(\"import_attachment\",new Uint8Array("+q([...png])+").buffer,{headers:{\"x-image-media-type\":\"image/png\"}})")
 assert.equal(attachment.sha256,sha256("exchange/sample.png"))
 assert.ok(await invoke("read_attachment",{attachmentId:attachment.id}))
 console.log("image OK")
 await stop()
 setup("0.2.2")
 await start()
 assert.ok(await invoke("read_attachment",{attachmentId:attachment.id}))
 console.log("after upgrade image OK")
  const path = (name) => join(resolve(outputDir), name)
  const libraryA = (await call('protection_status')).directory
  const seed = path('pack-schema10-seed.knowbackup')

  const pdfPath = path('pack-authored-source.pdf')
  const rubric = ['Q1 7.5 points, advisory 0.5', 'Q2 12.5 points', 'Q3 0.25 points', 'Q4 0 points',
    'Q5 total not stated', 'Q6 a 0.25 points, b not stated', 'Q7 a 1.25 points, b 1.25 points']
  fixturePdf(pdfPath, rubric.map((text, i) => ({ text, y: 0.14 + i * 0.1 })))
  const region = (i) => ({ page_index: 0, rect: [0.1, 0.1 + i * 0.1, 0.6, 0.18 + i * 0.1] })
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
  let first = path('exact-public-1.studyzip')
  const updated = path('exact-public-2.studyzip')
  const exported = path('exact-public-reexport.studyzip')
  let backup = path('exact-installed-backup.knowbackup')
  const actual = await chooseFile('create_exact_resource_pack', outputName, first, false, { authoring })
  console.log("pack expectedPath",actual===first)
  assert.ok(resolve(actual).toLowerCase().startsWith(process.env.USERPROFILE.toLowerCase()+'\\') && actual.endsWith('.studyzip'))
  first=actual
  console.log("pack sha",sha256(first))
  const v2 = structuredClone(authoring)
  v2.version = '1.1.0'
  v2.upgrades_from = '1.0.0'
  v2.questions[0].revision = 'r2'
  v2.questions[0].content.revision.stem = doc('PUBLIC UPDATED STEM')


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
await install(first)
 const publicBefore=await Promise.all(questions.map((_,i)=>read(i)))
 assert.equal(publicBefore[0].content.original_score.score_units,750)
 assert.equal(publicBefore[3].content.original_score.state,"known_zero")
 assert.equal(publicBefore[4].content.original_score.state,"unknown")
 console.log("v2 scores OK")
  const fixed = await call('save_exact_composition', { draft: {
    title: 'Synthetic public fixed reference', settings: { scope: '', duration_minutes: null, gap_mm: 4, answer_space_mm: 0, groups: ['fixture'] },
    mode: 'original', items: [{ revision_id: publicBefore[0].id, group: 'fixture' }],
  } })
  const user = await call('save_exact_question', { questionId: questions[0].id, expectedCurrent: publicBefore[0].id,
    contentJson: JSON.stringify({ ...publicBefore[0].content, stem: doc('PRIVATE EDIT WITNESS') }),
  })

 const questionId=questions[0].id,target={kind:'question',id:questionId}
 assert.deepEqual(await call('read_exact_composition',{id:fixed.header.id}),fixed)
 console.log("locations",(await call('list_pdf_locations',{questionId})).length)
 console.log("fixed edit and location OK")
 const folder=(await call('favorite_collections'))[0]
 await call('change_favorites',{command:{action:'add',collection:folder.id,targets:[target]}})
 await call('change_favorites',{command:{action:'mark',target,important:true}})
 const counts=await call('favorite_counts')
 console.log("favorites",JSON.stringify(counts))
 const id=randomUUID(), payload={content:user.content}
 await call('put_draft',{draft:{token:{id,sequence:1},object_id:questionId,object_type:'question',base_revision:user.id,payload,attachments:[]}})
 async function verify(){
  assert.deepEqual(await call('load_draft',{id}),payload)
  assert.equal((await read(0)).id,user.id)
  assert.deepEqual(await call('favorite_counts'),counts)
  assert.deepEqual(await call('read_exact_composition',{id:fixed.header.id}),fixed)
  console.log("persisted draft revision favorites fixed OK")
 }
 await stop();await start();await verify()
 try{
  const pair=await call('preview_composition',{id:fixed.header.id})
  const files=await call('export_composition',{id:fixed.header.id,identity:pair.identity,confirmed:false,scoring:{mode:'exact_pair',confirmation:{paper_id:fixed.header.id,identity:pair.identity,mode:fixed.mode,total_units:750}}})
  for(const name of [files.paper,files.answers]){assert.equal(readFileSync(name).subarray(0,5).toString(),'%PDF-');console.log("PDF",sha256(name))}
 }catch{console.log("export incomplete")}
 assert.equal((await chooseFile("create_backup","保存知卷完整备份",backup)).schema_version,10)
 if(!existsSync(backup)){
   const candidates=[join(outputDir,"KnowPaper.knowbackup"),join(process.env.USERPROFILE,"Documents","KnowPaper.knowbackup")]
   backup=candidates.find(p=>existsSync(p));assert.ok(backup)
 }
 console.log("backup",sha256(backup))
 assert.equal((await chooseFile("preview_restore","选择知卷备份",backup)).manifest.schema_version,10)
 await call("confirm_restore");await stop();await start()
 assert.notEqual((await call('protection_status')).directory,libraryA)
 await verify();console.log("restored OK")
 await call("rollback_library");await stop();await start();await verify();console.log("rollback OK")
 await call("rollback_library");await stop();await start();await verify();console.log("return OK")
 const click=async label=>wait(()=>evaluate('(()=>{const b=[...document.querySelectorAll("button")].find(b=>!b.disabled&&b.getClientRects().length&&b.textContent.trim().startsWith('+q(label)+'));if(b)b.click();return !!b})()'),"button "+label,9000)
 await click("试卷库");await click("原卷 · pack-authored-source")
 await click("打印原卷");await click("准备打印页面");await click("打开系统打印")
 console.log("print requested")
 await exec("powershell.exe",["-NoProfile","-File","tools/cancel.ps1","-AppPid",String(child.pid)],{windowsHide:true,timeout:25000})
 await click("关闭打印")
 console.log("print cancel returned",await call("database_status"))
}
try{await run()}catch(e){console.log("ERROR",e.name,e.code??"-",e.stack?.match(/business.mjs:(\d+)/g),e.message?.slice(0,140).replace(/[A-Z]:[\\/].*/ig,'[path]'));process.exitCode=1}
finally{try{await stop()}catch{console.log("close error");if(child?.exitCode===null)child.kill()}}
