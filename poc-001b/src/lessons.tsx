import { confirmContext } from './context-check'
import { useLayoutEffect, useRef, useState } from 'react'
import { describeError } from './sqlite-api'
import type { KnowledgePoint } from './knowledge-api'
import type { DraftProtection } from './use-autosave'
import {
  Article,
  Blocks,
  Practice,
  lesson,
  uuid,
  rich,
  prepare,
  type Body,
  type Reading,
  type Version,
  type Draft,
  type Audit,
  type Scope,
} from './lesson-content'
import './lessons.css'

export type Guard = (dirty: boolean, busy: boolean, draft?: DraftProtection) => void
type Props = {
  subject: string
  node?: string
  points: KnowledgePoint[]
  pick: (p: KnowledgePoint) => void
  report: Guard
  lock: (b: boolean) => void
}
type Pending = Pick<Draft, 'id' | 'seq' | 'token'> & {
  node: string
  title: string
  status: 'ready' | 'conflict' | 'repair' | 'blocked'
  reason: string
}
type Repair = { source: Draft; candidate: Body; missing: string[]; baseUnavailable: boolean }
type Valid = () => boolean
type Bin = {
  id: string
  title: string
  subject: string
  topic: string
  operation: string
  removed: string
  restored: string | null
  reason: string | null
}
const label = (s: Scope) => (s === 'user' ? '个人版' : '公共版')
const auditName = (k: Audit['kind']) => (k === 'human' ? '人工审核' : '自动检查')
const verdict = (v: string) => ({ pass: '通过', fail: '未通过', expired: '已过期', disputed: '有争议' })[v]
const historyOf = (id: string) => lesson<Version[]>('history', { id })
const head = (list: Version[]) => list.find((x) => x.scope === 'user')?.revision ?? null

function Editor({
  initial,
  points,
  subject,
  report,
  done,
}: { initial: Draft; done: (id?: string) => Promise<void> } & Pick<Props, 'points' | 'subject' | 'report'>) {
  const [body, set] = useState(initial.body),
    [error, fail] = useState(''),
    [status, statusOf] = useState('草稿已保存')
  const [busy, wait] = useState(false),
    [upload, importing] = useState(false),
    [cancel, ask] = useState(false)
  const session = useRef(initial),
    latest = useRef(body),
    queue = useRef(Promise.resolve()),
    timer = useRef<number | undefined>(undefined),
    deadline = useRef<number | undefined>(undefined)
  function clear() {
    clearTimeout(timer.current)
    clearTimeout(deadline.current)
    deadline.current = undefined
  }
  function enqueue(job: () => Promise<void>) {
    const result = queue.current.then(job)
    queue.current = result.catch(() => {})
    return result
  }
  function flush() {
    clear()
    return enqueue(async () => {
      const value = latest.current,
        d = session.current
      if (value === d.body) return
      const saved = await lesson<Draft>('save', { token: d.token, seq: d.seq + 1, body: prepare(value) })
      session.current = { ...saved, body: value }
      if (value === latest.current) statusOf(saved.conflict ? '版本冲突，原稿已保留' : '草稿已保存')
    })
  }
  function discard() {
    clear()
    return enqueue(async () => {
      const { token, seq } = session.current
      await lesson('close', { token, seq })
    })
  }
  function change(b: Body) {
    set(b)
    latest.current = b
    fail('')
    statusOf('等待保存草稿')
    const save = () =>
      void flush().catch((e) => {
        statusOf('草稿保存失败')
        fail(describeError(e))
      })
    clearTimeout(timer.current)
    timer.current = window.setTimeout(save, 650)
    deadline.current ??= window.setTimeout(save, 10000)
  }
  useLayoutEffect(() => {
    report(true, busy || upload, { flush, discard })
  })
  useLayoutEffect(
    () => () => {
      clear()
      report(false, false)
    },
    [report],
  )
  async function finish(mode: 'keep' | 'discard' | 'commit') {
    wait(true)
    fail('')
    try {
      if (mode === 'discard') await discard()
      else {
        if (mode === 'commit') prepare(body, true)
        await flush()
        if (mode === 'commit') {
          const { token, seq } = session.current
          const ids = body.blocks.flatMap(b => b.kind === 'example' ? [b.pinned] : [])
          const confirmation = ids.length ? await confirmContext(ids, `lesson/${token}/${seq}`) : undefined
          await lesson('commit', { token, seq, confirmation })
        }
      }
      await done(mode === 'commit' ? initial.id : undefined)
    } catch (e) {
      fail(describeError(e))
    } finally {
      wait(false)
    }
  }
  return (
    <fieldset disabled={busy || upload}>
      <legend>
        编辑个人版 · 派生自 #{initial.base ?? '新建'} · 个人基线 #{initial.expected ?? '无'}
      </legend>
      <p role="status">{status}</p>
      <Blocks {...{ body, change, points, subject, fail, importing }} />
      {error && <p role="alert">{error}</p>}
      <div className="actions">
        <button className="primary" onClick={() => finish('commit')}>
          保存个人修订
        </button>
        <button onClick={() => finish('keep')}>保留草稿</button>
        {cancel ? (
          <>
            <button onClick={() => ask(false)}>继续编辑</button>
            <button onClick={() => finish('discard')}>
              {initial.base ? '确认放弃草稿' : '放弃本次创建'}
            </button>
          </>
        ) : (
          <button onClick={() => ask(true)}>取消编辑</button>
        )}
      </div>
    </fieldset>
  )
}

