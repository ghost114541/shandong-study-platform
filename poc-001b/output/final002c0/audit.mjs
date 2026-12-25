import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { cases, regions } from './samples.mjs'
import { parseExactRevisionContent as parse, parseRevisionContent, effectiveOriginalTotal as total,
  projectPaper, revisionToPaper } from '../../src/model.ts'
import { knownUnits } from '../../src/score-units.ts'

const file = path => readFileSync(new URL(path,import.meta.url))
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const paths = ['samples.mjs','audit.mjs','C10.png','C11.png','C14.png','C16.pdf','../../src/model.ts',
  '../../src/score-units.ts','../../src-tauri/migrations/0002_knowledge.sql']
for (const path of paths) console.log(path,sha(path.match(/(ts|mjs|sql)$/) ?
  file(path).toString().replaceAll('\r\n','\n') : file(path)))
const db = new DatabaseSync(':memory:')
const sql = file(paths.at(-1)).toString()
const fragment = sql.slice(sql.indexOf('CREATE VIEW revision_search_source'))
assert.match(fragment,/CREATE TRIGGER question_revision_search_insert/)
db.exec(`CREATE TABLE question(id TEXT PRIMARY KEY);
  CREATE TABLE question_revision(id INTEGER PRIMARY KEY,question_id TEXT,scope TEXT,content_json TEXT);
  CREATE VIEW current_question_revision AS SELECT * FROM question_revision;` + fragment)
const insert = db.prepare('INSERT INTO question_revision(question_id,scope,content_json) VALUES(?,?,?)')
const idx = db.prepare('SELECT text FROM revision_search_text WHERE revision_id=?')
const get = id=>structuredClone(cases.find(c=>c.id===id).content)
assert.equal(new Set(cases.map(c=>c.subject)).size,9)
assert.equal(new Set(cases.map(c=>c.id)).size,17)
assert.equal(new Set(cases.map(c=>c.id.slice(0,3))).size,16)
assert.deepEqual(regions.map(r=>r.page_index),[0,1])
const pins = new Map()
for(const {id,content} of cases) {
  const validated=parse(JSON.parse(JSON.stringify(content)))
  assert.deepEqual(validated,content)
  for(const a of content.attachments) assert.equal(a.sha256,sha(file(id+'.png')))
  db.prepare('INSERT INTO question VALUES(?)').run(id)
  const pin=insert.run(id,'public',JSON.stringify(content)).lastInsertRowid
  pins.set(id,pin)
  const text=idx.get(pin).text
  for(const doc of [content.stem,...content.parts.map(p=>p.prompt)])
    for(const block of doc.content.filter(b=>b.type==='paragraph'))
      assert.ok(text.includes(block.content[0].text))
  console.log(id,'v3+paragraphs OK','parts',content.parts.length,'units',total(content)?.score_units??'unknown')
}
assert.equal(total(get('C04')).score_units,300)
assert.equal(total(get('C05')),null)
assert.equal(knownUnits(get('C05').parts[0].original_score),25)
assert.equal(knownUnits(get('C05').parts[1].original_score),undefined)
const zero=get('C05')
zero.parts[1].original_score={state:'known_zero',evidence:zero.parts[0].original_score.evidence}
assert.equal(total(zero).score_units,25)
const low=get('C04')
low.original_score=low.parts[0].original_score
assert.throws(()=>parse(low))
const duplicate=get('C04')
duplicate.parts[1].id='a'
assert.throws(()=>parse(duplicate))
assert.throws(()=>parse({...get('C10'),attachments:[]}))
assert.throws(()=>parse({...get('C01'),options:[]}))
console.log('score, known zero, duplicate part, undeclared image, extra field guards OK')
for(const [id,v] of [['C01',1],['C14',2]]) {
  const {question_type,stem,attachments,answer,analysis,parts}=get(id)
  const old=parseRevisionContent({schema_version:v,question_type,stem,attachments,answer,analysis,
    score:2,parts:parts.map(({id,prompt,answer,analysis})=>({id,prompt,answer,analysis,score:1}))})
  const data=revisionToPaper(old,'synthetic')
  assert.deepEqual(projectPaper(data,false)[0].stem,stem)
  assert.deepEqual(projectPaper(data,true)[0].stem,answer)
  assert.ok(!JSON.stringify(projectPaper(data,true)).includes(stem.content[0].content[0].text))
  console.log(id,'v'+v,'projectPaper answer excludes stem')
}
const search=id=>idx.get(pins.get(id)).text
assert.doesNotMatch(search('C01'),/五乘五/)
assert.doesNotMatch(search('C02'),/A、C/)
assert.doesNotMatch(search('C04'),/2x\+3/)
assert.doesNotMatch(search('C10'),/电流\/A/)
assert.match(search('C08'),/delay/)
console.log('base SQL only: no answer, analysis, math or table. Rust table append not executed')
const moved=get('C01')
moved.stem.content.push(moved.stem.content.splice(2,1)[0])
const preserved=parse(moved)
assert.equal(preserved.stem.content.at(-1).content[0].text,'B. 25')
assert.deepEqual(preserved.answer,get('C01').answer)
console.log('label travels with option: B. 25 unchanged after line move')
for(const [id,edit] of [
  ['C01',c=>c.stem.content.splice(1,2,{...c.stem.content[1],content:[{type:'text',text:'A. 25'}]},
    {...c.stem.content[2],content:[{type:'text',text:'B. 10'}]})],
  ['C02',c=>c.stem.content.pop()],
  ['C03',c=>c.stem.content[0].content[0].text='把 17 除以 5，商为①___。'],
  ['C07b',c=>c.stem.content.shift()],
  ['C08',c=>c.parts[1].prompt.content[0].content[0].text='(2) A. help  A. delay'],
  ['C09',c=>c.stem.content.splice(6,1)],
  ['C10',c=>{c.stem.content.splice(1,1);c.attachments=[]}],
  ['C13',c=>c.stem.content.splice(1,1)],
  ['C16',c=>c.stem.content.shift()]
]) {
  const c=get(id)
  edit(c)
  const result=parse(c)
  for(const [i,x] of [result,...result.parts].entries()) {
    const original=get(id)
    assert.deepEqual(x.answer,[original,...original.parts][i].answer)
  }
  console.log('GAP accepted with unchanged answers:',id)
}
const original=get('C07a')
const revised=get('C07a')
revised.stem.content[0].content[0].text+=' The pots were blue.'
const personal=insert.run('C07a','user',JSON.stringify(revised)).lastInsertRowid
const update=get('C07a')
update.stem.content[0].content[0].text+=' The garden gate stayed shut.'
const newer=insert.run('C07a','public',JSON.stringify(update)).lastInsertRowid
assert.notEqual(newer,pins.get('C07a'))
assert.notDeepEqual(update,revised)
assert.equal(db.prepare("SELECT id FROM current_question_revision WHERE question_id='C07a'").get().id,personal)
const read=db.prepare('SELECT content_json FROM question_revision WHERE id=?')
assert.deepEqual(JSON.parse(read.get(pins.get('C07a')).content_json),original)
assert.equal(read.get(-1),undefined)
console.log('current view prefers user. Old row unchanged. Absent SQL row undefined.')

