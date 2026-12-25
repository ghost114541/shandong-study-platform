import { legal, differences } from './c1a1.mjs'
import { DatabaseSync } from 'node:sqlite'
import assert from 'node:assert/strict'
import { cases } from '../output/final002c0/samples.mjs'
import { readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'

const doc = (t) => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: t }] }] })
const words = (v) => v?.text ?? v?.attrs?.latex ?? v?.attrs?.src ?? v?.content?.map(words).join('') ?? ''
const get = (id) => structuredClone(cases.find((x) => x.id === id).content)
export async function regression({
  evaluate,
  check,
  click,
  press,
  input,
  visible,
  call,
  invoke,
  L,
  mark,
  shot,
  inventory,
  root,
  sha256,
  restart,
  chooseFile,
  outputDir,
}) {
  console.log('Synthetic UI automation. Confirmations exercise controls only, no human verification.')
  const original = await inventory('seed')
  async function counters() {
    const db = new DatabaseSync(join(await root(), 'study.sqlite3'), { readOnly: true })
    try {
      const out = {}
      for (const { name, seq } of db.prepare('select name,seq from sqlite_sequence').all()) {
        assert.ok(['lesson_revision', 'question_revision', 'verification_record'].includes(name))
        assert.equal(seq, db.prepare('select max(id) n from ' + name).get().n)
        out[name] = seq
      }
      return out
    } finally {
      db.close()
    }
  }
  console.log('seed sequence', await counters())
  const initial = await L('read', { id: 'lesson-0' })
  assert.equal(initial.body.blocks.filter((b) => b.kind === 'example').length, 3)
  assert.ok(initial.body.blocks.some((b) => b.kind === 'inline'))
  await check('document.querySelectorAll(".lessons article [data-question-version]").length===3')
  await visible('材料完整性未核实')
  await press('.lessons article aside details summary')
  await visible('把负数放进括号再平方')
  await shot('lesson', '.lessons article [data-question-version]')
  const target = { kind: 'question', id: 'circle' }
  await call('change_favorite_collection', { command: { action: 'create', name: '合成学习' } })
  const collection = (await call('favorite_collections')).find((x) => x.name === '合成学习').id
  await call('change_favorites', { command: { action: 'add', targets: [target], collection } })
  await call('change_favorites', { command: { action: 'mark', target, important: true } })
  const status = async () => assert.ok((await call('favorite_status', { targets: [target] }))[0].important)
  await status()
  const oldDraft = {
    token: { id: crypto.randomUUID(), sequence: 1 },
    object_id: crypto.randomUUID(),
    object_type: 'question',
    base_revision: null,
    payload: { content: get('C01'), new_subject: 'math' },
    attachments: [],
  }
  await call('put_draft', { draft: oldDraft })
  const before = await inventory('before')
  console.log('before sequence', await counters())
  const type = '[aria-label="精确题型"]',
    editor = 'document.querySelector(".ProseMirror").editor'
  const edit = async (value) => {
    await check('!!document.querySelector(".ProseMirror")?.editor?.isEditable')
    assert.equal(await evaluate(editor + '.commands.setContent(' + JSON.stringify(value) + ')'), true)
  }
  const setSelect = async (label, value) => {
    const sel = '[aria-label="精确试题编辑区"] label'
    const code =
      '[...document.querySelectorAll(' +
      JSON.stringify(sel) +
      ')].find(l=>l.textContent.trim().startsWith(' +
      JSON.stringify(label) +
      '))?.querySelector("select")'
    await check('!!(' + code + ')?.options.length')
    await evaluate(
      '(()=>{let s=' +
        code +
        ';s.selectedIndex=' +
        value +
        ';s.dispatchEvent(new Event("change",{bubbles:true}))})()',
    )
    await delay(55)
  }
  let zeroId
  const records = {}
  for (const { id, subject, content: c } of cases) {
    await click('精确分值编辑')
    await check('!!document.querySelector(\'[aria-label="精确题型"]\')')
    await check('document.querySelector("fieldset[aria-label=精确试题编辑区] select").options.length>=9')
    const subjectIndex = await evaluate(
      '[...document.querySelector("fieldset[aria-label=精确试题编辑区] select").options].findIndex(x=>x.textContent===' +
        JSON.stringify(subject) +
        ')',
    )
    assert.ok(subjectIndex >= 0, subject)
    await setSelect('学科', subjectIndex)
    await input(type, c.question_type)
    if (c.attachments.length) {
      const bytes = readFileSync('output/final002c0/' + id + '.png').toString('base64')
      await evaluate(
        `(()=>{const dt=new DataTransfer(),el=document.querySelector('[aria-label=添加图片]');dt.items.add(new File([Uint8Array.from(atob('${bytes}'),c=>c.charCodeAt(0))],'${id}.png',{type:'image/png'}));el.files=dt.files;el.dispatchEvent(new Event('change',{bubbles:true}))})()`,
      )
      await check('JSON.stringify(' + editor + '.getJSON()).includes("attachment:")')
    }
    await edit(c.stem)
    async function answers(x) {
      if (x.answer) {
        await setSelect('富文本字段', 1)
        await edit(x.answer)
      }
      if (x.analysis) {
        await setSelect('富文本字段', 2)
        await edit(x.analysis)
      }
    }
    await answers(c)
    for (const [i, p] of c.parts.entries()) {
      await click('新增小问')
      await setSelect('编辑范围', i + 1)
      await setSelect('富文本字段', 0)
      await edit(p.prompt)
      await answers(p)
    }
    if (c.parts.length) await press('fieldset[aria-label=精确试题编辑区] .actions input[type=checkbox]')
    if (id === 'C01') {
      await click('试题检索')
      await click('继续编辑')
      await click('试题检索')
      await click('保留草稿并离开')
      await restart()
      await click('查看可恢复草稿')
      await check('document.querySelectorAll("[data-draft-id]").length===2')
      await press('[data-draft-id]:not([data-draft-id="' + oldDraft.token.id + '"]) button')
      await check('document.querySelector("[aria-label=精确题型]")?.value==="单选"')
      mark('UI stay, keep, restart, recover')
    }
    await click('保存精确修订')
    await visible('已保存精确修订')
    const rid = await evaluate('Number(document.body.innerText.match(/已保存精确修订 (\\d+)/)[1])')
    const r = await call('read_exact_revision', { revisionId: rid })
    assert.equal(r.content.question_type, c.question_type)
    assert.equal(r.content.parts_cover_total, c.parts_cover_total)
    assert.equal(r.subject_id, (await call('list_subjects')).find((x) => x.name === subject).id)
    for (const [j, block] of c.stem.content.entries()) {
      assert.equal(r.content.stem.content[j].type, block.type)
      if (block.type === 'table')
        assert.deepEqual(
          r.content.stem.content[j].content.map((row) => row.content.map(words)),
          block.content.map((row) => row.content.map(words)),
        )
    }
    assert.equal(r.content.parts.length, c.parts.length)
    for (const [i, x] of [c, ...c.parts].entries()) {
      const y = [r.content, ...r.content.parts][i]
      for (const key of ['stem', 'prompt', 'answer', 'analysis'])
        assert.equal(words(y[key]), words(x[key]), id + key)
    }
    assert.deepEqual(r.content.attachments, c.attachments)
    records[id] = r
    mark('UI save + IPC read ' + id + ' parts=' + c.parts.length)
    if (id === 'C14') {
      await setSelect('编辑范围', 0)
      await setSelect('富文本字段', 0)
      await shot('map', '.ProseMirror')
    }
    await click('试题检索')
    await check('!document.querySelector("[aria-label=精确题型]")')
  }
  assert.equal(Object.keys(records).length, 17)
  assert.equal(Object.values(records).flatMap((x) => x.content.parts).length, 16)
  await more()
  async function more() {
    const snapshot = (ids, action) => call('context_snapshot', { ids, action })
    const deny = async (name, args, match) => {
      const { error } = await invoke(name, args)
      assert.ok(error, 'expected refusal ' + name)
      const msg = error.message ?? error
      if (match) assert.match(msg, match)
      console.log('DENY', name, error.kind ?? 'export', match?.source ?? '')
    }
    const proof = async (ids, action) => ({
      nonce: (await snapshot(ids, action)).nonce,
      reference: 'C1 original synthetic fixture / ' + action.split('/')[0],
    })
    for (const { id } of cases)
      assert.deepEqual((await snapshot([records[id].id])).rows[0].checks.errors, [], id)
    const test = async (id, change, level, pattern) => {
      const previous = get(id),
        content = get(id)
      change(content)
      const findings = await call('inspect_context', { content, previous })
      assert.match(findings[level].join(' '), pattern, id)
      assert.deepEqual(findings.errors, [])
      if(level!=='notes') assert.deepEqual(findings.notes, [])
      console.log(id, level, JSON.stringify(findings))
    }
    const swap = (c) => {
      c.stem.content[1] = doc('A. 25').content[0]
      c.stem.content[2] = doc('B. 10').content[0]
    }
    await test('C01', swap, 'risks', /交换/)
    await test('C02', (c) => c.stem.content.pop(), 'risks', /不存在/)
    await test('C03', (c) => (c.stem = doc('把 17 除以 5，商为①___。')), 'risks', /编号/)
    await test('C07b', (c) => c.stem.content.shift(), 'risks', /减少/)
    await test('C08', (c) => (c.parts[1].prompt = doc('(2) A. help  A. delay')), 'risks', /重复/)
    await test('C09', (c) => c.stem.content.splice(6, 1), 'risks', /七选五/)
    await test(
      'C10',
      (c) => {
        c.stem.content.splice(1, 1)
        c.attachments = []
      },
      'risks',
      /图片/,
    )
    await test('C13', (c) => c.stem.content.splice(1, 1), 'risks', /减少/)
    await test('C16', (c) => c.stem.content.shift(), 'risks', /减少/)
    await test('C01', (c) => c.stem.content.push(c.stem.content[1]), 'risks', /重复/)
    await test('C01', (c) => c.stem.content.push(c.stem.content.splice(1, 1)[0]), 'notes', /整段移动/)
    await test('C02', (c) => (c.answer = doc('C、A、C')), 'risks', /重复/)
    await test('C02', (c) => (c.answer = doc('A、Z')), 'risks', /不存在/)
    await test('C02', (c) => (c.answer = doc('第二和第三项待讨论')), 'manual', /无法/)
    const fewer = get('C03')
    fewer.stem = doc('商为①___。')
    assert.match(
      (await call('inspect_context', { content: fewer, previous: get('C03') })).risks.join(''),
      /空位数量由 2 变为 1/,
    )
    await test('C03', (c) => (c.stem = doc('①___②___③___')), 'risks', /编号/)
    await test('C09', (c) => (c.answer = doc('①A ②A ③C ④D ⑤E')), 'risks', /复用/)
    await test('C14', (c) => c.stem.content.pop(), 'risks', /表格/)
    await test(
      'C04',
      (c) => {
        c.parts.pop()
        c.parts[0].prompt = doc('根据第2问计算')
      },
      'risks',
      /不存在/,
    )
    const reordered = get('C02')
    reordered.answer = doc('C、A')
    assert.deepEqual(
      (await call('inspect_context', { content: reordered, previous: get('C02') })).errors,
      [],
    )
    assert.deepEqual((await call('inspect_context', { content: get('C08') })).errors, [])
    mark('IPC 9 GAP + scope / multi order / cloze / blanks / deletion PASS')
    const save = (r, c) =>
      call('save_exact_question', {
        questionId: r.question_id,
        expectedCurrent: r.id,
        contentJson: JSON.stringify(c),
      })
    for (const id of ['C04', 'C05']) {
      const file = await chooseFile(
        'import_paper_pdf',
        '导入试卷 PDF',
        resolve('tests/' + id + '.pdf'),
        false,
        { input: { title: '合成原卷 ' + id, subject_id: records[id].subject_id, role: 'original' } },
      )
      assert.equal(file.sha256, sha256('tests/' + id + '.pdf'))
      const evidence = {
        paper_id: file.paper_id,
        paper_file_id: file.id,
        page: 1,
        basis: '原创合成原卷 ' + id + ' 第一页小问旁标分',
        checked_on: '2026-12-25',
        method: '原卷文字与渲染页对照',
      }
      const link = {
        file_id: file.id,
        source_key: id,
        regions: [{ page_index: 0, rect: [0.02, 0.19, 0.98, 0.65] }],
      }
      await call('link_paper_regions', { questionId: records[id].question_id, link, correct: false })
      const c = structuredClone(records[id].content)
      assert.ok(c.parts.every((x) => x.original_score.state === 'unknown'))
      const known = (score_units) => ({ state: 'known', score_units, evidence })
      c.parts[0].original_score = known(id === 'C04' ? 125 : 25)
      if (id === 'C04') c.parts[1].original_score = known(175)
      records[id] = await save(records[id], c)
      assert.equal(records[id].source_snapshot[0].sha256, file.sha256)
      assert.deepEqual(await call('read_exact_revision', { revisionId: records[id].id }), records[id])
      if (id === 'C05') {
        assert.equal(records[id].content.parts[1].original_score.state, 'unknown')
        const z = {
          ...get('C01'),
          question_type: '观察',
          stem: doc('观察记录是否完整？'),
          answer: null,
          analysis: null,
          original_score: {
            state: 'known_zero',
            evidence: { ...evidence, basis: '第一页附题 Z 明确为 0 分' },
          },
        }
        const zero = await call('save_exact_question', {
          questionId: 'extra-zero',
          newSubject: 'physics',
          expectedCurrent: null,
          contentJson: JSON.stringify(z),
          source: { ...link, source_key: 'Z', regions: [{ page_index: 0, rect: [0.02, 0.66, 0.98, 0.8] }] },
        })
        zeroId = zero.id
        assert.equal(
          (await call('read_exact_revision', { revisionId: zero.id })).content.original_score.state,
          'known_zero',
        )
      }
      console.log(
        id,
        file.sha256,
        records[id].content.parts.map((x) => x.original_score.score_units ?? 'unknown'),
      )
    }
    const settings = { scope: '', duration_minutes: null, gap_mm: 4, answer_space_mm: 0, groups: ['试题'] }
    const draft = (id) => ({
      title: '隔离固定',
      settings,
      mode: 'practice',
      previous_id: null,
      items: [{ revision_id: id, group: '试题', custom: null }],
    })
    const exact = 'save_exact_composition',
      r = records.C01
    for (const [id, units] of [
      ['C04', 300],
      ['C05', null],
    ]) {
      const rid = records[id].id
      const scored = await call(exact, {
        draft: { ...draft(rid), mode: 'original' },
        confirmation: await proof([rid], 'exact'),
      })
      assert.equal(scored.total_units, units)
      console.log('IPC original total', id, scored.total_units)
    }
    await deny(exact, { draft: draft(r.id) }, /未核实/)
    await deny(exact, { draft: draft(r.id), confirmation: await proof([r.id], 'legacy') }, /未核实/)
    const missing = await proof([r.id], 'exact')
    await deny(exact, { draft: draft(r.id), confirmation: { ...missing, reference: '' } }, /未核实/)
    await deny(
      exact,
      { draft: draft(records.C02.id), confirmation: await proof([r.id], 'exact') },
      /未核实/,
    )
    const pdf=sha256('tests/C04.pdf')
    const registered=join(await root(),'paper-pdfs',pdf.slice(0,2),pdf)
    assert.equal(sha256(registered),pdf)
    const backup=readFileSync(registered)
    try{
      writeFileSync(registered,readFileSync('tests/C05.pdf'))
      await deny('context_snapshot',{ids:[records.C04.id]})
    }finally{writeFileSync(registered,backup)}
    assert.equal(sha256(registered),pdf)
    mark('IPC substituted source PDF rejected')
    await differences(call)
    const good=[]
    for(const [i,content] of legal.entries()){
      const x=await call('save_exact_question',{questionId:'legal-'+(i+1),newSubject:'math',expectedCurrent:null,contentJson:JSON.stringify(content)})
      const f=(await snapshot([x.id])).rows[0].checks
      assert.deepEqual(f.errors,[])
      assert.ok(f.manual.length || f.risks.length)
      if([0,1,2,3].includes(i)) assert.match(f.risks.join(''),/重复/)
      if(i>=5 && i!==10) assert.deepEqual(f.risks,[])
      console.log('LEGAL L'+(i+1),JSON.stringify(f))
      good.push(x.id)
    }
    if(process.argv[7]==='--c1c-prepare'){
      writeFileSync(join(outputDir,'author.json'),JSON.stringify({records,zeroId,good}))
      assert.equal((await chooseFile('create_backup','保存知卷完整备份',resolve(outputDir,'author.knowbackup'))).schema_version,11)
      return
    }
    const combined={...draft(good[0]),items:good.map(id=>draft(id).items[0])}
    await deny(exact,{draft:combined,confirmation:await proof([...good].reverse(),'exact')},/未核实/)
    const batch=await call(exact,{draft:combined,confirmation:await proof(good,'exact')})
    assert.deepEqual(await call('read_exact_composition',{id:batch.header.id}),batch)
    mark('IPC order rejected and L1-L12 exact saved')
    const bad = get('C02')
    bad.stem.content.pop()
    const broken = await save(records.C02, bad)
    const checkBroken=(await snapshot([broken.id])).rows[0].checks
    assert.match(checkBroken.risks.join(''),/不存在/)
    assert.deepEqual(checkBroken.errors,[])
    await deny(exact,{draft:draft(broken.id)},/未核实/)
    const repaired = await save(broken, reordered)
    const fixedProof = await proof([repaired.id], 'exact')
    const fixed = await call(exact, { draft: draft(repaired.id), confirmation: fixedProof })
    await deny(exact, { draft: draft(repaired.id), confirmation: fixedProof }, /未核实/)
    const preview = await call('preview_composition', { id: fixed.header.id })
    await deny(
      'export_composition',
      { id: fixed.header.id, identity: preview.identity, confirmed: true, scoring: { mode: 'practice' } },
      /未核实/,
    )
    const single = await call('preview_single_question', { revisionId: r.id, kind: 'paper' })
    await deny(
      'export_pdf',
      { revisionId: r.id, identity: single.identity, kind: 'paper', longSample: false },
      /未核实/,
    )
    const image = records.C10.content.attachments[0]
    const path = join(await root(), 'attachments', image.sha256.slice(0, 2), image.sha256)
    assert.equal(sha256(path), image.sha256)
    const confirmImage = await proof([records.C10.id], 'exact')
    const originalBytes=readFileSync(path)
    try{
      const changed=Buffer.from(originalBytes)
      changed[changed.length-1]^=1
      writeFileSync(path,changed)
      await deny(exact,{draft:draft(records.C10.id),confirmation:confirmImage},/附件|图片|文件/)
    }finally{writeFileSync(path,originalBytes)}
    assert.equal(sha256(path),image.sha256)
    const missingImage=await proof([records.C10.id],'exact')
    renameSync(path, path + '.negative')
    try {
      await deny(exact, { draft: draft(records.C10.id), confirmation: missingImage }, /附件|图片|文件/)
      await deny('context_snapshot', { ids: [records.C10.id] }, /附件|图片|文件/)
    } finally {
      renameSync(path + '.negative', path)
    }
    await deny('context_snapshot', { ids: [9999999] }, /不存在/)
    const pins = initial.body.blocks.filter((b) => b.kind === 'example')
    for (const pinned of [9999999, pins[1].pinned]) {
      const body = structuredClone(initial.body)
      body.blocks.find((x) => x.kind === 'example').pinned = pinned
      await deny('lesson', {
        request: {
          op: 'start',
          scope: 'user',
          token: crypto.randomUUID(),
          id: 'lesson-0',
          base: initial.revision,
          body,
        },
      })
    }
    const legacy = await call('public_original', { questionId: 'circle' })
    const paper = {
      title: '旧版固定',
      settings,
      previous_id: null,
      items: [{ revision_id: legacy.revision.id, points: { group: '试题', score: 1, part_scores: [] } }],
    }
    await deny('save_composition', { draft: paper }, /未核实/)
    await call('save_composition', {
      draft: paper,
      confirmation: await proof([legacy.revision.id], 'legacy'),
    })
    assert.equal(legacy.review_status, 'passed')
    const expired = await proof([legacy.revision.id], 'legacy')
    for (const questionId of ['circle', 'table']) {
      const old = (await call('current_revision', { questionId })).revision
      const c = structuredClone(old.content)
      if(questionId==='circle') {
        c.question_type=legal[0].question_type
        c.stem=legal[0].stem
        c.answer=legal[0].answer
      }
      c.analysis = doc('补充计算说明')
      const result = await call('save_user_revision', {
        questionId,
        expectedCurrent: old.id,
        contentJson: JSON.stringify(c),
      })
      assert.deepEqual((await call('read_revision', { revisionId: old.id })).revision, old)
      assert.equal(result.content.schema_version, old.content.schema_version)
      assert.equal((await call('revision_review', { revisionId: result.id })).review_status, 'unreviewed')
    }
    await deny('save_composition', { draft: paper, confirmation: expired }, /版本变化/)
    assert.deepEqual(await call('public_original', { questionId: 'circle' }), legacy)
    assert.equal(
      (await L('read', { id: 'lesson-0' })).body.blocks.find((b) => b.kind === 'example').pinned,
      legacy.revision.id,
    )
    const current=(await call('current_revision',{questionId:'circle'})).revision
    assert.match((await snapshot([current.id])).rows[0].checks.risks.join(''),/重复/)
    paper.items[0].revision_id=current.id
    await call('save_composition',{draft:paper,confirmation:await proof([current.id],'legacy')})
    assert.equal((await call('revision_review',{revisionId:current.id})).review_status,'unreviewed')
    mark('IPC ambiguous legacy L1 confirmed')
    mark('IPC ownership, missing asset, stale, replay, review, public vs personal and v1/v2 PASS')
    await click('精确组卷')
    const area = 'main[aria-label=精确组卷工作区]'
    await check('!!document.querySelector("main[aria-label=精确组卷工作区]")')
    await input(area + ' input[maxlength="160"]', '合成数学计算')
    await input(area + ' input[inputmode=numeric]', String(good[0]))
    await click('添加固定修订')
    if (process.argv[7] === '--c1b') await evaluate(`(()=>{const e=document.querySelector('main[aria-label=精确组卷工作区] option[value=practice]').parentElement;e.value='practice';e.dispatchEvent(new Event('change',{bubbles:true}))})()`)
    await click('保存精确组卷')
    await visible('无可靠依据或取消')
    await visible('疑似选项标签重复')
    await shot('ambiguity','.context-dialog h2')
    await press('.context-dialog input[type=checkbox]')
    await input('.context-dialog input[name=reference]', '合成底稿 L1 第一题')
    await click('本次已核对，继续')
    await visible('预览答案卷')
    await shot('paper', '.composition-paper')
    mark('UI exact composition confirmed and saved')
    if (process.argv[7] === '--c1b') {
      const { run } = await import('./c1b.mjs')
      return run({call, proof, deny, click, press, check, visible, shot, inventory, root, restart, sha256,
        records, zeroId, good, settings, pins, outputDir, registered, path, save, doc})
    }
    await click('试题检索')
    await check('!!document.querySelector("[aria-label=题干关键词]:enabled")?.offsetWidth')
    await input('[aria-label=题干关键词]', '平方')
    await click('搜索试题')
    await check('document.querySelectorAll("[data-search-question-id]").length===1')
    await press('[data-search-question-id="' + r.question_id + '"]:enabled')
    await visible('材料完整性未核实')
    await click('展开答案')
    await check('document.querySelector("#search-preview-answer")?.innerText.trim()==="B"')
    await shot('search', '.review-status')
    mark('UI search and explicit reveal PASS')
    await click('我的收藏')
    await visible('材料完整性未核实')
    await shot('favorite', '[data-favorite-id=circle]')
    await click('精确分值编辑')
    await check('!!document.querySelector("[aria-label=精确题型]")')
    await input('[aria-label="试题 ID"]', r.question_id)
    await click('读取精确编辑')
    await check('document.querySelector("[aria-label=精确题型]")?.value==="单选"')
    const changed = get('C01')
    swap(changed)
    await edit(changed.stem)
    await visible('标签下内容发生交换')
    await press('.context-tools summary')
    await visible('五乘五等于二十五')
    await shot('swap', '.context-tools')
    await click('保存精确修订')
    await visible('已保存精确修订')
    await click('知识库')
    await press('[data-knowledge-id=study-math]')
    await click('基于此版编辑个人版')
    await click('保存个人修订')
    await visible('无可靠依据或取消')
    await shot('gate', '.context-dialog h2')
    await click('无可靠依据或取消')
    await visible('材料完整性未核实，已取消操作')
    assert.equal((await L('read', { id: 'lesson-0' })).revision, initial.revision)
    await click('保存个人修订')
    await visible('无可靠依据或取消')
    await evaluate(
      'document.querySelectorAll(".context-dialog input[type=checkbox]").forEach(x=>x.click())',
    )
    await input('.context-dialog input[name=reference]', 'C1 合成种子固定示例 1 至 3')
    await click('本次已核对，继续')
    await check('!document.querySelector(".lessons .ProseMirror")')
    const savedLesson = await L('read', { id: 'lesson-0' })
    assert.notEqual(savedLesson.revision, initial.revision)
    assert.deepEqual(
      savedLesson.body.blocks.filter((b) => b.kind === 'example'),
      pins,
    )
    await restart()
    assert.deepEqual(await L('read', { id: 'lesson-0' }), savedLesson)
    assert.deepEqual(await call('read_exact_composition', { id: fixed.header.id }), fixed)
    assert.deepEqual(await call('public_original', { questionId: 'circle' }), legacy)
    await status()
    for (const x of Object.values(records))
      assert.deepEqual(await call('read_exact_revision', { revisionId: x.id }), x)
    const body=structuredClone(savedLesson.body)
    const example=body.blocks.find(b=>b.kind==='example')
    example.question='circle'
    example.pinned=current.id
    const token=crypto.randomUUID()
    await L('start',{id:'lesson-0',token,base:savedLesson.revision,expected:savedLesson.revision,scope:'user',body})
    const ids=body.blocks.filter(b=>b.kind==='example').map(b=>b.pinned)
    await deny('lesson',{request:{op:'commit',token,seq:1}},/未核实/)
    await L('commit',{token,seq:1,confirmation:await proof(ids,'lesson/'+token+'/1')})
    assert.deepEqual((await L('read',{id:'lesson-0'})).body,body)
    mark('IPC L1 pinned lesson requires proof and saves')
    const after = await inventory('after')
    console.log('after sequence', await counters())
    assert.deepEqual(
      Object.keys(original).filter((k) => !k.includes('/')),
      Object.keys(after).filter((k) => !k.includes('/')),
    )
    for (const [table, initial] of Object.entries(original)) {
      if (table.includes('/')) {
        assert.deepEqual(initial, after[table])
        continue
      }
      if (table === 'sqlite_sequence') continue
      const next = new Map(after[table].rows)
      for (const [k, h] of initial.rows) assert.equal(next.get(k), h, table)
    }
    const changedTables = []
    for (const [name, v] of Object.entries(before)) {
      if (name.includes('/')) {
        assert.deepEqual(after[name], v)
        continue
      }
      if (JSON.stringify(v) !== JSON.stringify(after[name])) changedTables.push(name)
      if (name === 'sqlite_sequence') continue
      const rows = new Map(after[name].rows)
      for (const [k, h] of v.rows) assert.equal(rows.get(k), h, name)
    }
    const expected =
      'question question_part paper question_occurrence question_revision sqlite_sequence composition composition_item revision_search_text paper_user_metadata attachment revision_attachment paper_file paper_region edit_draft lesson_revision lesson_seal lesson_head lesson_choice lesson_image lesson_example lesson_link lesson_draft lesson_draft_image'.split(
        ' ',
      )
    console.log('changed', changedTables.join(','))
    assert.deepEqual(changedTables.sort(), expected.sort())
    const changes = Object.keys(original).filter(
      (k) => JSON.stringify(original[k]) !== JSON.stringify(before[k]),
    )
    console.log('preparation', changes.join(','))
    assert.deepEqual(changes.sort(), [
      'edit_draft',
      'favorite_collection',
      'favorite_member',
      'favorite_target',
    ])
    const resources = Object.keys(after).filter((k) => k.includes('/'))
    assert.equal(resources.length, 8)
    for (const path of resources.filter((k) => !before[k])) {
      const candidates = [
        'tests/C04.pdf',
        'tests/C05.pdf',
        ...['C10', 'C11', 'C14'].map((x) => 'output/final002c0/' + x + '.png'),
      ]
      const source = candidates.find((x) => sha256(x) === after[path].sha256)
      assert.ok(source)
      assert.equal(after[path].bytes, readFileSync(source).length)
    }
    console.log('tables', Object.keys(after).length - resources.length, 'resources', resources.length)
    assert.deepEqual(
      (await call('list_drafts')).map((x) => x.id),
      [oldDraft.token.id],
    )
    mark(
      'PASS restart fixed history / pinned lesson / favorite / old rows / resources / integrity / foreign keys',
    )
  }
}
