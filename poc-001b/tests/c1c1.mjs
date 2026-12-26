import assert from 'node:assert/strict'
import { join, resolve } from 'node:path'
import { readFileSync, writeFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { summary } from './c1c1-perf.mjs'
const doc = (text) => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] })
const A = '渡口停用，长凳仍能帮人。',
  B = '等车的孩子点明了新用途。'
export async function run({
  call,
  invoke,
  chooseFile,
  restore,
  seed,
  sha256,
  outputDir,
  inventory,
  click,
  check,
  evaluate,
  input,
  screen,
  visible,
}) {
  const pack = resolve(process.argv[8])
  const save = (n, x) => writeFileSync(join(outputDir, n + '.json'), JSON.stringify(x, null, 2))
  const snapshot = async (n) => {
    const data = summary(await inventory('raw-' + n))
    save(n, data)
    return data
  }
  const q = (scope, keyword, o = {}) => ({ scope, keyword, page: 0, page_size: 100, descendants: false, ...o })
  const search = (query) => call('search_questions', { query })
  const ids = (r) => r.hits.map((x) => x.id)
  const results = []
  async function expect(scope, keyword, expected, o = {}) {
    const query = q(scope, keyword, o),
      r = await search(query)
    assert.deepEqual(ids(r), expected, JSON.stringify(query) + ' got ' + ids(r))
    assert.equal(r.has_next, false)
    for (const hit of r.hits) assert.ok(hit.snippet.toLowerCase().includes(keyword.toLowerCase()), hit.snippet)
    results.push({ query, r })
    return r
  }
  const install = async (n) => {
    const file = join(pack, n + '.studyzip')
    const preview = await chooseFile('select_resource_pack', '选择本地知卷资源包', file)
    assert.equal(preview.archive_sha, sha256(file))
    assert.equal(
      (await call('install_resource_pack', { archiveSha: preview.archive_sha })).already_installed,
      false,
    )
    console.log(n, preview.archive_sha)
  }
  await restore(seed)
  await install('first')
  const initial = await snapshot('initial')
  await expect('stem', '蓝漆', [])
  if(process.argv.includes('--c2')){
    const get=questionId=>call('current_exact_revision',{questionId})
    const a=await get('C10'), b=await get('C11')
    const expected=b.content.attachments[0]
    const wrong=await invoke('read_attachment',{attachmentId:a.content.attachments[0].id,expected})
    assert.match(JSON.stringify(wrong.error),/不一致/)
    const content=structuredClone(a.content)
    content.attachments=[expected]
    const rejected=await invoke('save_exact_question',{questionId:'C10',expectedCurrent:a.id,contentJson:JSON.stringify(content)})
    assert.ok(rejected.error)
    assert.deepEqual(await get('C10'),a)
    save('wrong-attachment',{read:wrong.error,save:rejected.error})
    console.log('C2 wrong image declaration rejected',wrong.error.kind,rejected.error.kind)
  }
  const previous = await expect('stem', '电压/V', ['C10'])
  await expect('answer', A, ['C06', 'long'])
  assert.deepEqual(await snapshot('initial-end'), initial)
  const old = await call('current_exact_revision', { questionId: 'C01' })
  const personal = await call('save_exact_question', {
    questionId: 'C01',
    expectedCurrent: old.id,
    contentJson: JSON.stringify({ ...old.content, stem: doc('个人版标记'), answer: doc('个人答案标记') }),
  })
  await install('next')
  const upgrade = await snapshot('upgrade')
  await expect('stem', '蓝漆', ['C06'])
  await expect('stem', '电压/V', [])
  const changed = await expect('stem', '电压 U/V', ['C10'])
  assert.notEqual(changed.hits[0].current_revision_id, previous.hits[0].current_revision_id)
  assert.equal((await expect('answer', '个人答案标记', ['C01'])).hits[0].current_revision_id, personal.id)
  await expect('all', '5 × 5 = 25，选 A。', [])
  await expect('all', '求 5 的平方。', [])
  assert.deepEqual(await snapshot('upgrade-end'), upgrade)
  console.log('T14 T15 live upgrade OK')
  const archive = join(pack, 'round.knowbackup')
  console.log('C1C input', sha256(archive))
  await restore(archive)
  const create = (questionId, c) =>
    call('create_question', { questionId, subjectId: 'math', contentJson: JSON.stringify(c) })
  const fixture = {
    schema_version: 1,
    question_type: '解答题',
    score: 1,
    stem: doc('整题题面共用词'),
    answer: doc("整题答案共用词50%_X '单引号'"),
    analysis: doc('整题解析共用词'),
    parts: [
      {
        id: 'p',
        score: 1,
        prompt: doc('小问题面共用词'),
        answer: doc('小问答案共用词'),
        analysis: doc('小问解析共用词'),
      },
    ],
  }
  const history = await create('probe', { ...fixture, answer: doc('已废弃答案'), analysis: doc('已废弃解析') })
  await call('save_user_revision', {
    questionId: 'probe',
    expectedCurrent: history.id,
    contentJson: JSON.stringify(fixture),
  })
  await create('hidden', { ...fixture, answer: doc('已隐藏答案') })
  await call('trash_resource', { kind: 'question', id: 'hidden', operation: randomUUID() })
  const table = JSON.parse(readFileSync('tests/dev013-table.json', 'utf8')).stem
  const rich = doc('跨样')
  rich.content[0].content.push(
    { type: 'text', text: '式命中', marks: [{ type: 'bold' }] },
    { type: 'hardBreak' },
    { type: 'text', text: '次行' },
  )
  rich.content.push({ type: 'blockMath', attrs: { latex: 'z^{314}' } })
  await create('rich', {
    ...fixture,
    schema_version: 2,
    stem: doc('表格边界'),
    parts: [],
    answer: table,
    analysis: rich,
  })
  for (const [id, parentId] of [
    ['root-c1', null],
    ['leaf-c1', 'root-c1'],
  ])
    await call('create_knowledge', { id, parentId, title: id, subjectId: 'math', sortOrder: 1 })
  await call('set_question_knowledge', { questionId: 'probe', id: 'leaf-c1', linked: true })
  await call('save_question_metadata', { questionId: 'probe', difficulty: 4, tags: ['专项'] })
  await call('add_paper_occurrence', {
    questionId: 'probe',
    paperId: 'probe-paper',
    title: '综合测试',
    position: '1',
  })
  await call('save_paper_metadata', {
    paperId: 'probe-paper',
    expected: { year: null, region: null, source: null },
    metadata: { year: 2022, region: '山东', source: '省卷' },
  })
  const startIndex = results.length
  const before = await snapshot('before')
  assert.equal(before.verification_record.count > 0 && before.question_revision.count > 35, true)
  assert.deepEqual(await expect(undefined, '蓝漆', ['C06']), await expect('stem', '蓝漆', ['C06']))
  await expect(undefined, A, [])
  for (const [scope, field] of [
    ['stem', '题面'],
    ['answer', '答案'],
    ['analysis', '解析'],
  ]) {
    for (const prefix of ['整题', '小问']) {
      const keyword = prefix + field
      await expect(scope, keyword, ['probe'])
      await expect('all', keyword, ['probe'])
      for (const other of ['stem', 'answer', 'analysis']) if (scope !== other) await expect(other, keyword, [])
    }
  }
  for (const [scope, k] of [
    ['answer', A],
    ['analysis', B],
  ]) {
    const r = await expect(scope, k, ['C06', 'long'])
    assert.equal(r.hits[0].content_version, 3)
    assert.ok(r.hits[0].snippet.startsWith(scope === 'answer' ? '【答案】' : '【解析】'))
    await expect('all', k, ['C06', 'long'])
    await expect('stem', k, [])
  }
  await expect('all', '共用词', ['probe'])
  await expect('answer', '直径为六。', ['v1'])
  await expect('answer', '中文 ABC 123', ['rich'])
  await expect('stem', '中文 ABC 123', ['v2'])
  await expect('answer', 'x^2', ['rich'])
  await expect('stem', 'x^2', ['v2'], { question_type: { mode: 'exact', value: '解答题' }, subject_id: 'math' })
  await expect('analysis', '跨样式命中', ['rich'])
  await expect('analysis', '次行', ['rich'])
  await expect('analysis', '命中次行', [])
  await expect('analysis', 'z^{314}', ['rich'])
  await expect('stem', '出水阀关闭', ['tank'])
  await expect('stem', '长凳擦干', ['C06', 'long'])
  for (const k of [
    '已废弃答案',
    '已废弃解析',
    '已隐藏答案',
    'C1C-PRIVATE-review',
    'C1C-PRIVATE-draft',
    'C1C-PRIVATE-lesson',
    '5 × 5 = 25，选 A。',
  ])
    await expect('all', k, [])
  const spec = { subject_id: 'math', knowledge_id: 'root-c1', descendants: true }
  await expect('answer', '整题答案', ['probe'], spec)
  await expect('answer', '整题答案', [], { ...spec, descendants: false })
  await expect('answer', '整题答案', [], { ...spec, subject_id: 'physics' })
  const exact = (value) => ({ mode: 'exact', value })
  const filters = {
    ...spec,
    year_from: 2022,
    year_to: 2022,
    region: exact('山东'),
    source: exact('省卷'),
    question_type: exact('解答题'),
    difficulty: 4,
    tag: exact('专项'),
    review_status: 'unreviewed',
  }
  await expect('answer', '整题答案', ['probe'], filters)
  for (const change of [
    { year_from: 2021, year_to: 2021 },
    { region: exact('北京') },
    { source: exact('市卷') },
    { question_type: exact('单选') },
    { tag: exact('其他') },
    { difficulty: 3 },
    { review_status: 'passed' },
  ])
    await expect('answer', '整题答案', [], { ...filters, ...change })
  const empty = await search(q(undefined, ''))
  assert.deepEqual(await search(q('answer', '   ')), empty)
  assert.deepEqual([...new Set(empty.hits.map((h) => h.content_version))].sort(), [1, 2, 3])
  const pages = []
  const extra = [{ query: q('answer', '   '), r: empty }]
  for (const sort of ['id', 'difficulty', 'year']) {
    const query = q('answer', '。', { sort, descending: true })
    const all = await search(query)
    assert.ok(all.hits.length >= 3)
    const got = []
    for (let page = 0; got.length < all.hits.length; page++) {
      const r = await search({ ...query, page, page_size: 2 })
      assert.ok(r.hits.length)
      extra.push({ query: { ...query, page, page_size: 2 }, r })
      got.push(...r.hits)
      assert.equal(r.has_next, got.length < all.hits.length)
    }
    assert.deepEqual(got, all.hits)
    assert.equal(new Set(ids(all)).size, got.length)
    pages.push({ sort, ids: ids(all) })
  }
  save('pages', pages)
  save('extra', extra)
  await expect('answer', "50%_x '单引号'", ['probe'])
  await expect('all', "' OR 1=1 --", [])
  for (const query of [q('draft', ''), q('all', '长'.repeat(121)), q('answer', 'a\nb')])
    assert.ok((await invoke('search_questions', { query })).error)
  console.log('T22 rejected draft scope, overlength, control character; blank equals legacy')
  console.log('search assertions OK', results.length)
  save('queries', results)
  const cross = process.argv.includes('--c2') && await (await import('./c2.mjs')).union(search,save)
  await click('试题检索')
  const field = '.search-filters input[maxlength]',
    select = '[aria-label=搜索范围]'
  await check('!!document.querySelector("[aria-label=题干关键词]:enabled")')
  await click('下一页')
  await visible('第 2 页')
  await check('document.querySelector(".search-layout").innerText.includes("第 2 页")')
  await input(select, 'answer')
  await visible('已应用 仅答案')
  await visible('第 1 页')
  console.log('T21 UI page 2 to page 1 OK')
  await input(field, A)
  await visible('【答案】' + A)
  await screen('answer')
  await input(select, 'stem')
  await visible('没有匹配的试题')
  assert.equal(await evaluate('document.querySelector(".search-results").innerText'), '')
  await screen('stem')
  // Hold the real response at WebView delivery, without changing its contents.
  await evaluate(`(()=>{
   const callbacks=window.__TAURI_INTERNALS__.callbacks
   callbacks.set=function(id,cb){
     return Map.prototype.set.call(this,id,data=>{
       if(data?.hits?.[0]?.snippet?.includes('渡口停用，长凳仍能帮人。')){
         delete callbacks.set
         window.delayed=data
         window.releaseOld=()=>cb(data)
       }else cb(data)
     })
   }
 })()`)
  await input(select, 'answer')
  await check('!!window.delayed')
  await input(select, 'all')
  await input(select, 'analysis')
  for (const word of ['等', '等车', B]) await input(field, word)
  await visible('【解析】' + B)
  const read = () => evaluate('document.querySelector(".search-results").innerText')
  const current = await read()
  await evaluate('window.releaseOld()')
  await screen('late')
  assert.equal(await read(), current)
  save('race', { delayed: await evaluate('window.delayed'), current, after: await read() })
  await input(field, 'a\tb')
  await check('!!document.querySelector("main .status [role=alert]")')
  assert.equal(await evaluate('!!document.querySelector(".search-results")'), false)
  await screen('error')
  await input(field, A)
  await input(select, 'all')
  await visible('【答案】' + A)
  await screen('all')
  assert.deepEqual(await snapshot('after'), before)
  console.log('T23 delayed response ignored, error recovery OK')
  const backup = join(outputDir, 'search.knowbackup')
  assert.equal((await chooseFile('create_backup', '保存知卷完整备份', backup)).schema_version, 11)
  console.log('backup', sha256(backup))
  await restore(backup)
  const restored = await snapshot('restored')
  for (const [name, value] of Object.entries(before))
    if (name !== 'backup_record') assert.deepEqual(restored[name], value, name)
  const replay = []
  for (const { query, r } of [...results.slice(startIndex), ...extra]) {
    const actual = await search(query)
    assert.deepEqual(actual, r)
    replay.push({ query, r: actual })
  }
  if(cross) assert.deepEqual(await (await import('./c2.mjs')).union(search,(_,v)=>save('union-restored',v)),cross)
  save('replay', replay)
  assert.deepEqual(await snapshot('restored-end'), restored)
  console.log('T24 T25 replay', replay.length, 'integrity FK 57 tables and resources OK')
}
