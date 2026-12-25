import assert from 'node:assert/strict'
import {readFileSync, writeFileSync, readdirSync, existsSync, renameSync, copyFileSync} from 'node:fs'
import {join,dirname} from 'node:path'

export async function run({call, proof, deny, click, press, check, visible, shot, inventory, root, restart, sha256,
 records, zeroId, good, settings, pins, outputDir, registered, path, save, doc}) {
 const dir=join(await root(),'pdf')
 const files=()=>existsSync(dir)?readdirSync(dir).sort():[]
 const old=files()
 await click('预览答案卷')
 await visible('材料分三节')
 await shot('preview','.composition-paper')
 await click('导出精确双 PDF')
 await visible('无可靠依据或取消')
 await press('.context-dialog button[type=button]')
 await check('!document.querySelector(".context-dialog")')
 assert.deepEqual(files(),old)
 console.log('T21 UI cancel OK')
 await click('试题检索')
 const make=async(title,ids,mode='practice')=>{
   const items=ids.map(revision_id=>({revision_id,group:'试题',custom:mode==='custom'?{score_units:455,part_scores:revision_id===records.C04.id?[201,254]:[]}:null}))
   const x=await call('save_exact_composition',{draft:{title,settings,previous_id:null,mode,items},confirmation:await proof(ids,'exact')})
   return x.header.id
 }
 const extra=async(questionId,content)=>(await call('save_exact_question',{questionId,newSubject:'math',expectedCurrent:null,contentJson:JSON.stringify(content)})).id
 const long=structuredClone(records.C06.content)
 long.stem.content.splice(1,0,...Array.from({length:42},(_,i)=>doc('观察记录第'+(i+1)+'天。清晨，孩子们在旧渡口等车。爷爷带来一条干毛巾，把长凳上的露水擦去。').content[0]))
 long.stem.content.push(doc('记录结束，请结合开头的渡口和末日的长凳作答。').content[0])
 const wide={...records.C01.content,answer:{type:'doc',content:[{type:'blockMath',attrs:{latex:'1234567890'.repeat(60)}}]}}
 const tank=structuredClone(records.C16.content)
 tank.stem.content.splice(1,0,...Array.from({length:38},(_,i)=>doc('第'+(i+1)+'项记录。检查期间出水阀关闭，水量未变。请在答案中保留单位。').content[0]))
 const ids=Object.values(records).map(r=>r.id)
 const first=pins.slice(0,2).map(x=>x.pinned)
 const legacy=(await call('save_composition',{draft:{title:'旧版固定计分',settings,previous_id:null,items:first.map(revision_id=>({revision_id,points:{group:'试题',score:7,part_scores:[]}}))},confirmation:await proof(first,'legacy')})).header.id
 const jobs={
   full:await make('综合练习',ids),
   legal:await make('材料和选项',good),
   long:await make('跨页阅读',[await extra('long-reading',long),await extra('long-tank',tank)]),
   original:await make('原卷计分示例',[records.C04.id,zeroId],'original'),
   mixed:await make('混合修订',[...first,records.C04.id,records.C05.id],'custom'),
   legacy, public:'before-update',
   unknown:await make('原卷未知',[records.C05.id],'original'),
   wide:await make('过宽公式',[await extra('wide-answer',wide)])
 }
 console.log('prepared',Object.keys(jobs))
 const preview=id=>call('preview_composition',{id})
 const book={}
 for(const [name,id] of Object.entries(jobs)){
   const pair=await preview(id)
   const {paper,answers}=pair
   for(const [i,e] of paper.entries.entries()){
     const a=answers.entries[i]
     assert.deepEqual([e.revision_id,e.group,e.score,e.main,e.analysis],[a.revision_id,a.group,a.score,a.context,null])
     assert.deepEqual(e.parts.map(p=>[p.id,p.score,p.main,p.analysis]),a.parts.map(p=>[p.id,p.score,p.context,null]))
   }
   book[name]=pair
 }
 for(const [i,r] of Object.values(records).entries()){
   const e=book.full.answers.entries[i]
   assert.equal(e.revision_id,r.id)
   for(const [j,x] of [r.content,...r.content.parts].entries()){
     const y=j?e.parts[j-1]:e
     assert.deepEqual(y.context,j?x.prompt:x.stem)
     assert.deepEqual(y.main,x.answer??null)
     assert.deepEqual(y.analysis,x.analysis??null)
   }
 }
 assert.equal(book.unknown.paper.entries[0].score,null)
 assert.deepEqual(book.unknown.paper.entries[0].parts.map(p=>p.score),[25,null])
 assert.equal(book.original.paper.entries[1].score,0)
 assert.match(JSON.stringify(await call('current_revision',{questionId:'public-change'})),/公共更新后求面积/)
 const action=p=>'pair/'+p.paper.id+'/'+p.identity
 const ticket=p=>proof(p.paper.entries.map(e=>e.revision_id),action(p))
 const stale=await ticket(book.full)
 const changed=await save(records.C01,{...records.C01.content,stem:doc('个人更新后求立方')})
 assert.notEqual(changed.id,records.C01.id)
 assert.deepEqual(await preview(jobs.full),book.full)
 writeFileSync(join(outputDir,'book.json'),JSON.stringify(book))
 const before=await inventory('print-before')
 const args=(p,confirmation)=>{
   const {paper:{id,exact_mode:mode,total_units,entries},identity}=p
   const scoring=id===legacy?{mode:'custom_pair',confirmation:{paper_id:id,identity,total:14,entries:entries.map(e=>({revision_id:e.revision_id,score:7,part_scores:[]}))}}:
     !mode||mode==='practice'?{mode:'practice'}:{mode:'exact_pair',confirmation:{mode,paper_id:id,identity,total_units:total_units??0}}
   return {id,identity,scoring,confirmed:true,confirmation}
 }
 const cmd='export_composition'
 const reject=async(a,re)=>{const prev=files();await deny(cmd,a,re);assert.deepEqual(files(),prev)}
 await reject(args(book.full,stale),/版本变化/)
 await reject(args(book.unknown,await ticket(book.unknown)),/未知/)
 await reject(args(book.full),/未核实/)
 await reject(args(book.full,await proof(ids,'exact')),/未核实/)
 await reject({...args(book.full,await ticket(book.full)),identity:'stale'},/过期/)
 await reject(args(book.wide,await ticket(book.wide)),/公式过宽/)
 console.log('T20 T21 T22 stale, wrong, absent, invalid preview, answer render failure with no batch OK')
 for(const [file,kind] of [[path,'damage'],[path,'missing'],[registered,'source']]){
   const a=args(book.full,await ticket(book.full))
   const bytes=readFileSync(file), hash=sha256(file)
   assert.ok(file.endsWith(hash))
   const moved=file+'.c1b'
   assert.ok(!existsSync(moved))
   try{
     if(kind==='missing')renameSync(file,moved)
     else writeFileSync(file,kind==='damage'?Buffer.alloc(bytes.length):readFileSync('tests/C05.pdf'))
     await reject(a,/文件|附件|图片|原卷|来源|资源|摘要|损坏|不一致|试卷/)
   }finally{
     if(kind==='missing')renameSync(moved,file)
     else writeFileSync(file,bytes)
   }
   assert.equal(sha256(file),hash)
   console.log('T19 denied',kind)
 }
 const preserve=(src,name)=>{
   assert.equal(readFileSync(src).subarray(0,5).toString(),'%PDF-')
   copyFileSync(src,join(outputDir,name+'.pdf'))
   console.log(name,sha256(src))
 }
 async function publish(key,label=key){
   const p=book[key]
   assert.deepEqual(await preview(jobs[key]),p)
   const a=args(p,await ticket(p))
   const result=await call(cmd,a)
   assert.equal(dirname(result.paper),dirname(result.answers))
   for(const mode of ['paper','answers'])preserve(result[mode],label+'-'+mode)
   if(key==='full')await reject(a,/未核实/)
 }
 for(const k of ['full','legal','long','original','mixed','legacy','public'])await publish(k)
 const revisionId=records.C05.id
 for(const kind of ['paper','answers']){
   const {identity}=await call('preview_single_question',{revisionId,kind})
   preserve(await call('export_pdf',{revisionId,kind,identity,longSample:false,confirmation:await proof([revisionId],'single/'+identity)}),'single-'+kind)
 }
 assert.deepEqual(await inventory('print-after'),before)
 await restart()
 await publish('full','restart')
 assert.deepEqual(await inventory('restart-after'),before)
 console.log('T23 T24 T25 both clients paths, restart, exact DB equality',Object.keys(before).length)
}
