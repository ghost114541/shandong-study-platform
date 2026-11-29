// Local runner for the dedicated CONTENT-003 Windows build.
import assert from 'node:assert/strict'
import { spawn, execFile } from 'node:child_process'
import { existsSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { setTimeout as delay } from 'node:timers/promises'
import { promisify } from 'node:util'
import { readJson, runBatch, writeJson } from './content003_batch.mjs'

import { controlledCompositionPdf, controlledPath } from './content003_paths.mjs'
import { TargetGuard } from './content003_target.mjs'
import { applyReviewedCorrections } from './content004_reviewed_corrections.mjs'

const execute = promisify(execFile)
const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const [operation, workspace, executable, manifestArg, registryArg, identityFile, failAfter] = process.argv.slice(2)
const targetGuard = new TargetGuard(workspace, executable, identityFile, resolve(repo, '..'))
const privateRoot = targetGuard.workspace
let child, ws, launchError, id = 0
const pending = new Map()
async function waitFor(fn, label, max = 23000) {
  const stop = Date.now() + max
  let error
  while (Date.now() < stop) {
    if (launchError) throw launchError
    if (label !== 'app close' && child?.exitCode != null) throw Error('Launched application exited')
    try { const value = await fn(); if (value) return value } catch (e) { error = e }
    await delay(150)
  }
  throw new Error('Timeout: '+ label, {cause:error})
}
async function start(switching = false) {
  const env = await targetGuard.beforeLaunch(switching)
  launchError = undefined
  child = spawn(targetGuard.app, [], {cwd: privateRoot, windowsHide:true, env, stdio:'ignore'})
  child.once('error', error => { launchError = error })
  const rows = await waitFor(async () => {
    const found = await targetGuard.listeners()
    return found.length ? found : null
  }, 'WebView2 listener')
  ws = new WebSocket(await targetGuard.target(child, rows))
  await new Promise((ok, fail) => {
    const timer = setTimeout(() => fail(Error('WebView2 socket timeout')), 5000)
    ws.onopen = () => { clearTimeout(timer); ok() }
    ws.onerror = error => { clearTimeout(timer); fail(error) }
  })
  await targetGuard.verifySocket(child)
  ws.onmessage = ({data}) => {
    const m=JSON.parse(data); pending.get(m.id)?.(m)
  }
  await waitFor(() => ev("!!window.__TAURI_INTERNALS__ && !!document.querySelector('main')"), 'app')
  await guard()
  await targetGuard.schema()
  await send('Network.enable')
  await send('Network.setBlockedURLs', {urls:['https://*']})
}
function send(method, params={}) {
  const key=++id
  return new Promise((ok,fail) => {
    const timer=setTimeout(()=>{pending.delete(key); fail(new Error(method+' timeout'))}, 120000)
    pending.set(key, m=>{clearTimeout(timer); pending.delete(key); m.error ? fail(Error(m.error.message)) : ok(m.result)})
    ws.send(JSON.stringify({id:key,method,params}))
  })
}
async function ev(expression) {
  const result=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true})
  if (result.exceptionDetails) throw Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text)
  return result.result.value
}
async function rawCall(command,args={}) {
  const result = await invoke(JSON.stringify(command)+','+JSON.stringify(args))
  if ('error' in result) throw Error(command+': '+result.error)
  return result.value
}
async function invoke(args) {
  return ev('window.__TAURI_INTERNALS__.invoke('+args+
    ').then(value=>({value}),error=>({error:error?.message??JSON.stringify(error)}))')
}
let identityFailure
async function guard(phase) {
  if (identityFailure) throw identityFailure
  try {
    assert.ok(!launchError && child.exitCode === null && ws.readyState === WebSocket.OPEN,
      'Verified process and socket must remain live')
    return await targetGuard.active(rawCall, phase)
  } catch (error) {
    identityFailure = new Error('TARGET_IDENTITY_REJECTED', {cause:error})
    identityFailure.targetIdentityRejected = true
    throw identityFailure
  }
}

async function call(command,args={}) {
  await guard()
  return rawCall(command,args)
}

