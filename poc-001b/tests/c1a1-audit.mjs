import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const read = name => JSON.parse(readFileSync(join(process.argv[2],name+'.json'),'utf8'))
const tables = x => Object.keys(x).filter(k=>!k.includes('/')).sort()
const files = x => Object.keys(x).filter(k=>k.includes('/'))
const seed = read('seed'), before = read('before'), after = read('after')
for (const [phase,a,b] of [['prepare',seed,before],['business',before,after],['total',seed,after]]) {
  assert.deepEqual(tables(a),tables(b))
  assert.equal(tables(a).length,57)
  let checked=0
  const delta={}
  for(const name of tables(a)){
    const x=a[name],y=b[name]
    for(const entry of [x,y]) assert.equal(entry.count,entry.rows.length)
    if(JSON.stringify(x)!==JSON.stringify(y)) delta[name]=y.count-x.count
    if(name==='sqlite_sequence') continue
    const remaining=new Set(y.rows.map(JSON.stringify))
    for(const row of x.rows){
      assert.ok(remaining.delete(JSON.stringify(row)),name)
      checked++
    }
  }
  for(const k of files(a)) assert.deepEqual(a[k],b[k])
  console.log(phase,JSON.stringify({checked,assets:files(a).length,finalAssets:files(b).length,changed:Object.keys(delta).length,delta}))
}
assert.equal(files(after).length,8)
