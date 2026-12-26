import assert from 'node:assert/strict'

// Dedicated restored synthetic copy. No changes until the UI round trip is complete.
export async function daily({call,inventory,press,shot,click,visible,check,input}) {
  const initial = await inventory('initial')
  const revisions = await call('list_revisions',{questionId:'C01'})
  const [latest,personal,first] = revisions
  assert.deepEqual(revisions.map(x=>x.scope),['public','user','public'])
  const open = async (id,revision) => {
    await click('试题检索')
    await press('[data-search-question-id='+id+']')
    await visible('修订 #'+revision)
    await click('打开完整试题')
    await visible('试题 '+id+' · 当前修订 '+revision)
  }
  const read = id => check('!!document.querySelector(\'article[aria-label="修订 '+id+'"]\')')
  await open('C01',personal.id)
  await click('阅读当前修订')
  await read(personal.id)
  await click('阅读公共原版')
  await read(first.id)
  await input('[aria-label=试题修订阅读] select', String(latest.id))
  await read(latest.id)
  await shot('versions','[aria-label=试题修订阅读]')
  console.log('D08 personal / original / history',personal.id,first.id,latest.id)
  const q = await call('current_exact_revision',{questionId:'C04'})
  await open('C04',q.id)
  await press('.paper-sources button')
  const marker = '.pdf-sheet[data-pdf-ready=true][data-pdf-page="1"] .pdf-region-marker[data-current=true]'
  await shotAfter(marker)
  async function shotAfter(selector) {
    await check('!!document.querySelector('+JSON.stringify(selector)+')')
    await shot('region',selector)
  }
  await press(marker)
  await visible('返回原卷定位')
  await visible('试题 C04 · 当前修订 '+q.id)
  await click('我的收藏')
  await visible('C1C-PRIVATE-folder')
  await visible('取消重点')
  assert.deepEqual(await inventory('readonly'),initial)
  console.log('D09 D10 C04 rendered page 1 highlighted and reopened, D12 favorites')
  await call('create_knowledge',{id:'daily-node',subjectId:'math',title:'第二关联',sortOrder:2})
  await call('set_question_knowledge',{questionId:'C01',id:'daily-node',linked:true})
  const ids = await call('question_knowledge',{questionId:'C01'})
  assert.deepEqual(ids.sort(),['c1c-point','daily-node'])
  for(const knowledge_id of ids) {
    const query={subject_id:'math',knowledge_id,descendants:false,page:0,page_size:10,scope:'all',keyword:'PRIVATE-square'}
    assert.deepEqual((await call('search_questions',{query})).hits.map(x=>x.id),['C01'])
  }
  await inventory('two')
  console.log('D11 two associations, independent single-node filters',ids)
}