function Reviews({ reading, save }: { reading: Reading; save: (args: object) => void }) {
  const today = new Date().toISOString().slice(0, 10)
  return (
    <details>
      <summary>审核历史与追加 · 修订 #{reading.revision}</summary>
      {reading.reviews.map((r) => (
        <p key={r.id}>
          #{r.id} {auditName(r.kind)} · {r.reviewer} · {r.date} · {verdict(r.verdict)} · 有效至{' '}
          {r.expires ?? '长期'}
          <br />
          {r.evidence}
        </p>
      ))}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          const f = Object.fromEntries(new FormData(e.currentTarget))
          save({
            ...f,
            revision: reading.revision,
            expires: f.expires || null,
            previous: reading.effective.find((r) => r.kind === f.kind)?.id ?? null,
          })
        }}
      >
        <select name="kind">
          <option value="human">人工审核</option>
          <option value="auto">自动检查记录</option>
        </select>
        <input name="reviewer" required placeholder="审核人或工具" />
        <label>
          审核日期
          <input type="date" name="date" required max={today} defaultValue={today} />
        </label>
        <input name="evidence" required placeholder="审核依据" />
        <select name="verdict">
          <option value="disputed">有争议</option>
          <option value="pass">通过</option>
          <option value="fail">未通过</option>
        </select>
        <label>
          有效至
          <input type="date" name="expires" />
        </label>
        <button>追加记录</button>
      </form>
    </details>
  )
}

