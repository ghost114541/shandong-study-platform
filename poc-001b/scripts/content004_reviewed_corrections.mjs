import assert from 'node:assert/strict'

export async function applyReviewedCorrections(notes, state, call, persist) {
  assert.equal(new Set(notes.map(note => note.key)).size, notes.length)
  const planned = []
  for (const note of notes) {
    const entry = state.questions[note.key]
    assert.ok(entry && !entry.occurrence_only && note.analysis?.trim())
    const questionId = entry.question_id
    const history = (await call('read_revision', {revisionId:note.revision_id})).revision
    assert.equal(history.question_id, questionId)
    assert.equal(history.content.parts.length, 0, 'Structured subparts require their own correction')
    const content = {...history.content, analysis:{type:'doc', content:note.analysis.split('\n').map(text => ({
      type:'paragraph', content:text ? [{type:'text',text}] : [],
    }))}}
    const {revision:current} = await call('current_revision', {questionId})
    const latest = entry.extra_revisions?.at(-1)
    if (current.id !== note.revision_id) {
      assert.equal(current.base_revision_id, note.revision_id)
      assert.deepEqual(current.content, content)
      if (latest?.revision_id === current.id) {
        assert.equal(latest.analysis_checked, true)
        continue
      }
    }
    assert.equal(latest?.revision_id ?? entry.revision_id, note.revision_id)
    planned.push({entry,questionId,current,note,content})
  }
  for (const {entry,questionId,current,note,content} of planned) {
    const saved = current.id === note.revision_id
      ? await call('save_user_revision', {questionId,expectedCurrent:current.id,contentJson:JSON.stringify(content)})
      : current
    assert.equal(saved.base_revision_id, note.revision_id)
    const {revision:verified} = await call('current_revision', {questionId})
    assert.equal(verified.id, saved.id)
    assert.deepEqual(verified.content, content)
    entry.extra_revisions = [...(entry.extra_revisions ?? []), {
      revision_id:saved.id, answer_checked:note.answer_checked === true, analysis_checked:true,
    }]
    persist()
  }
}
