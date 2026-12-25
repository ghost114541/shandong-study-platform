import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { join } from 'node:path'
import { writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'

export function summary(data) {
  assert.equal(Object.keys(data).filter(k=>!k.includes('/')).length,57)
  return Object.fromEntries(Object.entries(data).map(([k,v])=>[k,v.rows ? {
    count:v.count,sha256:createHash('sha256').update(JSON.stringify(v.rows)).digest('hex')
  }:v]))
}
const doc=text=>({type:'doc',content:[{type:'paragraph',content:[{type:'text',text}]}]})
export async function run({call,root,inventory,restore,seed,outputDir,click,input,check,screen}) {
  const save=(n,x)=>writeFileSync(join(outputDir,n+'.json'),JSON.stringify(x,null,2))
  const times=[]
  await restore(seed)
  for(const size of [2000,10000]){
    const db=new DatabaseSync(join(await root(),'study.sqlite3'))
    assert.equal(db.prepare('select count(*) n from question').get().n,size===2000?0:2000)
    db.exec('pragma foreign_keys=on; begin immediate')
    const question=db.prepare('insert into question(id,subject_id) values (?,?)')
    const revision=db.prepare("insert into question_revision(question_id,scope,content_version,content_json) values (?,'user',1,?)")
    for(let i=size===2000?1:2001;i<=size;i++){
      const id='perf'+String(i).padStart(5,'0')
      question.run(id,i%2?'physics':'math')
      const body=label=>doc(label+'多命中'+id+'合成样本文字用于检验检索。'.repeat(4))
      revision.run(id,JSON.stringify({schema_version:1,question_type:'解答题',score:1,stem:body('题面'),answer:body('答案'),analysis:body('解析'),parts:[]}))
    }
    db.exec('commit')
    const stats=db.prepare('select count(*) n,min(length(content_json)) shortest,max(length(content_json)) longest,avg(length(cast(content_json as blob))) bytes from current_question_revision').get()
    assert.equal(stats.n,size)
    db.close()
    const before=summary(await inventory('before'+size))
    save('start'+size,before)
    for(const scope of [undefined,'stem','answer','analysis','all']){
      for(const scenario of ['single','miss','many','combined','deep']){
        const keyword=scenario==='single'?'perf'+String(size).padStart(5,'0'):scenario==='miss'?'不存在的词':'多命中'
        const query={scope,keyword,page:scenario==='deep'?size/25-1:0,page_size:25,descendants:false}
        if(scenario==='combined') Object.assign(query,{subject_id:'math',question_type:{mode:'exact',value:'解答题'}})
        const ms=[]
        for(let i=0;i<21;i++){
          const start=performance.now()
          const {hits,has_next}=await call('search_questions',{query})
          ms.push(+(performance.now()-start).toFixed(2))
          assert.equal(hits.length,scenario==='single'?1:scenario==='miss'?0:25)
          assert.equal(has_next,['many','combined'].includes(scenario))
          if(['deep','single'].includes(scenario))assert.equal(hits.at(-1).id,'perf'+String(size).padStart(5,'0'))
          if(scenario==='combined')assert.ok(hits.every(x=>x.subject_id==='math'))
        }
        const ordered=ms.slice(1).sort((a,b)=>a-b)
        const row={stats,scope:scope??'legacy',scenario,first:ms[0],median:+((ordered[9]+ordered[10])/2).toFixed(2),p95:ordered[18],max:ordered[19],ms}
        console.log(size,row.scope,scenario,row.first,row.median,row.p95,row.max)
        times.push(row);save('times',times)
      }
    }
    await click('试题检索')
    await check('!!document.querySelector(".search-filters input[maxlength]:enabled")')
    await input('.search-filters input[maxlength]','perf'+String(size).padStart(5,'0'))
    await input('[aria-label=搜索范围]','answer')
    await check('document.querySelector(".search-results")?.innerText.includes("【答案】答案多命中perf'+String(size).padStart(5,'0')+'")')
    await screen('client'+size)
    const after=summary(await inventory('after'+size))
    save('end'+size,after);assert.deepEqual(before,after)
    console.log(size,'57 tables OK')
  }
}
