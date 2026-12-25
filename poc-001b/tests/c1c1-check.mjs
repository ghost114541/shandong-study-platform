import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const load = name => JSON.parse(readFileSync(new URL('../../final002c1c1-evidence/' + name + '.json', import.meta.url)))
for (const [left, right] of [
  ['initial','initial-end'], ['upgrade','upgrade-end'], ['before','after'],
  ['restored','restored-end'], ['start2000','end2000'], ['start10000','end10000']
]) {
  const snapshot = load(left)
  assert.equal(Object.keys(snapshot).filter(k => !k.includes('/')).length, 57)
  assert.deepEqual(snapshot, load(right))
  for (const [name, entry] of Object.entries(snapshot)) {
    assert.match(entry.sha256, /^[a-f0-9]{64}$/)
    if (name.includes('/')) assert.ok(name.endsWith(entry.sha256) && entry.bytes > 0)
  }
  console.log(left, '57 equal tables, equal files', Object.keys(snapshot).length - 57)
}
const before = load('before'), restored = load('restored')
assert.equal(Object.keys(before).length, 63)
assert.deepEqual(Object.keys(before).filter(k => before[k].sha256 !== restored[k].sha256), ['backup_record'])
const queries = load('queries'), extra = load('extra')
assert.equal(queries.length,74)
assert.equal(extra.length,13)
assert.deepEqual([...queries.slice(9), ...extra], load('replay'))
for (const {query,r} of queries) {
  assert.equal(new Set(r.hits.map(h => h.id)).size, r.hits.length)
  assert.equal(r.has_next,false)
  for (const hit of r.hits) {
    assert.ok(hit.snippet.toLowerCase().includes(query.keyword.toLowerCase()))
    if (query.scope === 'stem') assert.doesNotMatch(hit.snippet,/【答案】|【解析】|整题答案|整题解析/)
  }
}
for (const i of [36,39]) {
  for (const x of queries.slice(i,i+2)) assert.deepEqual(x.r.hits.map(h => h.id),['C06','long'])
  assert.deepEqual(queries[i+2].r.hits,[])
}
for (const {sort,ids} of load('pages')) {
  const pages = extra.filter(x => x.query.sort === sort)
  assert.deepEqual(pages.flatMap(x => x.r.hits.map(h => h.id)),ids)
  assert.deepEqual(pages.map(x => x.r.has_next),[true,true,true,false])
}
const race = load('race')
assert.equal(race.current,race.after)
assert.match(race.after,/【解析】/)
assert.doesNotMatch(race.after,/【答案】/)
assert.match(race.delayed.hits[0].snippet,/【答案】/)
const rows = load('times')
assert.equal(new Set(rows.map(r => [r.stats.n,r.scope,r.scenario].join('/'))).size,50)
for (const r of rows) {
  assert.equal(r.ms.length,21)
  const v = r.ms.slice(1).sort((a,b) => a-b)
  assert.deepEqual([r.first,r.median,r.p95,r.max],[r.ms[0],+((v[9]+v[10])/2).toFixed(2),v[18],v[19]])
}
console.log('74 queries, 78 restored comparisons, 3 sorts, late response and 50 timing groups OK')
