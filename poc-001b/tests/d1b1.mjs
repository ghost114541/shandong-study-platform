import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFileSync, writeFileSync, statSync, renameSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

export async function run({call, invoke, inventory, root, L, shot, screen, home, click, press, visible, check,
  chooseFile, evaluate, stop, start, profile, outputDir, pid}) {
  const phase=process.argv[8]
  if (phase==='before-building') {
    assert.equal(await call('database_status'),9)
    console.log('legacy created schema 9',pid())
    return
  }
  const record=()=>JSON.parse(readFileSync(join(profile,'data-protection','root.json'),'utf8'))
  const first=record()
  assert.equal(first.version,3)
  if(phase==='existing'){
    const reboot=async version=>{
      const old=pid()
      await stop()
      await start()
      assert.notEqual(pid(),old)
      assert.equal(await call('database_status'),version)
      const r=record()
      assert.equal(r.version,3)
      assert.equal(r.operation,first.operation)
      assert.deepEqual(r.init,first.init)
      assert.equal(r.library.phase,'complete')
      console.log('reopen',pid(),version,r.generation,r.operation)
    }
    if(process.argv[9]==='--resume9'){
      assert.equal(first.generation,19)
      assert.equal(await call('database_status'),9)
      assert.ok(first.library.previous.endsWith(profile))
      await call('rollback_library')
      await reboot(11)
    }
    const original=await root()
    for(const v of [9,10,11]){
      const file=join(outputDir,'..','rich-'+v+'.knowbackup')
      const preview=await chooseFile('preview_restore','选择知卷备份',file)
      assert.equal(preview.manifest.schema_version,v)
      await call('confirm_restore')
      await reboot(v)
      const path=await root()
      assert.notEqual(path,original)
      const before=await inventory('existing-'+v)
      assert.equal(before.schema_migration.count,v)
      assert.ok(before.question_revision.count>=2 && before.edit_draft.count && before.backup_record.count)
      assert.ok(Object.keys(before).some(k=>k.startsWith('attachments/')))
      assert.ok(Object.keys(before).some(k=>k.startsWith('paper-pdfs/')))
      await click('数据管理')
      await visible('Schema '+v)
      assert.equal(await evaluate('document.body.innerText.includes("升级资源库至 Schema 10")'),v===9)
      assert.equal(await evaluate('document.querySelector(".workspace-switch").innerText.includes("精确组卷")'),v>=10)
      if(v===10)await click('精确组卷')
      const query={subject_id:'math',page:0,page_size:10,scope:'all',keyword:'数据保护',descendants:false}
      assert.deepEqual((await call('search_questions',{query})).hits.map(x=>x.id),['rate'])
      await reboot(v)
      assert.equal(await root(),path)
      assert.deepEqual(await inventory('existing-restart-'+v),before)
      console.log('schema',v,'status, navigation, search, all rows and resources equal')
      await call('rollback_library')
      await reboot(11)
      assert.equal(await root(),original)
    }
    console.log('D1B1 EXISTING PASS')
    return
  }
  if(phase!=='client'){
    assert.equal(first.init.state.toLowerCase(),phase)
    const result=await invoke('database_status')
    console.log('rebuilt historical reader',pid(),phase,result)
    assert.match(result.error.message,/资源库切换记录/)
    assert.ok((await invoke('create_knowledge',{id:'forbidden',subjectId:'math',title:'拒绝写入',sortOrder:1})).error)
    await screen('rejected')
    return
  }
  const save=(name,value)=>writeFileSync(join(outputDir,name+'.json'),JSON.stringify(value,null,2))
  const version=async()=>{
    assert.equal(await call('database_status'),11)
    const r=record()
    assert.equal(r.version,3)
    assert.equal(r.operation,first.operation)
    assert.deepEqual(r.init,first.init)
    assert.equal(r.library.phase,'complete')
    const file=join(await root(),'study.sqlite3')
    const stat=statSync(file,{bigint:true})
    console.log('process',pid(),'schema 11',r.init.state,r.generation,r.operation,'file',String(stat.ino))
    return String(stat.ino)
  }
  const reopen=async()=>{
    const old=pid()
    await stop()
    await start()
    assert.notEqual(pid(),old)
    return version()
  }
  assert.equal(first.init.state,'Complete')
  assert.equal(first.generation,3)
  const id=await version()
  const fresh=await inventory('fresh')
  assert.equal(Object.keys(fresh).length,57)
  assert.equal(fresh.schema_migration.count,11)
  const lessons=Object.keys(fresh).filter(t=>t==='lesson'||t.startsWith('lesson_'))
  assert.equal(lessons.length,12)
  for(const t of [...lessons,'question','question_revision'])assert.equal(fresh[t].count,0)
  const sqlite=new DatabaseSync(join(profile,'study.sqlite3'),{readOnly:true})
  const history=sqlite.prepare('SELECT * FROM schema_migration ORDER BY version').all()
  assert.deepEqual(history.map(x=>x.version),Array.from({length:11},(_,i)=>i+1))
  assert.equal(sqlite.prepare('PRAGMA application_id').get().application_id,0x53484431)
  assert.deepEqual(sqlite.prepare('PRAGMA integrity_check').all().map(x=>x.integrity_check),['ok'])
  save('history',history)
  sqlite.close()
  await click('知识库')
  await press('[data-knowledge-id="dev003-demo-functions"]:enabled')
  await visible('新建讲解')
  await visible('本知识点暂无讲解')
  await shot('entry','.lessons')
  const node='linear-slope', questionId='linear-question',lesson={id:'slope-note'}
  const doc=text=>({type:'doc',content:[{type:'paragraph',content:[{type:'text',text}]}]})
  await call('create_knowledge',{id:node,subjectId:'math',title:'合成一次函数',sortOrder:1})
  const content={schema_version:1,question_type:'计算',score:1,stem:doc('直线经过点 (1, 3) 与 (3, 7)，求斜率。'),answer:doc('斜率为二。'),parts:[]}
  const pin=(await call('create_question',{questionId,subjectId:'math',contentJson:JSON.stringify(content)})).id
  await call('set_question_knowledge',{questionId,id:node,linked:true})
  const target={kind:'question',id:questionId}
  await call('change_favorites',{command:{action:'add',targets:[target],collection:'default'}})
  await call('change_favorites',{command:{action:'mark',target,important:true}})
  const proof=async action=>({nonce:(await call('context_snapshot',{ids:[pin],action})).nonce,reference:'D1B1 synthetic'})
  const token=randomUUID()
  const body={format:1,title:'斜率',images:[],blocks:[
    {kind:'rich',key:'main',doc:doc('横向增加一，纵向增加二。')},
    {kind:'example',key:'ex',question:questionId,pinned:pin}]}
  await L('start',{...lesson,node,token,scope:'user',body})
  await L('commit',{token,seq:1,confirmation:await proof('lesson/'+token+'/1')})
  const lessonRead=await L('read',lesson)
  assert.deepEqual(lessonRead.body,body)
  const settings={scope:'',duration_minutes:null,gap_mm:4,answer_space_mm:0,groups:['试题']}
  const draft={title:'斜率练习',settings,previous_id:null,mode:'practice',items:[{revision_id:pin,group:'试题',custom:null}]}
  const paper=await call('save_exact_composition',{draft,confirmation:await proof('exact')})
  const fixed=await call('preview_composition',{id:paper.header.id})
  const newer=await call('save_user_revision',{questionId,expectedCurrent:pin,contentJson:JSON.stringify({...content,answer:doc('纵坐标变化四，横坐标变化二，相除得二。')})})
  assert.notEqual(newer.id,pin)
  const verify=async name=>{
    assert.deepEqual(await L('read',lesson),lessonRead)
    assert.deepEqual(await call('preview_composition',{id:paper.header.id}),fixed)
    assert.equal((await call('favorite_status',{targets:[target]}))[0].important,true)
    const query={subject_id:'math',knowledge_id:node,descendants:false,page:0,page_size:10,scope:'all',keyword:'斜率'}
    assert.deepEqual((await call('search_questions',{query})).hits.map(x=>x.id),[questionId])
    save(name,{pin,newer:newer.id,lessonRead,fixed})
    console.log(name,'saved lesson, favorite, search, paper, fixed revision',pin,'newer',newer.id)
  }
  await verify('saved')
  const before=await inventory('before')
  assert.equal(await reopen(),id)
  assert.deepEqual(await inventory('restart'),before)
  await verify('readback')
  await click('知识库')
  await press('[data-knowledge-id="linear-slope"]')
  await visible('横向增加一，纵向增加二。')
  await shot('lesson','.lessons article')
  const file=join(outputDir,'synthetic.knowbackup')
  assert.equal((await chooseFile('create_backup','保存知卷完整备份',file)).schema_version,11)
  const records=async()=>{
    const db=new DatabaseSync(join(await root(),'study.sqlite3'),{readOnly:true})
    try{return db.prepare('select * from backup_record order by id').all()}finally{db.close()}
  }
  const backed=await inventory('backed')
  const baseline=await records()
  assert.equal(baseline.length,1)
  assert.equal(baseline[0].verified,1)
  assert.equal((await chooseFile('preview_restore','选择知卷备份',file)).manifest.schema_version,11)
  await call('confirm_restore')
  assert.notEqual(await reopen(),id)
  await verify('restored')
  const restored=await inventory('restored-inventory')
  const receipt=await records()
  assert.deepEqual(receipt,[{...baseline[0],verified:0,file_count:0,archive_sha256:null,error:'备份中断，未完成验证。'}].map(r=>Object.assign(Object.create(null),r)))
  assert.deepEqual(restored,{...backed,backup_record:restored.backup_record})
  assert.equal(restored.backup_record.count,1)
  save('registration',{baseline,receipt})
  await call('rollback_library')
  assert.equal(await reopen(),id)
  assert.deepEqual(await inventory('rollback'),backed)
  await verify('rollback-read')
  assert.deepEqual(await records(),baseline)
  const current=record()
  save('binding',{version:current.version,operation:current.operation,generation:current.generation,
    snapshot:current.init.snapshot,active:current.active.database,previous:current.previous.database})
  await stop()
  const fileAt=join(profile,'data-protection','root.json')
  const held=fileAt+'.held'
  assert.equal(existsSync(held),false)
  const dbPath=join(profile,'study.sqlite3')
  const dbBefore=readFileSync(dbPath)
  const rootBefore=readFileSync(fileAt)
  renameSync(fileAt,held)
  try {
    await start()
    const blocked=await invoke('database_status')
    assert.ok(blocked.error)
    assert.ok((await invoke('create_knowledge',{id:'forbidden',subjectId:'math',title:'拒绝写入',sortOrder:1})).error)
    await visible('资源库未能安全打开')
    await screen('missing-root')
    console.log('missing root refused',pid(),blocked.error.message)
    await stop()
    assert.equal(existsSync(fileAt),false)
    assert.ok(dbBefore.equals(readFileSync(dbPath)))
    assert.ok(rootBefore.equals(readFileSync(held)))
  } finally {
    if(!existsSync(fileAt)&&rootBefore.equals(readFileSync(held)))renameSync(held,fileAt)
  }
  console.log('D1B1 CLIENT PASS')
}