export function Lessons({ subject, node, points, pick, report, lock }: Props) {
  const [items, list] = useState<Version[][]>([]),
    [ids, index] = useState<string[]>([]),
    [id, select] = useState('')
  const [reading, read] = useState<Reading>(),
    [drafts, pending] = useState<Pending[]>([]),
    [trash, bin] = useState<Bin[]>([])
  const [editing, edit] = useState<Draft>(),
    [conflict, compare] = useState<Draft>(),
    [practice, show] = useState(false)
  const [error, fail] = useState(''),
    [busy, wait] = useState(false)
  const versions = items[ids.indexOf(id)] ?? []
  const current = versions.find((v) => v.revision === reading?.revision)
  const generation = useRef(0)
  const [repair, preview] = useState<Repair>()
  const [loading, setLoading] = useState(false)
  async function run(task: (valid: Valid) => Promise<void>, navigation = false) {
    const ticket = ++generation.current
    const valid = () => generation.current === ticket
    wait(!navigation)
    setLoading(navigation)
    fail('')
    try {
      await task(valid)
    } catch (e) {
      if (valid()) fail(describeError(e))
    } finally {
      if (valid()) {
        wait(false)
        setLoading(false)
      }
    }
  }
  async function open(
    valid: Valid,
    key: string,
    revision?: number,
    history = items[ids.indexOf(key)],
    scope?: Scope,
  ) {
    if (!valid()) return
    select(key)
    read(undefined)
    preview(undefined)
    compare(undefined)
    if (!key) return
    if (scope) {
      await lesson('choose', { id: key, scope })
      if (!valid()) return
    }
    const result = await lesson<Reading>('read', { id: key, revision, scope })
    if (!valid()) return
    if (
      !history?.some((v) => v.revision === result.revision && (!scope || scope === v.scope)) ||
      (revision !== undefined && result.revision !== revision)
    )
      throw Error('讲解版本已变化，请重新选择知识点')
    read(result)
  }
  async function refresh(valid: Valid, key?: string) {
    read(undefined)
    select('')
    preview(undefined)
    compare(undefined)
    const keys = node ? await lesson<string[]>('list', { node }) : []
    if (!valid()) return
    const [all, tokens] = await Promise.all([Promise.all(keys.map(historyOf)), lesson<string[]>('drafts')])
    if (!valid()) return
    const records = await Promise.all(tokens.map((token) => lesson<Pending>('diagnose', { token })))
    if (!valid()) return
    index(keys)
    list(all)
    pending(records)
    const next = key && keys.includes(key) ? key : (keys[0] ?? '')
    await open(valid, next, undefined, all[keys.indexOf(next)])
  }
  useLayoutEffect(() => {
    index([])
    list([])
    pending([])
    void run((v) => refresh(v))
    return () => {
      generation.current++
    }
  }, [node, subject])
  function enter(d: Draft) {
    lock(true)
    edit(d)
    compare(undefined)
    preview(undefined)
  }
  async function start(valid: Valid, source?: Body, copy?: Repair) {
    const fresh = !source
    if (!node || !valid() || (!fresh && !copy && (!current || !reading || !ids.includes(id))))
      throw Error('请重新选择讲解')
    const key = copy?.source.id ?? (fresh ? uuid() : id)
    const base = copy ? copy.source.base : fresh ? null : reading!.revision
    const expected = copy ? copy.source.expected : fresh ? null : head(versions)
    const token = uuid()
    const d = await lesson<Draft>('start', {
      scope: 'user',
      token,
      id: key,
      at: node,
      repair: copy && { token: copy.source.token, seq: copy.source.seq },
      node: fresh ? node : undefined,
      expected,
      base,
      body: source ?? { format: 1, title: '', images: [], blocks: [rich()] },
    })
    if (!valid()) return
    if (d.id !== key || d.token !== token || d.expected !== expected || d.base !== base || d.conflict)
      throw Error('编辑基线不一致')
    enter(d)
  }
  async function recover(valid: Valid, record: Pending) {
    const d = await lesson<Draft>('recover', { token: record.token })
    if (!valid()) return
    if (record.node !== node || record.id !== d.id || d.seq !== record.seq || d.token !== record.token)
      throw Error('草稿已变化')
    if (!d.conflict) {
      enter(d)
      return
    }
    const updated = await historyOf(d.id)
    if (!valid()) return
    list(items.map((vs, i) => (ids[i] === d.id ? updated : vs)))
    await open(valid, d.id, head(updated) ?? undefined, updated)
    if (valid()) compare(d)
  }
  async function loadBin(valid: Valid) {
    const result = await lesson<Bin[]>('trash')
    if (valid()) bin(result)
  }
  async function mutate(valid: Valid, op: string, args: object, key = id) {
    await lesson(op, args)
    if (valid() && op !== 'position') await loadBin(valid)
    if (valid()) await refresh(valid, key)
  }
  const title = (i: number) => items[i].find((v) => v.scope === 'user')?.title ?? items[i][0]?.title
  if (editing)
    return (
      <div className="panel lessons">
        <Editor
          {...{ initial: editing, points, subject, report }}
          done={async (key) => {
            edit(undefined)
            lock(false)
            await run((v) => refresh(v, key))
          }}
        />
      </div>
    )
  return (
    <fieldset className="panel lessons" disabled={busy}>
      <legend>知识点讲解{node && ' · ' + points.find((p) => p.id === node)?.title}</legend>
      {node && (
        <>
          <div className="actions">
            <button disabled={loading} onClick={() => run((v) => start(v))}>
              新建讲解
            </button>
            <button onClick={() => show(true)}>关联练习</button>
          </div>
          {!busy && !ids.length && <p>本知识点暂无讲解，可查看关联练习。</p>}
          {ids.map((k, i) => (
            <button key={k} aria-pressed={k === id} onClick={() => run((v) => open(v, k), true)}>
              {title(i)}
            </button>
          ))}
        </>
      )}
      {loading && <p role="status">正在读取讲解…</p>}
      <fieldset disabled={loading}>
        {drafts
          .filter((d) => d.node === node || d.status === 'blocked')
          .map((d) => (
            <div key={d.token}>
              草稿 · {d.title || '未命名'} ·{' '}
              {
                {
                  ready: '可继续编辑',
                  conflict: '版本冲突',
                  repair: '需要修复依赖',
                  blocked: '暂时无法恢复',
                }[d.status]
              }{' '}
              {d.reason}
              {d.node === node && d.status === 'repair' && (
                <button
                  onClick={() =>
                    run(async (valid) => {
                      const result = await lesson<Repair>('repair_preview', { token: d.token })
                      if (!valid()) return
                      if (result.source.id !== d.id || result.source.seq !== d.seq) throw Error('草稿已变化')
                      preview(result)
                    })
                  }
                >
                  查看并修复草稿
                </button>
              )}
              {d.node === node && ['ready', 'conflict'].includes(d.status) && (
                <button onClick={() => run((v) => recover(v, d))}>
                  {d.status === 'conflict' ? '对照冲突' : '恢复草稿'}
                </button>
              )}
              <details>
                <summary>放弃此草稿</summary>
                <button onClick={() => run((v) => mutate(v, 'close', { token: d.token, seq: d.seq }))}>
                  确认放弃此稿
                </button>
              </details>
            </div>
          ))}
        {repair && (
          <section>
            <h3>修复预览 · 原稿保留</h3>
            <Article body={repair.source.body} points={points} />
            {repair.baseUnavailable && <p>历史基线已封存，部分依赖当前不可用。仅校验新正文的可用性。</p>}
            <p>未解决依赖 · {repair.missing.length} 项</p>
            <ul>
              {repair.missing.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
            {repair.source.conflict ? (
              <p>版本冲突，无法直接派生。请先恢复依赖并对照版本。</p>
            ) : (
              <button
                disabled={!repair.missing.length}
                onClick={() => run((v) => start(v, repair.candidate, repair))}
              >
                移除以上依赖并编辑副本
              </button>
            )}
            <button onClick={() => preview(undefined)}>取消修复</button>
          </section>
        )}
      </fieldset>
      {error && <p role="alert">读取或操作失败，请检查固定例题、图片和知识点状态。{error}</p>}
      {conflict && (
        <section>
          <h3>版本冲突 · 原草稿（保留）</h3>
          <Article body={conflict.body} points={points} />
          <button onClick={() => run((v) => start(v, conflict.body))}>以当前版本为基线转入新会话</button>
          <button onClick={() => compare(undefined)}>取消并保留原稿</button>
          <h3>当前个人版</h3>
        </section>
      )}
      {versions.length > 0 && !conflict && (
        <div className="actions">
          {(['public', 'user'] as const)
            .filter((scope) => versions.some((v) => v.scope === scope))
            .map((scope) => (
              <button key={scope} onClick={() => run((v) => open(v, id, undefined, versions, scope), true)}>
                {label(scope)}
              </button>
            ))}
          <select
            aria-label="历史修订"
            value={current?.revision ?? ''}
            onChange={(e) => run((v) => open(v, id, Number(e.target.value)), true)}
          >
            {!current && (
              <option value="" disabled>
                选择修订
              </option>
            )}
            {versions.map((v) => (
              <option key={v.revision} value={v.revision}>
                {label(v.scope)} #{v.revision} · {v.title}
              </option>
            ))}
          </select>
          {reading && current && (
            <button onClick={() => run((v) => start(v, reading.body))}>基于此版编辑个人版</button>
          )}
        </div>
      )}
      {reading && (
        <div key={reading.revision}>
          <p>
            修订 #{reading.revision} ·{' '}
            {reading.effective.map((a) => auditName(a.kind) + ' ' + verdict(a.status)).join(' · ') ||
              '暂无审核'}
          </p>
          <Article body={reading.body} points={points} jump={conflict ? undefined : pick} />
          {!conflict && (
            <Reviews
              reading={reading}
              save={(args) =>
                run(async (v) => {
                  await lesson('review', args)
                  await open(v, id, reading.revision)
                })
              }
            />
          )}
        </div>
      )}
      {id && !loading && !conflict && (
        <details>
          <summary>管理讲解</summary>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              const position = Number(new FormData(e.currentTarget).get('position'))
              void run((v) => mutate(v, 'position', { id, position }))
            }}
          >
            <input
              name="position"
              type="number"
              min="-2147483648"
              max="2147483647"
              required
              placeholder="排序值，越小越靠前"
            />
            <button>设置排序</button>
          </form>
          <button onClick={() => run((v) => mutate(v, 'remove', { id, operation: uuid() }))}>
            回收本篇讲解
          </button>
        </details>
      )}
      <details
        onToggle={(e) => {
          if (e.currentTarget.open && !loading && !busy) void run(loadBin)
        }}
      >
        <summary>讲解回收站</summary>
        {!trash.length && '暂无记录'}
        {trash.map((x) => (
          <p key={x.operation}>
            {x.subject} / {x.topic} · {x.title || '未命名'} · {x.removed} UTC ·{' '}
            {x.restored
              ? '已恢复 ' + x.restored
              : x.reason || (
                  <button onClick={() => run((v) => mutate(v, 'restore', { operation: x.operation }, x.id))}>
                    恢复讲解
                  </button>
                )}
          </p>
        ))}
      </details>
      {practice && <Practice subject={subject} node={node} close={() => show(false)} />}
    </fieldset>
  )
}
