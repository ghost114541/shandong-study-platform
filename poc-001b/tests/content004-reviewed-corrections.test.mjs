import assert from 'node:assert/strict'
import test from 'node:test'
import { applyReviewedCorrections } from '../scripts/content004_reviewed_corrections.mjs'

function fixture() {
  const old = {id:1,question_id:'fixture',content:{parts:[],answer:'original answer'}}
  let current = old
  let saves = 0
  const state = {questions:{example:{question_id:'fixture',revision_id:1,analysis_checked:true}}}
  const notes = [{key:'example',revision_id:1,analysis:'Updated synthetic explanation',answer_checked:true}]
  async function call(command, args) {
    if (command === 'read_revision') return {revision:old}
    if (command === 'current_revision') return {revision:current}
    assert.equal(command, 'save_user_revision')
    assert.equal(args.expectedCurrent, current.id)
    saves++
    current = {id:2,question_id:'fixture',base_revision_id:current.id,content:JSON.parse(args.contentJson)}
    return current
  }
  return {state,notes,call,saves:()=>saves,current:()=>current,old}
}

test('a correction binds the new check to the exact stored child and permits replay', async () => {
  const f = fixture()
  let writes = 0
  await applyReviewedCorrections(f.notes, f.state, f.call, () => writes++)
  await applyReviewedCorrections(f.notes, f.state, f.call, () => writes++)
  assert.equal(writes, 1)
  assert.equal(f.saves(), 1)
  assert.equal(f.current().content.answer, f.old.content.answer)
  assert.equal(f.old.content.analysis, undefined)
  assert.deepEqual(f.state.questions.example.extra_revisions, [
    {revision_id:2,answer_checked:true,analysis_checked:true},
  ])
})

test('resume only recovers an exact child after the audit journal fails to persist', async () => {
  const f = fixture()
  const before = structuredClone(f.state)
  await assert.rejects(applyReviewedCorrections(f.notes, f.state, f.call, () => {
    throw Error('synthetic persistence failure')
  }), /synthetic persistence failure/)
  const conflictingNotes = [{...f.notes[0],analysis:'Conflicting replacement'}]
  await assert.rejects(applyReviewedCorrections(conflictingNotes, before, f.call, assert.fail))
  await applyReviewedCorrections(f.notes, before, f.call, () => {})
  assert.equal(f.saves(), 1)
  assert.equal(before.questions.example.extra_revisions[0].revision_id, 2)
})
