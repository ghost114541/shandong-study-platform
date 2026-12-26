import assert from 'node:assert/strict'
export async function union(search,save) {
  const cases=[]
  for(const keyword of ['每天还把长凳擦干。','渡口停用，长凳仍能帮人。','哪处写出了坚持','末句如何回应首句','等车的孩子','蓝漆','跨样式命中','中文 ABC 123','x^2','z^{314}','小问','渡口','共用词','次行','命中次行','电压 U','的','','从不存在77889','整题答案']){
    const filters=keyword==='整题答案'?{subject_id:'math'}:{}
    const pages={},sets={}
    for(const scope of ['stem','answer','analysis','all']){
      const rows=pages[scope]=[]
      for(let page=0;page<100;page++){
        const query={keyword,scope,page,page_size:2,descendants:false,...filters}
        const r=await search(query)
        rows.push({query,r})
        if(!r.has_next)break
      }
      assert.equal(rows.at(-1).r.has_next,false)
      const hits=rows.flatMap(x=>x.r.hits)
      assert.equal(new Set(hits.map(x=>x.id)).size,hits.length)
      sets[scope]=hits.map(x=>JSON.stringify([x.id,x.current_revision_id])).sort()
    }
    const expected=[...new Set([...sets.stem,...sets.answer,...sets.analysis])].sort()
    cases.push({keyword,pages,sets,expected})
    save('union',cases)
    assert.deepEqual(sets.all,expected,keyword)
  }
  console.log('C2 union',cases.length)
  return cases
}
import {createHash} from 'node:crypto'
import {readdirSync,mkdirSync,rmdirSync} from 'node:fs'
import {join} from 'node:path'
export async function conflict(dir,args,invoke){
  const before=readdirSync(dir).sort()
  let target
  const prefix='.composition-staging-'
  const timer=setInterval(()=>{
    if(target)return
    const stage=readdirSync(dir).find(x=>x.startsWith(prefix)&&!before.includes(x))
    if(stage){
      const key=createHash('sha256').update(args.id).digest('hex').slice(0,12)
      const path=join(dir,'composition-'+key+'-'+stage.slice(prefix.length))
      mkdirSync(path)
      target=path
    }
  },10)
  try{
    const result=await invoke('export_composition',args)
    assert.ok(target)
    assert.match(JSON.stringify(result.error),/批次目录已存在/)
    assert.deepEqual(readdirSync(target),[])
    console.log('C2 destination collision refused, empty target preserved')
  }finally{
    clearInterval(timer)
    if(target)rmdirSync(target)
  }
  assert.deepEqual(readdirSync(dir).sort(),before)
}
