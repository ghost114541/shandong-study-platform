import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { controlledCompositionPdf, controlledSinglePdf } from '../scripts/content003_paths.mjs'
import { pairRequest } from './content004-export-native.mjs'

const text = (file) => execFileSync('pdftotext', ['-enc', 'UTF-8', file, '-'], { encoding:'utf8' })
  .normalize('NFKC').replace(/\s+/g, ' ')
const doc = (value) => ({type:'doc', content:[{type:'paragraph', content:[{type:'text', text:value}]}]})
const fixture = (name, score) => ({
  schema_version:1, question_type:'原创题', score, stem:doc('STEM'+name),
  answer:doc('ANSWER'+name), analysis:doc('ANALYSIS'+name), parts:[],
})

export async function runScoreFixtures({call, ev, root}) {
  const pdfRoot = join(root, 'pdf')
  const contents = [fixture('ZERO', 0), fixture('CUSTOM', 3)]
  const revisions = []
  for (const [index, content] of contents.entries()) {
    revisions.push(await call('create_question', {questionId:'score-a-'+index, subjectId:'math',contentJson:JSON.stringify(content)}))
  }
  const [zero, custom] = revisions
  const points = (row, score) => ({revision_id:row.id, points:{group:'试题', score, part_scores:[]}})
  const draft = {
    title:'SCORE-01A synthetic',
    settings:{scope:'', duration_minutes:null, gap_mm:4, answer_space_mm:0, groups:['试题']},
    items:[points(zero,0), points(custom,8)],
  }
  const {header} = await call('save_composition', {draft})
  const {id} = header
  const preview = await call('preview_composition', {id})
  const request = pairRequest(preview)
  const tree = () => readdirSync(pdfRoot).sort()
  const before = tree()
  await assert.rejects(call('export_composition', {id, identity:preview.identity, confirmed:true}), /逐题确认/)
  await assert.rejects(call('export_composition', {...request, scoring:{mode:'custom_pair'}}), /confirmation/)
  for (const edit of [
    value => { value.paper_id = 'wrong' },
    value => { value.entries[0].revision_id = custom.id },
    value => { value.entries[1].score = 7 },
    value => { value.entries[0].part_scores = [0] },
    value => { value.entries.reverse() },
    value => { value.entries.pop() },
    value => { value.entries.push(value.entries[0]) },
    value => { value.total = 9 },
    value => { value.entries[0].score = 7.5 },
    value => { value.entries[0].score = 4294967296 },
  ]) {
    const next = structuredClone(request)
    edit(next.scoring.confirmation)
    await assert.rejects(call('export_composition', next))
  }
  assert.deepEqual(tree(), before)

  const unchanged = await call('read_composition', {id})
  for (const score of [7.5, 12.5, 2.5, 0.5, -1, 4294967296]) {
    const bad = structuredClone(draft)
    bad.previous_id = id
    bad.items[0].points.score = score
    await assert.rejects(call('save_composition',{draft:bad}))
    await assert.rejects(call('create_question',{questionId:'invalid-score',subjectId:'math',
      contentJson:JSON.stringify(fixture('INVALID',score))}))
  }
  assert.deepEqual(await call('read_composition',{id}), unchanged)
  const {header: version} = await call('save_composition', {draft:{...draft, previous_id:id, items:[points(custom,6), points(zero,0)]}})
  const newer = await call('preview_composition', {id:version.id})
  await assert.rejects(call('export_composition', {...request, id:version.id, identity:newer.identity}), /与当前固定组卷不一致/)
  assert.deepEqual(tree(), before)

  const practice = await call('export_composition', {...request, scoring:{mode:'practice'}})
  const official = await call('export_composition', request)
  for (const [kind, marker] of [['paper','STEM'],['answers','ANSWER']]) {
    const practiceText = text(controlledCompositionPdf(root, practice[kind], kind+'.pdf'))
    const officialText = text(controlledCompositionPdf(root, official[kind], kind+'.pdf'))
    for (const value of [practiceText, officialText]) {
      assert.match(value, new RegExp(marker+'ZERO'))
      assert.match(value, new RegExp(marker+'CUSTOM'))
    }
    assert.match(practiceText, /无\s*计\s*分\s*练\s*习/)
    assert.doesNotMatch(practiceText, /总\s*分|[08]\s*分/)
    assert.match(officialText, /总\s*分\s*8\s*分/)
    assert.match(officialText, /\(\s*0\s*分\s*\)/)
  }

  const single = {kind:'paper', longSample:false, revisionId:zero.id}
  await assert.rejects(call('export_pdf', single), /重新打开/)
  await assert.rejects(call('show_source_print_dialog', {}), /原卷/)
  const singlePreview = await call('preview_single_question', single)
  const verifiedSingle = {...single, identity:singlePreview.identity}
  await assert.rejects(call('export_pdf', {...verifiedSingle, kind:'answers'}), /快照已变化/)
  const singleText = text(controlledSinglePdf(root, await call('export_pdf', verifiedSingle), 'revision-'+zero.id+'-paper.pdf'))
  assert.match(singleText, /STEMZERO/)
  assert.doesNotMatch(singleText, /总\s*分|0\s*分/)

  const wait = async (condition) => {
    for (let i=0; i<75; i++) {
      if (await ev(condition)) return
      await delay(100)
    }
    throw new Error('React test condition timed out: '+condition)
  }
  const click = async (label) => {
    const button = "[...document.querySelectorAll('button:enabled')].find(b=>b.textContent.trim()==="+JSON.stringify(label)+")"
    await wait('!!('+button+')')
    await ev('('+button+').click()')
  }
  await click('自定义组卷')
  const saved = 'document.querySelector('+JSON.stringify('[data-composition-id="'+id+'"]')+')'
  await wait(saved+"?.matches(':enabled')")
  await ev(saved+'.click()')
  await click('编辑为新版本')
  const input = "document.querySelector('.composition-items input[aria-label=整题分值]')"
  await wait('!!'+input)
  for (const invalid of ['7.5','12.5','2.5','0.5','','abc','-1','4294967296']) {
    await ev(`(() => {
      const node = ${input};
      node.focus();
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(node, ${JSON.stringify(invalid)});
      node.dispatchEvent(new Event('input', {bubbles:true}));
      node.blur();
    })()`)
    await wait(input+".getAttribute('aria-invalid')==='true'")
    const count = (await call('list_compositions')).length
    await click('保存为新版本')
    assert.equal((await call('list_compositions')).length, count)
  }
  await ev(`(() => {
    const node = ${input};
    node.focus();
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(node, '0');
    node.dispatchEvent(new Event('input', {bubbles:true}));
    node.blur();
  })()`)
  await wait(input+".getAttribute('aria-invalid')==='false'")
  await click('保存为新版本')
  await wait("document.querySelector('.composition-status')?.textContent.includes('组卷已保存')")
  assert.deepEqual(await call('read_composition',{id}), unchanged)
  console.log(JSON.stringify({
    stage:'score_fixtures', rejectedMissingConfirmation:true, confirmationMismatchCases:10,
    invalidSaveCases:6, reactInvalidInputs:8, explicitZero:true, customTotal:8,
    practicePair:true, customPair:true, singleFixedPractice:true, sourcePrintWithoutOriginalRejected:true,
  }))
}
