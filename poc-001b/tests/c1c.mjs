import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, copyFileSync, readdirSync, existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { execFileSync } from 'node:child_process'
import { DatabaseSync } from 'node:sqlite'
import { randomUUID } from 'node:crypto'

const doc = (text) => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] })
const json = (file) => JSON.parse(readFileSync(file, 'utf8'))
function portable(r) {
  const x = structuredClone({ revision: r.content, source_snapshot: r.source_snapshot })
  for (const s of x.source_snapshot) {
    for (const item of [x.revision, ...x.revision.parts]) {
      const e = item.original_score.evidence
      if (e?.paper_file_id === s.paper_file_id) Object.assign(e, { paper_file_id: s.sha256 })
    }
    s.paper_file_id = s.sha256
  }
  return x
}
export async function run({
  call,
  invoke,
  chooseFile,
  root,
  inventory,
  restore,
  outputDir,
  sha256,
  L,
  press,
  shot,
  screen,
  click,
  visible,
  seed, check, input, evaluate,
}) {
  const c2 = process.argv.includes('--c2')
  const path = (n) => join(outputDir, n)
  const write = (n, v) => writeFileSync(path(n + '.json'), JSON.stringify(v, null, 2))
  const read = (revisionId) => call('read_exact_revision', { revisionId })
  const current = (questionId) => call('current_exact_revision', { questionId })
  const python = (mode) =>
    execFileSync('python', ['-X', 'utf8', 'tests/c1c-check.py', outputDir, mode], { stdio: 'inherit' })
  const archive = (n) => join(packs, n + '.studyzip')
  const packs = outputDir
  {
    await restore(join(seed, 'author.knowbackup'))
    const { records, zeroId, good } = json(join(seed, 'author.json'))
    assert.equal(new Set(Object.values(records).map((r) => r.subject_id)).size, 9)
    for (const r of Object.values(records)) assert.deepEqual(await read(r.id), r)
    records.Z = await read(zeroId)
    for (const [i, id] of good.entries()) records['L' + (i + 1)] = await read(id)
    const { long, tank } = longCases(records)
    records.long = { ...records.C06, content: long }
    records.tank = { ...records.C16, content: tank }
    const rights_id = 'synthetic'
    const questions = Object.entries(records).map(([id, r]) => {
      const content = portable(r)
      for (const s of content.source_snapshot) {
        s.paper_id = 'paper-' + (id === 'Z' ? 'C05' : id)
        for (const x of [content.revision, ...content.revision.parts])
          if (x.original_score.evidence) x.original_score.evidence.paper_id = s.paper_id
      }
      return { id, subject_id: r.subject_id, revision: 'r1', knowledge: [], rights_id, content }
    })
    const papers = ['C04', 'C05'].map((k) => ({
      id: 'paper-' + k,
      title: '原创合成 ' + k,
      subject_id: records[k].subject_id,
      rights_id,
      metadata: { year: 2026, region: 'Synthetic', source: 'Original' },
      files: [{ role: 'original', sha256: records[k].source_snapshot[0].sha256, name: k + '.pdf', rights_id }],
      occurrences: (k === 'C04' ? [k] : [k, 'Z']).map((id) => {
        const o = records[id].source_snapshot[0].occurrences[0]
        return { question_id: id, source_key: o.source_key, regions: [o.region] }
      }),
    }))
    const first = {
      pack_id: 'c1c',
      version: '1.0.0',
      upgrades_from: null,
      display_name: 'C1C 合成九科',
      source: 'Original synthetic',
      rights: {
        entries: [
          {
            id: rights_id,
            source: 'Original fixtures',
            author: 'Synthetic',
            license: 'CC0-1.0',
            statement: 'Original',
            redistribution_claimed: true,
            scope: 'All fixtures',
          },
        ],
      },
      questions,
      papers,
      knowledge: [],
    }
    python('author')
    const file = await chooseFile('import_paper_pdf', '导入试卷 PDF', path('revision.pdf'), false, {
      input: { title: '合成修订', subject_id: 'math', role: 'original' },
    })
    const next = structuredClone({ ...first, version: '1.1.0', upgrades_from: first.version })
    const edit = (id) => {
      const q = next.questions.find((x) => x.id === id)
      q.revision = 'r2'
      return q.content.revision
    }
    const one = edit('C01')
    one.stem.content.splice(1, 3, ...['A. 25', 'B. 20', 'C. 45'].map((t) => doc(t).content[0]))
    one.answer = doc('A')
    one.analysis = doc('5 × 5 = 25，选 A。')
    edit('C13').parts.reverse()
    edit('C06').stem.content[0].content[0].text += '孩子们给长凳刷了蓝漆。'
    edit('C10').stem.content[2].content[0].content[0].content[0].content[0].text = '电压 U/V'
    const four = edit('C04'),
      p = next.papers[0],
      s = next.questions.find((q) => q.id === 'C04').content.source_snapshot[0]
    p.files[0].sha256 = s.sha256 = s.paper_file_id = file.sha256
    p.occurrences[0].source_key = s.occurrences[0].source_key = 'revised'
    p.occurrences[0].regions[0].rect = s.occurrences[0].region.rect = [0.05, 0.15, 0.95, 0.3]
    four.parts[0].original_score.score_units = 150
    for (const x of four.parts)
      Object.assign(x.original_score.evidence, { paper_file_id: file.sha256, basis: 'C04 revised page 1 a and b' })
    const clash = structuredClone(next)
    clash.questions[0].revision = 'r1'
    const other = { ...first, pack_id: 'unrelated', papers: [], questions: [questions[0]] }
    for (const [name, authoring] of Object.entries({
      first,
      next,
      same: { ...first, display_name: 'Different' },
      badbase: { ...next, upgrades_from: '0.9.0' },
      other,
      clash,
    })) {
      assert.ok(
        await chooseFile('create_exact_resource_pack', '保存知卷精确资源包', archive(name), false, { authoring }),
      )
      console.log(name, sha256(archive(name)))
    }
    write('expected', { first, next })
    python('audit')
  }
  const { first, next } = json(join(packs, 'expected.json'))
  await restore(resolve(process.argv[8]))

  const snap = async (n) => {
    const a = await inventory(n)
    const db = new DatabaseSync(join(await root(), 'study.sqlite3'), { readOnly: true })
    try {
      for (const r of db.prepare('select name,seq from sqlite_sequence').all()) {
        assert.ok(['lesson_revision', 'verification_record', 'question_revision'].includes(r.name))
        assert.equal(r.seq, db.prepare('select max(id) n from ' + r.name).get().n)
      }
      if (['backed', 'restored', 'final'].includes(n)) {
        const row = db
          .prepare(
            "select id,verified,archive_sha256,error from backup_record where location_label='round.knowbackup'",
          )
          .get()
        assert.equal(row.verified, n === 'backed' ? 1 : 0)
        assert.equal(row.archive_sha256, n === 'backed' ? sha256(path('round.knowbackup')) : null)
        console.log(n, row)
      }
    } finally {
      db.close()
    }
    assert.equal(Object.keys(a).filter((k) => !k.includes('/')).length, 57)
    const staging = join(await root(), 'pack-staging')
    if (existsSync(staging))
      assert.deepEqual(
        readdirSync(staging, { recursive: true, withFileTypes: true }).filter((x) => !x.isDirectory()),
        [],
      )
    console.log(
      n,
      a.question_revision.count,
      'revisions',
      Object.keys(a).length - 57,
      'files',
      sha256(path(n + '.json')),
    )
    return a
  }
  const empty = await snap('empty')
  assert.equal(empty.question.count, 0)
  const select = (n) => chooseFile('select_resource_pack', '选择本地知卷资源包', archive(n), true)
  const install = async (n, a) => {
    const { value: v, error } = await select(n)
    assert.ok(v, JSON.stringify(error))
    assert.deepEqual(v.conflicts, [])
    assert.deepEqual(
      [
        v.archive_sha,
        v.manifest.protocol_version,
        v.manifest.db_schema,
        v.manifest.content_version,
        v.manifest.exact.upgrades_from,
      ],
      [sha256(archive(n)), 2, 10, 3, a.upgrades_from],
    )
    assert.deepEqual(v.manifest, json(join(packs, n + '-manifest.json')))
    const result = await call('install_resource_pack', { archiveSha: v.archive_sha })
    assert.equal(result.already_installed, false)
    write(n + '-ipc', { manifest: v.manifest, diff: v.diff, result })
    await click('资源管理')
    await visible(a.version)
    await screen(n)
    await click('试题检索')
  }
  const verify = async (a) => {
    const out = {}
    for (const q of a.questions) {
      const rows = await call('list_revisions', { questionId: q.id })
      const r = await read(Math.max(...rows.filter((x) => x.scope === 'public').map((x) => x.id)))
      assert.deepEqual(
        [r.subject_id, r.question_id, r.scope, portable(r)],
        [q.subject_id, q.id, 'public', q.content],
        q.id,
      )
      out[q.id] = r
    }
    write(a.version, out)
    return out
  }
  await install('first', first)
  await snap('installed')
  const old = await verify(first)
  console.log('verified first')

  const proof = async (ids, action) => ({
    nonce: (await call('context_snapshot', { ids, action })).nonce,
    reference: 'Synthetic C1C controls only',
  })
  let user
  async function revise(){
  return await call('save_exact_question', {
    questionId: 'C01',
    expectedCurrent: old.C01.id,
    contentJson: JSON.stringify({ ...old.C01.content, stem: doc('C1C-PRIVATE-square') }),
  })
  }
  if(c2){
    await check('!!document.querySelector("[aria-label=题干关键词]:enabled")')
    await input('[aria-label=搜索范围]','answer')
    await input('.search-filters input[maxlength]','渡口停用，长凳仍能帮人。')
    await visible('【答案】渡口停用，长凳仍能帮人。')
    await press('[data-search-question-id=C06]')
    await visible('修订 #'+old.C06.id)
    await click('展开答案')
    await check('document.querySelector("#search-preview-answer")?.innerText.includes("渡口停用")')
    await shot('parts','#search-preview-answer')
    await click('关闭预览')
    await input('[aria-label=搜索范围]','stem')
    await input('.search-filters input[maxlength]', '求 5 的平方')
    await visible('求 5 的平方')
    await press('[data-search-question-id=C01]')
    await visible('修订 #'+old.C01.id)
    await click('展开答案')
    await check('document.querySelector("#search-preview-answer")?.innerText.includes("B")')
    await shot('hit','#search-preview-answer')
    await click('打开完整试题')
    await click('阅读当前修订')
    await visible('修订 #'+old.C01.id)
    await visible('五乘五等于二十五')
    await shot('detail','[aria-label=试题修订阅读] article')
    await click('试题检索')
    await check('!!document.querySelector("[data-search-question-id=C01]")')
    assert.deepEqual(await snap('read-only'),json(path('installed.json')))
    user=await revise()
    console.log('C2 hit, preview, answer, full analysis, return, personal',old.C01.id,user.id)
  }
  const target = { kind: 'question', id: 'C01' }
  await call('change_favorite_collection', { command: { action: 'create', name: 'C1C-PRIVATE-folder' } })
  const collection = (await call('favorite_collections')).find((x) => x.name === 'C1C-PRIVATE-folder').id
  for (const command of [
    { action: 'add', targets: [target], collection },
    { action: 'mark', target, important: true },
  ])
    await call('change_favorites', { command })
  const node = 'c1c-point'
  await call('create_knowledge', { id: node, subjectId: 'math', title: '平方', sortOrder: 1 })
  await call('set_question_knowledge', { questionId: 'C01', id: node, linked: true })
  const pin = old.C01.id,
    token = randomUUID(),
    lesson = { id: 'fixed-example' }
  const body = {
    format: 1,
    title: 'C1C-PRIVATE-lesson',
    images: [],
    blocks: [
      { kind: 'rich', key: 'main', doc: doc('平方练习') },
      { kind: 'example', key: 'ex', question: 'C01', pinned: pin },
    ],
  }
  await L('start', { ...lesson, node, token, scope: 'user', body })
  await L('commit', { token, seq: 1, confirmation: await proof([pin], 'lesson/' + token + '/1') })
  assert.deepEqual((await L('read', lesson)).body, body)
  const settings = { scope: '', duration_minutes: null, gap_mm: 4, answer_space_mm: 0, groups: ['试题'] }
  const make = async (title, ids, mode = 'practice') => {
    const items = ids.map((revision_id) => ({
      revision_id,
      group: '试题',
      custom:
        mode === 'custom' ? { score_units: 455, part_scores: revision_id === old.C04.id ? [201, 254] : [] } : null,
    }))
    const x = await call('save_exact_composition', {
      draft: { title, settings, previous_id: null, mode, items },
      confirmation: await proof(ids, 'exact'),
    })
    return call('preview_composition', { id: x.header.id })
  }
  const legacy = []
  for (const c of [
    {
      schema_version: 1,
      question_type: '计算',
      score: 1,
      stem: doc('已知圆半径为三，求直径。'),
      answer: doc('直径为六。'),
      parts: [],
    },
    json('tests/dev013-table.json'),
  ]) {
    const r = await call('create_question', {
      questionId: 'v' + c.schema_version,
      subjectId: 'math',
      contentJson: JSON.stringify(c),
    })
    assert.equal(r.content.schema_version, c.schema_version)
    legacy.push(r.id)
  }
  const fixed = await make('固定综合练习', [
    pin,
    old.C04.id,
    old.C06.id,
    old.C10.id,
    old.C13.id,
    old.tank.id,
    old.long.id,
  ])
  const mixed = await make('混合修订', [...legacy, old.C04.id, old.C05.id], 'custom')
  const scored = await make('固定原卷分值', [old.C04.id, old.Z.id], 'original')
  if(!c2) user=await revise()
  await call('record_revision_review', {
    revisionId: user.id,
    input: {
      reviewer: 'Synthetic automation',
      checked_on: '2026-12-25',
      evidence: 'C1C-PRIVATE-review',
      verdict: 'disputed',
    },
  })
  const draft = {
    token: { id: randomUUID(), sequence: 1 },
    object_id: 'C10',
    object_type: 'question',
    base_revision: old.C10.id,
    attachments: old.C10.content.attachments.map((x) => x.id),
    payload: { content: { ...old.C10.content, analysis: doc('C1C-PRIVATE-draft') } },
  }
  assert.equal(await call('put_draft', { draft }), true)

  const [beforeDraft] = await call('list_drafts')
  assert.equal(beforeDraft.conflict, false)
  const books={fixed,mixed,scored}
  if(c2) books.full=await make('综合练习',Object.keys(old).filter(k=>/^C/.test(k)).map(k=>old[k].id))
  write('book', books)
  const personal = await snap('personal')
  if(c2){
    await publish('pre')
    assert.deepEqual(await snap('printed'),personal)
  }
  await click('知识库')
  await press('[data-knowledge-id="c1c-point"]')
  await visible('固定例题')
  if(c2){
    const sel='.lessons article aside [data-question-version] > details:nth-of-type(2) > summary'
    await shot('anchor','.lessons article aside')
    const anchor=await evaluate('document.querySelector(".lessons article aside").innerText')
    await press(sel)
    await visible('C1C-PRIVATE-square')
    await shot('current','.lessons article aside details[open] [data-question-version]')
    await press(sel)
    await check('!document.querySelector(".lessons article aside details[open]")')
    await visible('求 5 的平方')
    assert.equal(await evaluate('document.querySelector(".lessons article aside").innerText'),anchor)
    console.log('C2 returned to same fixed example')
  }
  await shot('knowledge', '.lessons article aside')
  await click('试题检索')
  const reject = async (n, re, baseline = personal) => {
    const before = await snap('before-' + n)
    const { value, error } = await select(n)
    const reason = error?.message || value?.conflicts?.join(' ')
    console.log('preflight', n, reason, value?.already_installed)
    if (re) assert.match(reason, re)
    else assert.equal(value.already_installed, true)
    const denied = await invoke('install_resource_pack', { archiveSha: sha256(archive(n)) })
    assert.equal(denied.error?.kind, 'conflict')
    assert.deepEqual(await snap('after-' + n), before)
    assert.deepEqual(before, baseline)
  }

  await reject('same', /同一资源包版本/)
  await reject('badbase', /前一版本/)
  await reject('clash', /公共修订标识/)
  await install('next', next)
  const upgraded = await snap('upgraded')
  const latest = await verify(next)
  console.log('verified update')

  const inspect = async (name) => {
    const favorites = await call('favorite_status', { targets: [target] })
    assert.equal(favorites[0].important, true)
    assert.ok((await call('favorite_collections')).some((c) => c.id === collection))
    assert.ok((await call('question_knowledge', { questionId: 'C01' })).includes(node))
    const drafts = await call('list_drafts')
    assert.deepEqual(drafts, [{ ...beforeDraft, conflict: true }])
    assert.deepEqual(await call('load_draft', { id: draft.token.id }), draft.payload)
    assert.deepEqual(await current('C01'), user)
    for (const [id, r] of Object.entries(old)) {
      assert.deepEqual(await read(r.id), r)
      const updated = latest[id]
      assert.deepEqual(await read(updated.id), updated)
      if (id !== 'C01') assert.deepEqual(await current(id), updated)
      if (['C01', 'C04', 'C06', 'C10', 'C13'].includes(id)) assert.equal(updated.base_revision_id, r.id)
      else assert.deepEqual(updated, r)
    }
    const lessonRead = await L('read', lesson)
    assert.deepEqual(lessonRead.body, body)
    for (const pair of Object.values(books))
      assert.deepEqual(await call('preview_composition', { id: pair.paper.id }), pair)
    const search = async (keyword) =>
      (
        await call('search_questions', { query: { keyword, page: 0, page_size: 50, descendants: false } })
      ).hits.map((x) => x.id)
    const hits = {},
      locations = []
    for (const [k, id] of [
      ['蓝漆', 'C06'],
      ['C1C-PRIVATE-square', 'C01'],
      ['出水阀关闭', 'tank'],
      ['电压 U', 'C10'],
    ]) {
      hits[k] = await search(k)
      assert.ok(hits[k].includes(id), k)
    }
    for (const field of ['answer', 'analysis']) {
      const keyword = latest.C06.content.parts[1][field].content[0].content[0].text
      hits[keyword] = await search(keyword)
      assert.deepEqual(hits[keyword], [])
    }
    for (const r of [old.C04, latest.C04, old.C05]) {
      const s = r.source_snapshot[0]
      const { file, token } = await call('open_paper_pdf', { fileId: s.paper_file_id })
      assert.equal(file.sha256, s.sha256)
      await call('close_paper_pdf', { token })
      const record = await call('paper_record_for_file', { fileId: file.id })
      assert.equal(record.id, s.paper_id)
      const o = s.occurrences[0]
      const loc = (await call('list_pdf_locations', { fileId: file.id })).find(
        (x) => x.source_key === o.source_key,
      )
      assert.deepEqual(
        [loc.question_id, loc.ordinal, loc.rect, loc.page_index],
        [r.question_id, o.ordinal, o.region.rect, o.region.page_index],
      )
      const hit = await call('open_region_question', {
        fileId: file.id,
        sourceKey: o.source_key,
        ordinal: o.ordinal,
      })
      assert.equal(hit.id, r.question_id)
      locations.push({ loc, hit })
    }
    for (const r of [old.C10, old.C11, old.C14]) {
      const expected = r.content.attachments[0]
      const data = await call('read_attachment', { attachmentId: expected.id, expected })
      assert.equal(Buffer.from(data.split(',')[1], 'base64').length, expected.byte_size)
    }
    write(name, { locations, favorites, drafts, beforeDraft, lessonRead, hits, user, old, latest })
    console.log(name, 'fixed pairs, draft conflict, 64 revision comparisons, sources, search', hits)
  }
  await inspect('after-update')
  assert.deepEqual(await snap('checked'), upgraded)
  await reject('next', null, upgraded)
  await reject('first', /降级/, upgraded)
  for (const [n, re] of [
    ['other', /另一个资源包/],
    ['digest', /SHA-256/],
    ['missing', /缺|ZIP|清单|文件/],
    ['source', /不可变分值来源/],
  ])
    await reject(n, re, upgraded)
  const backup = path('round.knowbackup')
  const directory = await root()
  assert.equal((await chooseFile('create_backup', '保存知卷完整备份', backup)).schema_version, 11)
  console.log('backup', sha256(backup))
  await snap('backed')
  await restore(backup)
  assert.notEqual(await root(), directory)
  console.log('independent directory verified')
  const restored = await snap('restored')
  await inspect('after-restore')
  await click('知识库')
  await press('[data-knowledge-id="c1c-point"]')
  await visible('固定例题')
  await press('.lessons article aside [data-question-version] > details > summary')
  await visible('五乘五等于二十五')
  await shot('restored-lesson', '.lessons article aside')
  await click('试题检索')
  for (const [n, a] of [
    ['first', first],
    ['next', next],
  ]) {
    const out = path('re-' + n + '.studyzip')
    assert.ok(
      await chooseFile('reexport_exact_resource_pack', '保存知卷精确资源包', out, false, {
        packId: a.pack_id,
        version: a.version,
      }),
    )
    assert.equal(sha256(out), sha256(archive(n)))
    console.log('identical re-export', n, sha256(out))
  }
  await publish('')
  async function publish(prefix){
  for (const [n, p] of Object.entries(books)) {
    const {
      identity,
      paper: { id, exact_mode: mode, total_units, entries },
    } = p
    const scoring =
      mode === 'practice'
        ? { mode: 'practice' }
        : { mode: 'exact_pair', confirmation: { mode, paper_id: id, identity, total_units } }
    const confirmation = await proof(
      entries.map((e) => e.revision_id),
      'pair/' + id + '/' + identity,
    )
    if(c2 && prefix && n==='mixed'){
      await (await import('./c2.mjs')).conflict(join(await root(),'pdf'),{identity,id,scoring,confirmed:true,confirmation},invoke)
      Object.assign(confirmation,await proof(entries.map(e=>e.revision_id),'pair/'+id+'/'+identity))
    }
    const pair = await call('export_composition', { identity, id, scoring, confirmed: true, confirmation })
    for (const k of ['paper', 'answers']) {
      copyFileSync(pair[k], path(prefix + n + '-' + k + '.pdf'))
      console.log(n, k, sha256(pair[k]))
    }
  }
  }
  assert.deepEqual(await snap('final'), restored)
  python('preserve')
  console.log('Verified')
}
function longCases(records) {
  const long = structuredClone(records.C06.content)
  long.stem.content.splice(
    1,
    0,
    ...Array.from(
      { length: 42 },
      (_, i) =>
        doc('观察记录第' + (i + 1) + '天。清晨，孩子们在旧渡口等车。爷爷带来一条干毛巾，把长凳上的露水擦去。')
          .content[0],
    ),
  )
  long.stem.content.push(doc('记录结束，请结合开头的渡口和末日的长凳作答。').content[0])
  const tank = structuredClone(records.C16.content)
  tank.stem.content.splice(
    1,
    0,
    ...Array.from(
      { length: 38 },
      (_, i) => doc('第' + (i + 1) + '项记录。检查期间出水阀关闭，水量未变。请在答案中保留单位。').content[0],
    ),
  )
  return { long, tank }
}