// Design probe only. Explicit fixture expectations, no application writes or answer inference.
const expectedPassage=get('C07a').stem.content[0]
function pairedContext(order) {
  return order.map(([id,pin])=>{
    const row=db.prepare('SELECT content_json FROM question_revision WHERE question_id=? AND id=?').get(id,pin)
    if (!row) throw Error('missing pin')
    const {stem,parts,answer,analysis}=parse(JSON.parse(row.content_json))
    if (id.startsWith('C07')) assert.deepEqual(stem.content[0],expectedPassage,'missing or changed passage')
    const context=[stem,...parts.map(p=>p.prompt)]
    return {id,paper:context,solution:[...context,answer,analysis,...parts.flatMap(p=>[p.answer,p.analysis])]}
  })
}
const order=['C07b','C05','C07a']
const pair=pairedContext(order.map(id=>[id,pins.get(id)]))
assert.deepEqual(pair.map(e=>e.id),order)
for(const key of ['paper','solution']) {
  assert.deepEqual(pair[0][key][0].content[0],expectedPassage)
  assert.deepEqual(pair[2][key][0].content[0],expectedPassage)
}
assert.throws(()=>pairedContext([['C07a',-1]]),/missing pin/)
assert.throws(()=>pairedContext([['C07a',pins.get('C07b')]]),/missing pin/)
assert.throws(()=>pairedContext([['C07a',personal]]),/missing or changed/)
const fragmentOnly=get('C07b')
fragmentOnly.stem.content.shift()
const broken=insert.run('C07b','user',JSON.stringify(fragmentOnly)).lastInsertRowid
assert.throws(()=>pairedContext([['C07b',broken]]),/missing or changed/)
console.log('DESIGN ONLY explicit passage oracle: B/05/A repeated twice per mode, missing/wrong pin, changed/missing passage rejected')
db.close()