async function occurrences() {
  await guard()
  const db = controlledPath(targetGuard.expected, join(targetGuard.expected,'study.sqlite3'))
  const code = [
    'from pathlib import Path',
    'import json,sqlite3,sys',
    'conn=sqlite3.connect(Path(sys.argv[1]).as_uri()+"?mode=ro",uri=True)',
    'conn.row_factory=sqlite3.Row',
    'print(json.dumps([dict(row) for row in conn.execute("SELECT paper_id,source_key,question_id FROM question_occurrence")]))',
  ].join('\n')
  const {stdout} = await execute('python',['-B','-c',code,db],{windowsHide:true,timeout:10000})
  return JSON.parse(stdout)
}

async function pick(command,args,dialog,path) {
  await guard()
  const selecting=rawCall(command,args)
  selecting.catch(()=>{})
  await execute('powershell.exe',['-NoProfile','-ExecutionPolicy','Bypass','-File',join(repo,'tests/windows-pdf-dialog.ps1'),
    '-AppProcess',String(child.pid),'-Title',dialog,'-Filename',path],{windowsHide:true,timeout:26000})
  console.log(JSON.stringify({stage:'native_dialog_selected',command}))
  return selecting
}
async function close() {
  if (!child?.pid || child.exitCode !== null || child.signalCode !== null) return
  await execute('powershell.exe',['-NoProfile','-Command',
    '(Get-Process -Id '+child.pid+' -ErrorAction Stop).CloseMainWindow() | Out-Null'], {windowsHide:true})
  await waitFor(()=>child.exitCode !== null, 'app close')
  ws?.close()
}

async function image(bytes) {
  await guard()
  const result = await invoke("'import_attachment',Uint8Array.from(atob("+
    JSON.stringify(bytes.toString('base64'))+"),c=>c.charCodeAt(0)).buffer,"+
    "{headers:{'x-image-media-type':'image/png'}}")
  if ('error' in result) throw Error(result.error)
  return result.value
}

async function click(text) {
  const matcher = '[...document.querySelectorAll("button")].find(b=>!b.disabled && b.textContent.trim().startsWith('+JSON.stringify(text)+'))'
  await waitFor(()=>ev('!!('+matcher+')'),text)
  await ev('('+matcher+').click()')
}

async function verifyVisual(subject, location, expectedImages, analysisText) {
  const paper = (await call('list_paper_records')).find(record=>record.id===location.paper_id)
  const file = paper.files.find(row=>row.id===location.file_id)
  const back = await ev('[...document.querySelectorAll("button")].some(b=>b.textContent.trim()==="返回试卷库")')
  await click(back ? '返回试卷库' : '试卷库')
  await click('原卷 · '+file.original_name)
  await click('已关联试题（')
  const row = '[...document.querySelectorAll("button")].find(b=>b.textContent.trim().startsWith('
    +JSON.stringify(location.source_key+' · 第 ')+'))'
  const open = row+'?.parentElement.querySelectorAll("button")[1]'
  await waitFor(()=>ev('!!('+open+') && !('+open+').disabled'),'source region')
  await ev('('+open+').click()')
  await waitFor(()=>ev('!!document.querySelector(\'[aria-label="PDF 原卷定位"] button\')'),'linked editor')
  if (expectedImages)
    await waitFor(()=>ev('[...document.querySelectorAll("img")].filter(img=>img.complete && img.naturalWidth && img.src.startsWith("data:image/")).length >= '+expectedImages),'attachment rendering')
  const screenshot = async stage => {
    const {data} = await send('Page.captureScreenshot',{format:'png'})
    const path = controlledPath(privateRoot, join(privateRoot,subject+'-'+stage+'.png'), {missing:true})
    writeFileSync(path,Buffer.from(data,'base64'),{flag:'wx'})
    controlledPath(privateRoot, path)
  }
  await screenshot('editor')
  if (analysisText) {
    await click('答案卷预览')
    await waitFor(() => ev('document.querySelector(".paper")?.textContent.includes('+JSON.stringify(analysisText)+')'),
      'rendered explanation')
    await screenshot('answers')
    await click('编辑试题')
  }
  await click('查看原卷 · '+paper.title)
  await waitFor(()=>ev('!!document.querySelector(\'[data-pdf-page="'+(location.page_index+1)+'"][data-pdf-ready=true] canvas\')'),'PDF.js canvas')
  await screenshot('original')
  console.log(JSON.stringify({stage:'native_original_canvas',subject,expectedImages}))
}

