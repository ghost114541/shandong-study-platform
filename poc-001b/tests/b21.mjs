import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { randomUUID, createHash } from 'node:crypto'
import { renameSync, existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'

export async function regression({
  evaluate,
  check,
  click,
  press,
  topic,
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
  restore,
  home,
  chooseFile,
  outputDir,
}) {
  const node = 'study-math',
    id = 'lesson-0',
    other = 'lesson-1'
  const initial = await L('read', { id })
  const pins = initial.body.blocks.filter((b) => b.kind === 'example')
  const [pub, user, old] = (await L('history', { id: other })).map((x) => x.revision)
  const article = (t) =>
    check('document.querySelector(".lessons article h2")?.textContent===' + JSON.stringify(t))
  const selected = (r) => check('document.querySelector("[aria-label=历史修订]")?.value==="' + r + '"')
  const deny = async (request) => assert.ok((await invoke('lesson', { request })).error)
  const commit = ({ token, seq }) => L('commit', { token, seq })
  const reload = async () => {
    await click('英语')
    await topic('english')
    await click('数学')
    await topic('math')
  }
  // Hold the real result immediately before its Tauri callback. Never alter the response.
  const hold = (predicate) =>
    evaluate(`(()=>{
const m=window.__TAURI_INTERNALS__.callbacks
window.releaseHeld=null
m.get=function(id){
 const fn=Map.prototype.get.call(m,id)
 return fn && (data=>{
 if((${predicate})){delete m.get;window.releaseHeld=()=>fn(data)}
 else fn(data)
 })
}
})()`)
  const held = () => check("typeof window.releaseHeld==='function'")
  const release = async () => {
    await evaluate('window.releaseHeld();window.releaseHeld=null')
    await delay(350)
  }
  await article(initial.body.title)
  await hold("Array.isArray(data)&&data.includes('lesson-2')")
  await click('物理')
  await press('[data-knowledge-id=study-physics]')
  await held()
  await click('数学')
  await topic('math')
  await article(initial.body.title)
  await release()
  await article(initial.body.title)
  assert.equal(await evaluate("document.querySelector('.lessons').innerText.includes('伏安法')"), false)
  mark('T01 PASS physics list after math')
  const second = '平移与顶点'
  await hold('data?.body && data.revision===' + user)
  await click(second)
  await held()
  await click(initial.body.title)
  await selected(initial.revision)
  await release()
  await article(initial.body.title)
  await selected(initial.revision)
  mark('T02 PASS late second article')
  await click(second)
  await selected(user)
  await hold('data?.body && data.revision===' + pub)
  await click('公共版')
  await held()
  await click('个人版')
  await selected(user)
  await release()
  await selected(user)
  await visible('我的顶点笔记')
  await hold('data?.body && data.revision===' + user)
  await click('个人版')
  await held()
  await input('[aria-label=历史修订]', String(old))
  await selected(old)
  await release()
  await selected(old)
  assert.equal(
    await evaluate("document.querySelector('.lessons article').innerText.includes('我的顶点笔记')"),
    false,
  )
  mark('T03 PASS public -> personal -> historical')
  const asset = initial.body.images[0].slice(7)
  assert.match(asset, /^[a-f0-9]{64}$/)
  const pic = join(await root(), 'attachments', asset.slice(0, 2), asset)
  const missing = async (fn) => {
    assert.equal(sha256(pic), asset)
    assert.ok(!existsSync(pic + '.held'))
    renameSync(pic, pic + '.held')
    try {
      await fn()
    } finally {
      renameSync(pic + '.held', pic)
    }
  }
  await missing(async () => {
    await hold('data?.kind && data?.message')
    await click(initial.body.title)
    await held()
    await click(second)
    await selected(user)
    await release()
    await selected(user)
    assert.equal(await evaluate("document.querySelector('.lessons [role=alert]')===null"), true)
  })
  mark('T04 PASS actual missing file rejection released late')
  await input('[aria-label=历史修订]', String(old))
  await selected(old)
  await click('基于此版编辑个人版')
  await visible('编辑个人版 · 派生自')
  const [token] = await L('drafts')
  const edit = await L('recover', { token })
  assert.deepEqual(
    [edit.id, edit.base, edit.expected, edit.body],
    [other, old, user, (await L('read', { id: other, revision: old })).body],
  )
  assert.equal((await L('diagnose', { token })).node, node)
  await click('取消编辑')
  await click('确认放弃草稿')
  await article(initial.body.title)
  await deny({
    op: 'start',
    id: other,
    at: 'study-physics',
    base: old,
    expected: user,
    scope: 'user',
    token: randomUUID(),
    body: edit.body,
  })
  mark('T05 PASS historical edit + wrong node rejected')

  // Mount the production Question source in a second root for prop transitions absent in the normal UI.
  const bundle = await build({
    stdin: {
      resolveDir: process.cwd(),
      loader: 'tsx',
      contents: `
import {createRoot} from 'react-dom/client'
import {flushSync} from 'react-dom'
import {Question} from './src/lesson-content'
const box=document.createElement('section')
box.id='probe'
document.body.appendChild(box)
const root=createRoot(box)
window.testQuestion=(props)=>{flushSync(()=>root.render(<Question {...props}/>));return box.textContent}
window.dropProbe=()=>{root.unmount();box.remove()}
`,
    },
    jsx: 'automatic',
    bundle: true,
    write: false,
    minify: true,
    define: { 'process.env.NODE_ENV': '"production"' },
    loader: { '.css': 'empty', '.svg': 'dataurl' },
  })
  await evaluate('setTimeout(()=>{' + bundle.outputFiles[0].text + '\n},0);true')
  await check("typeof testQuestion==='function'")
  const render = (question, revision) =>
    evaluate('testQuestion(' + JSON.stringify({ question, revision }) + ')')
  const probe = () => evaluate("document.querySelector('#probe').textContent")
  const loaded = (v) => check(`!!document.querySelector('#probe > [data-question-version="${v}"]')`)
  for (const pinned of [true, false]) {
    for (const [i, p] of pins.entries()) {
      assert.equal(await render(p.question, pinned ? p.pinned : undefined), '正在读取试题…')
      await loaded(i + 1)
      console.log(pinned ? 'fixed' : 'current', i + 1, (await probe()).slice(0, 58))
    }
    mark(pinned ? 'T06 PASS fixed v1 v2 v3' : 'T07 PASS current v1 v2 v3')
  }
  await hold('data?.revision?.id===' + pins[0].pinned)
  await render(pins[0].question, pins[0].pinned)
  await held()
  await render(pins[1].question, pins[1].pinned)
  await loaded(2)
  const text = await probe()
  await release()
  assert.equal(await probe(), text)
  for (const [q, r] of [
    ['absent', undefined],
    [pins[0].question, pins[1].pinned],
    ['table', 0],
    ['table', 99999999],
  ]) {
    await render('table', pins[1].pinned)
    await loaded(2)
    assert.equal(await render(q, r), '正在读取试题…')
    await check("!!document.querySelector('#probe > p[role=alert]')")
    assert.match(await probe(), /^试题读取失败/)
    assert.equal(
      await evaluate(
        "document.querySelector('#probe').childElementCount===1 && !document.querySelector('#probe details,#probe small')",
      ),
      true,
    )
  }

  mark('T08 PASS stale success, current missing, foreign, zero and absent pins')
  const doc = (text) => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] })
  const table = pins.find((p) => p.question === 'table')
  const original = (await call('read_revision', { revisionId: table.pinned })).revision
  const update = (expectedCurrent, label) =>
    call('save_user_revision', {
      questionId: 'table',
      expectedCurrent,
      contentJson: JSON.stringify({
        ...original.content,
        stem: { type: 'doc', content: [...doc(label + '题干').content, ...original.content.stem.content] },
        answer: doc(label + '答案'),
        analysis: doc(label + '解析'),
      }),
    })
  const fixed = await update(table.pinned, '旧版')
  const fixedBody = {
    format: 1,
    title: '定版对照',
    images: [],
    blocks: [
      { kind: 'rich', key: 'intro', doc: doc('对照表格') },
      { ...table, pinned: fixed.id },
    ],
  }
  const fixedId = 'pinned-demo'
  await commit(await L('start', { id: fixedId, node, scope: 'user', token: randomUUID(), body: fixedBody }))
  const latest = await update(fixed.id, '新版')
  for (const [r, word] of [
    [fixed.id, '旧版'],
    [latest.id, '新版'],
    [fixed.id, '旧版'],
    [undefined, '新版'],
  ]) {
    assert.equal(await render('table', r), '正在读取试题…')
    await loaded(2)
    assert.ok((await probe()).includes(word + '解析'))
  }
  await evaluate('dropProbe()')
  await reload()
  await click(fixedBody.title)
  await article(fixedBody.title)
  const outer = '.lessons article aside > [data-question-version]'
  const nested = outer + ' > details > [data-question-version]'
  const answers = async (sel, label, rev, exclude) => {
    await press(sel + ' > details:first-of-type > summary')
    const content = await evaluate(
      `(()=>{const q=document.querySelector('${sel}');return [...q.children].filter(x=>x!==q.lastElementChild||x===q.querySelector('details')).map(x=>x.innerText).join(' ')})()`,
    )
    for (const word of ['题干', '答案', '解析']) assert.ok(content.includes(label + word), content)
    assert.ok(content.includes('#' + rev) && !content.includes(exclude), content)
    console.log(label, rev, content.match(/(?:旧版|新版)(?:题干|答案|解析)/g))
  }
  await answers(outer, '旧版', fixed.id, '新版')
  mark('T09 PASS old stem answer analysis')
  await press(outer + ' > details:last-of-type > summary')
  await answers(nested, '新版', latest.id, '旧版')
  await shot('pins', outer)
  mark('T10 PASS current stem answer analysis')
  const draft = await L('start', {
    id,
    scope: 'user',
    token: randomUUID(),
    base: initial.revision,
    body: { ...initial.body, title: '保全原稿' },
  })
  const preview = () => L('repair_preview', { token: draft.token })
  await L('review', {
    revision: initial.revision,
    kind: 'human',
    reviewer: '合成校对员',
    date: '2025-01-02',
    verdict: 'pass',
    evidence: '合成基线',
  })
  const baseline = await L('read', { id })
  assert.equal(baseline.reviews.length, 1)
  const hide = async (kind, key) => {
    await call('trash_resource', { kind, id: key, operation: randomUUID() })
    const item = (await call('list_trash')).find((x) => x.target_id === key && x.resource_type === kind)
    assert.ok(item)
    return () => call('restore_trash', { id: item.id })
  }
  const restoreQuestion = await hide('question', 'table')
  let result, loser
  try {
    const restorePoint = await hide('knowledge', 'sub')
    try {
      const before = await inventory('before')
      await missing(async () => {
        await reload()
        await click('查看并修复草稿')
        await visible('未解决依赖 · 3 项')
        await visible('历史基线已封存')
        const plan = await preview()
        assert.deepEqual(plan.source, draft)
        assert.equal(plan.baseUnavailable, true)
        const { candidate } = plan
        assert.deepEqual(candidate.images, [])
        const wanted = structuredClone(draft.body)
        wanted.images = []
        wanted.blocks[0].doc.content = wanted.blocks[0].doc.content.filter((n) => n.type !== 'image')
        wanted.blocks = wanted.blocks.filter((b) => b.question !== 'table' && b.target !== 'sub')
        assert.deepEqual(candidate, wanted)
        for (const name of ['图片 ' + initial.body.images[0], '例题 table', '知识点 sub']) await visible(name)
        await shot('repair', '.lessons fieldset h3')
        await click('取消修复')
        await check("!document.querySelector('.lessons fieldset h3')")
        assert.deepEqual(await preview(), plan)
        mark('T15 PASS cancel unchanged')
        const fork = {
          op: 'start',
          at: node,
          id,
          scope: 'user',
          base: draft.base,
          repair: { token: draft.token, seq: draft.seq },
          body: candidate,
        }
        for (const override of [
          { body: draft.body },
          { body: { ...candidate, title: '改写' } },
          { repair: { token: draft.token, seq: 2 } },
          { base: old },
          { at: 'study-physics' },
        ]) {
          await deny({ ...fork, ...override, token: randomUUID() })
        }
        assert.deepEqual(await preview(), plan)
        assert.deepEqual(await L('drafts'), [draft.token])
        mark('T16 PASS invalid repair x5 original retained')
        loser = await L('start', { ...fork, token: randomUUID() })
        assert.deepEqual((await L('recover', { token: loser.token })).body, candidate)
        await deny({ op: 'read', id, revision: draft.base })
        await deny({ op: 'recover', token: draft.token })
        mark('T14 PASS sealed baseline unavailable, candidate recoverable')
        const invalidPin = structuredClone(candidate)
        invalidPin.blocks.find((b) => b.kind === 'example').pinned = table.pinned
        for (const b of [
          invalidPin,
          draft.body,
          { ...candidate, format: 2 },
          { ...candidate, images: draft.body.images },
        ]) {
          await deny({ op: 'save', token: loser.token, seq: 2, body: b })
        }
        await click('查看并修复草稿')
        await visible('未解决依赖 · 3 项')
        await click('移除以上依赖并编辑副本')
        await visible('编辑个人版 · 派生自')
        await delay(700)
        await input('.lessons fieldset label input', '修复结果')
        await delay(1100)
        await visible('草稿已保存')
        await click('保存个人修订')
        await article('修复结果')
        result = await L('read', { id })
        assert.deepEqual(result.body, { ...candidate, title: '修复结果' })
        assert.deepEqual(result.reviews, [])
        assert.deepEqual(result.effective, [])
        assert.equal((await L('history', { id }))[0].base, draft.base)
        mark('T11 PASS missing image removed')
        mark('T12 PASS unavailable example removed; other pins preserved')
        mark('T13 PASS unavailable link removed')
        const conflict = await invoke('lesson', { request: { op: 'commit', token: loser.token, seq: 1 } })
        assert.equal(conflict.error.kind, 'conflict')
        assert.deepEqual((await preview()).source, { ...draft, conflict: true })
        assert.deepEqual(await L('recover', { token: loser.token }), { ...loser, conflict: true })
        mark('T17 PASS competing commit conflict')
        mark('T18 PASS exact candidate committed without inherited reviews')
      })
      const after = await inventory('after')
      const changed = Object.keys(before)
        .filter((k) => JSON.stringify(before[k]) !== JSON.stringify(after[k]))
        .sort()
      console.log('repair delta', changed)
      const expected = {
        lesson_draft: 2,
        lesson_head: 1,
        lesson_choice: 1,
        lesson_revision: 1,
        lesson_seal: 1,
        lesson_example: 2,
      }
      for (const [key, n] of Object.entries(expected)) {
        assert.equal(after[key].count, before[key].count + n, key)
        for (const row of before[key].rows)
          assert.ok(
            after[key].rows.some((r) => r[0] === row[0] && r[1] === row[1]),
            key,
          )
      }
      assert.deepEqual(changed, [...Object.keys(expected), 'sqlite_sequence'].sort())
      const sequenceHash = (n) =>
        createHash('sha256')
          .update(JSON.stringify({ name: 'lesson_revision', seq: ['integer', String(n)] }))
          .digest('hex')
      const prev = sequenceHash(result.revision - 1),
        next = sequenceHash(result.revision)
      assert.ok(before.sqlite_sequence.rows.some(([key, val]) => key === prev && val === prev))
      assert.deepEqual(
        before.sqlite_sequence.rows.map(([key, val]) => (key === prev ? [next, next] : [key, val])).sort(),
        after.sqlite_sequence.rows,
      )
      console.log('lesson_revision sequence', result.revision - 1, '->', result.revision)
    } finally {
      await restorePoint()
    }
  } finally {
    await restoreQuestion()
  }
  const verify = async () => {
    assert.deepEqual(await L('read', { id }), result)
    assert.deepEqual(await L('read', { id, scope: 'public' }), baseline)
    assert.deepEqual(await L('read', { id, revision: initial.revision }), baseline)
    assert.deepEqual(await L('recover', { token: draft.token }), { ...draft, conflict: true })
    assert.deepEqual(await L('recover', { token: loser.token }), { ...loser, conflict: true })
    assert.deepEqual((await L('read', { id: fixedId })).body, fixedBody)
  }
  await restart()
  await article('修复结果')
  await verify()
  mark('T19 PASS restart new old and both drafts')
  const pre = await inventory('prebackup'),
    archive = resolve(outputDir, 'b21.knowbackup')
  const prior = await root()
  assert.equal((await chooseFile('create_backup', '保存知卷完整备份', archive)).schema_version, 11)
  await restore(archive)
  assert.notEqual(await root(), prior)
  const post = await inventory('restored')
  assert.deepEqual({ ...pre, backup_record: post.backup_record }, post)
  assert.equal(post.backup_record.count, pre.backup_record.count + 1)
  for (const row of pre.backup_record.rows)
    assert.ok(post.backup_record.rows.some((r) => r[0] === row[0] && r[1] === row[1]))
  await verify()
  await home()
  await article('修复结果')
  mark('T20 PASS history public reviews pins drafts resources; backup_record +1')
}