try {
  assert.ok(['restore','backup','preview','import','verify','annotate','correct-analysis','probe','export-fixtures','score-fixtures'].includes(operation))
  const manifest = ['probe','export-fixtures','score-fixtures'].includes(operation) ? null :
    controlledPath(privateRoot, manifestArg, {missing:operation === 'backup'})
  const registry = registryArg ? controlledPath(privateRoot, registryArg) : undefined
  if (['import','annotate','correct-analysis'].includes(operation)) assert.ok(registry, 'Private registry required')
  if (operation === 'import') {
    for (const suffix of ['.lock', '.pending']) controlledPath(privateRoot, registry + suffix, {missing:true})
  }
  if (operation === 'backup') assert.ok(!existsSync(manifest), 'Backup destination already exists')
  await start()
  if (operation === 'restore') {
    const before = targetGuard.expected
    assert.ok(await pick('preview_restore',{},'选择知卷备份',resolve(manifest)))
    const candidate = targetGuard.restoreCandidate('verified')
    await guard('verified')
    await rawCall('confirm_restore')
    assert.equal(targetGuard.restoreCandidate('pending'), candidate)
    targetGuard.expected = candidate
    await close()
    await start(true)
    assert.equal(targetGuard.library((await guard()).previous),before)
    console.log(JSON.stringify({stage:'restore_restarted',papers:(await call('list_paper_records')).length}))
  } else if (operation === 'export-fixtures') {
    assert.equal(targetGuard.identifier, 'org.shandong-study.content004-export-isolated')
    const { runExportFixtures } = await import('../tests/content004-export-native.mjs')
    await runExportFixtures({call, image, root:targetGuard.expected, workspace:privateRoot})
  } else if (operation === 'score-fixtures') {
    assert.equal(targetGuard.identifier, 'org.shandong-study.content004-score-01a-isolated')
    assert.equal(targetGuard.expected, targetGuard.library(targetGuard.profile), 'Use the blank synthetic profile before real restore')
    assert.equal((await call('list_compositions')).length, 0, 'Expected empty synthetic library')
    const { runExportFixtures } = await import('../tests/content004-export-native.mjs')
    await runExportFixtures({call, image, root:targetGuard.expected, workspace:privateRoot})
    const { runScoreFixtures } = await import('../tests/content004-score-native.mjs')
    await runScoreFixtures({call, ev, root:targetGuard.expected})
  } else if (operation === 'probe') {
    console.log(JSON.stringify({stage:'verified_identity'}))
  } else if (operation === 'backup') {
    const target = resolve(manifest)
    assert.ok(!existsSync(target), 'Backup destination already exists')
    const result = await pick('create_backup',{},'保存知卷完整备份',target)
    controlledPath(privateRoot, target)
    assert.equal(result.schema_version,9)
    console.log(JSON.stringify({stage:'backup',files:result.file_count}))
  } else if (operation === 'correct-analysis') {
    assert.ok(!existsSync(registry + '.pending') && !existsSync(registry + '.lock'), 'Finish the import first')
    const state = readJson(registry)
    await applyReviewedCorrections(readJson(manifest), state, call, () => writeJson(registry, state))
    console.log(JSON.stringify({stage:'revision_bound_corrections',count:readJson(manifest).length}))
  } else if (operation === 'annotate') {
    const state=readJson(registry)
    for (const note of readJson(manifest)) {
      const entry=state.questions[note.key]
      assert.ok(entry?.question_id.startsWith('content003-'), 'Expected a question created in this batch')
      const {revision}=await call('current_revision',{questionId:entry.question_id})
      const expected=entry.extra_revisions?.at(-1)?.revision_id ?? entry.revision_id
      const present=revision.content.answer?.content.some(block=>
        block.type==='paragraph' && block.content?.length===1 && block.content[0].text===note.text)
      if (present && revision.id===expected) continue
      assert.ok(present ? revision.base_revision_id===expected : revision.id===expected)
      const paragraph={type:'paragraph',content:[{type:'text',text:note.text}]}
      const part=revision.content.parts.find(row=>row.id===note.part_id)
      if (!present) {
        for (const content of [revision.content,part].filter(Boolean)) {
          for (const key of ['answer','analysis']) content[key]?.content.push(paragraph)
        }
      }
      const result=present ? revision : await call('save_user_revision',{questionId:entry.question_id,expectedCurrent:revision.id,
        contentJson:JSON.stringify(revision.content)})
      entry.extra_revisions=[...(entry.extra_revisions ?? []),{revision_id:result.id,
        content_check:'disputed',alternative_sources:note.alternative_sources}]
      writeJson(registry,state)
      console.log(JSON.stringify({stage:'recorded_content_conflict'}))
    }
  } else if (operation === 'verify') {
    const data = readJson(manifest)
    const samples = data.samples ?? Object.entries(data.questions).map(([subject,id]) => ({subject,id}))
    for (const {subject,id,knowledge_id,label,expected_images,analysis_text} of samples) {
      const query = {subject_id:subject,descendants:false,page:0,page_size:100}
      let result = await call('search_questions',{query})
      while (!result.hits.some(hit=>hit.id===id) && result.has_next) {
        query.page++
        result = await call('search_questions',{query})
      }
      assert.ok(result.hits.some(hit=>hit.id===id), 'Search miss: '+subject)
      if (knowledge_id) {
        const filtered = await call('search_questions',{query:{subject_id:subject,knowledge_id,descendants:false,page:0,page_size:100}})
        assert.ok(filtered.hits.some(hit=>hit.id===id), 'Knowledge filter miss: '+subject)
      }
      const locations = await call('list_pdf_locations',{questionId:id})
      assert.ok(locations.length)
      const loc=locations[0]
      assert.equal((await call('open_region_question',{fileId:loc.file_id,sourceKey:loc.source_key,ordinal:loc.ordinal})).id,id)
      console.log(JSON.stringify({stage:'search_and_location',subject,knowledge_filter:Boolean(knowledge_id)}))
      if (data.visual || label) await verifyVisual(label ?? subject,loc,expected_images ?? data.visual?.[subject] ?? 0,analysis_text)
    }
    if (data.composition) {
      const ids=[]
      for (const id of data.composition_questions ?? samples.map(sample => sample.id)) {
        const {revision}=await call('current_revision',{questionId:id})
        ids.push({revision_id:revision.id,points:{score:revision.content.score,group:'试题',
          part_scores:revision.content.parts.map(part=>part.score)}})
      }
      const header=(await call('list_compositions')).find(row=>row.title===data.composition) ??
        (await call('save_composition',{draft:{title:data.composition,
          settings:{scope:'多学科',gap_mm:4,answer_space_mm:0,groups:['试题']},items:ids}})).header
      const fixed=(await call('read_composition',{id:header.id})).items
      assert.deepEqual(fixed.map(r=>r.question.revision.id),ids.map(r=>r.revision_id))
      if (registry) {
        const state=readJson(registry)
        const snapshot={composition_id:header.id,items:fixed.map((r,i)=>({
          position:i+1,question_id:r.question.revision.question_id,revision_id:r.question.revision.id
        }))}
        state.compositions=[...(state.compositions ?? []).filter(row=>row.composition_id!==header.id),snapshot]
        writeJson(registry,state)
      }
      const preview=await call('preview_composition',{id:header.id})
      const evidence = data.composition_evidence &&
        controlledPath(privateRoot, join(privateRoot, data.composition_evidence), {type:'directory'})
      if (evidence) {
        writeFileSync(controlledPath(evidence, join(evidence, 'snapshot.json'), {missing:true}),
          JSON.stringify(preview), {flag:'wx'})
      }
      controlledPath(targetGuard.expected, join(targetGuard.expected,'pdf'), {missing:true,type:'directory'})
      const result=await call('export_composition',{id:header.id,identity:preview.identity,confirmed:true,scoring:{mode:'practice'}})
      if (evidence) {
        writeFileSync(controlledPath(evidence, join(evidence, 'returned-paths.json'), {missing:true}),
          JSON.stringify(result), {flag:'wx'})
      }
      const paper = controlledCompositionPdf(targetGuard.expected, result.paper, 'paper.pdf')
      const answers = controlledCompositionPdf(targetGuard.expected, result.answers, 'answers.pdf')
      assert.equal(dirname(paper), dirname(answers), 'Expected one published PDF pair')
      writeJson(join(evidence || privateRoot,'export-paths.json'),{...result,paper,answers})
      console.log(JSON.stringify({stage:'fixed_composition_export',items:ids.length}))
    }
  } else {
    process.exitCode = Number(Boolean(await runBatch({manifest,registry,
      native:{call,pick,image,occurrences},workspace:privateRoot,preview:operation==='preview',failAfter:Number(failAfter)})))
  }
} finally {
  await close()
}
