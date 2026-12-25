import { ContextCheck } from './context-check'
import { useEffect, useRef, useState } from 'react'
import { invoke } from '@tauri-apps/api/core'
import { Content } from './paper'
import { QuestionEditor } from './editor'
import { parseDocument, type RichDocument } from './model'
import { sqlite, describeError } from './sqlite-api'
import { knowledge, defaultFilters, type KnowledgePoint, type SearchPage } from './knowledge-api'

export type Block = { key: string; heading?: string } & (
  | { kind: 'rich'; doc: RichDocument }
  | { kind: 'inline'; stem: RichDocument; answer: RichDocument; analysis: RichDocument }
  | { kind: 'link'; target: string }
  | { kind: 'example'; question: string; pinned: number }
)
export type Body = { title: string; format: 1; blocks: Block[]; images: string[] }
export type Scope = 'user' | 'public'
export type Version = { revision: number; title: string; scope: Scope; seq: number; base: number | null }
export type Audit = {
  kind: 'auto' | 'human'
  id: number
  reviewer: string
  date: string
  expires: string | null
  evidence: string
  verdict: string
  status: string
}
export type Reading = {
  body: Body
  revision: number
  reviews: Audit[]
  effective: Pick<Audit, 'kind' | 'status' | 'id'>[]
}
export type Draft = {
  token: string
  seq: number
  body: Body
  id: string
  expected: number | null
  base: number | null
  conflict: boolean
}
export const lesson = <T = void,>(op: string, args: object = {}) =>
  invoke<T>('lesson', { request: { op, ...args } })
export const uuid = () => crypto.randomUUID()
export const blank = (): RichDocument => ({ type: 'doc', content: [{ type: 'paragraph' }] })
export const rich = (): Block => ({ key: uuid(), kind: 'rich', doc: blank() })
export function prepare(body: Body, final = false) {
  const images = new Set<string>()
  let substance = false
  const check = (doc: RichDocument) => {
    let meaningful = false
    for (const block of parseDocument(doc).content) {
      if (block.type === 'image') {
        if (!block.attrs.src.startsWith('attachment:')) throw Error('仅允许已登记的本地图片')
        images.add(block.attrs.src.slice(11))
      }
      meaningful ||=
        block.type !== 'paragraph' ||
        !!block.content?.some((n) => n.type === 'inlineMath' || (n.type === 'text' && n.text.trim()))
    }
    return meaningful
  }
  for (const b of body.blocks) {
    if (b.kind === 'rich') {
      const ok = check(b.doc)
      substance ||= ok
    }
    if (b.kind === 'inline') {
      for (const doc of [b.stem, b.answer, b.analysis]) {
        const ok = check(doc)
        if (final && !ok) throw Error('请填写例题的题干、答案和解析')
        substance ||= ok
      }
    }
  }
  if (final && (!body.title.trim() || !substance)) throw Error('请填写标题及讲解正文')
  const result = { ...body, images: [...images] }
  const size = (s: string) => new TextEncoder().encode(s).length
  if (
    body.blocks.length > 128 ||
    images.size > 32 ||
    size(body.title) > 512 ||
    body.blocks.some((b) => size(b.heading ?? '') > 512) ||
    size(
      JSON.stringify(result, (_, v) => {
        if (typeof v === 'string' && (/\0/.test(v) || size(v) > 32768)) throw Error('单段文字过长或含空字符')
        return v
      }),
    ) > 1048576
  )
    throw Error('讲解超过限制，请分篇或缩短标题')
  return result
}
type QuestionProps = { revision?: number; question: string }
export function Question(props: QuestionProps) {
  return (
    <QuestionRead
      key={JSON.stringify([props.question, props.revision !== undefined, props.revision])}
      {...props}
    />
  )
}
function QuestionRead({ revision, question }: QuestionProps) {
  const [original, reveal] = useState(false)
  const [data, set] = useState<Awaited<ReturnType<typeof sqlite.mixedRevision>>>()
  const [error, fail] = useState('')
  useEffect(() => {
    let active = true
    if (revision !== undefined && (!Number.isSafeInteger(revision) || revision <= 0)) {
      fail('固定修订不可用')
      return
    }
    void (revision !== undefined ? sqlite.mixedRevision(revision) : sqlite.mixedCurrent(question))
      .then((d) => {
        if (
          !d ||
          (revision !== undefined && (d.revision.question_id !== question || d.revision.id !== revision))
        )
          throw Error('固定修订不可用')
        if (active) set(d)
      })
      .catch((e) => {
        if (active) fail(describeError(e))
      })
    return () => {
      active = false
    }
  }, [revision, question])
  if (error) return <p role="alert">试题读取失败 · {error}</p>
  if (!data) return <p>正在读取试题…</p>
  const r = data.revision,
    c = r.content
  return (
    <div data-question-version={c.schema_version}>
      <small>
        {question} · v{c.schema_version} · 修订 #{r.id}
      </small>
      <ContextCheck revision={r.id}/>
      <Content data={c.stem} />
      {c.parts.map((p) => (
        <Content key={p.id} data={p.prompt} />
      ))}
      <details>
        <summary>查看参考答案与解析</summary>
        {[c, ...c.parts].map((p, i) => (
          <div key={i}>
            {p.answer && <Content data={p.answer} />}
            {p.analysis && <Content data={p.analysis} />}
            {!p.answer && !p.analysis && '暂无答案与解析'}
          </div>
        ))}
      </details>
      {revision && (
        <details onToggle={(e) => reveal(e.currentTarget.open)}>
          <summary>查看原题当前版</summary>
          {original && <Question question={question} />}
        </details>
      )}
    </div>
  )
}
export function Article({
  body,
  points,
  jump,
}: {
  body: Body
  points: KnowledgePoint[]
  jump?: (p: KnowledgePoint) => void
}) {
  return (
    <article>
      <h2>{body.title}</h2>
      {body.blocks.map((b) => {
        const point = b.kind === 'link' ? points.find((p) => p.id === b.target) : null
        return (
          <section key={b.key}>
            {b.heading && <h3>{b.heading}</h3>}
            {b.kind === 'rich' ? (
              <Content data={b.doc} />
            ) : b.kind === 'inline' ? (
              <aside>
                <strong>例题</strong>
                <Content data={b.stem} />
                <details>
                  <summary>展开答案与解析</summary>
                  <Content data={b.answer} />
                  <Content data={b.analysis} />
                </details>
              </aside>
            ) : b.kind === 'example' ? (
              <aside>
                <strong>固定例题</strong>
                <Question revision={b.pinned} question={b.question} />
              </aside>
            ) : (
              <button disabled={!point || !jump} onClick={() => point && jump?.(point)}>
                相关知识点 · {point?.title ?? '不可用'}
              </button>
            )}
          </section>
        )
      })}
    </article>
  )
}

export function Practice({
  subject,
  node,
  add,
  close,
}: {
  subject: string
  node?: string
  add?: (b: Block) => void
  close: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [descendants, scope] = useState(false),
    [page, turn] = useState(0),
    [keyword, query] = useState('')
  const [data, set] = useState<SearchPage>(),
    [error, fail] = useState('')
  useEffect(() => {
    const d = dialog.current!
    const pos = window.scrollY
    d.showModal()
    return () => {
      d.close()
      window.scrollTo(0, pos)
    }
  }, [])
  useEffect(() => {
    let active = true
    set(undefined)
    fail('')
    const t = setTimeout(
      () =>
        void knowledge
          .search(
            { ...defaultFilters({ subjectId: subject, knowledgeId: node ?? '', descendants }), keyword },
            page,
          )
          .then((d) => {
            if (active) set(d)
          })
          .catch((e) => {
            if (active) fail(describeError(e))
          }),
      180,
    )
    return () => {
      active = false
      clearTimeout(t)
    }
  }, [subject, node, descendants, page, keyword])
  return (
    <dialog ref={dialog} onCancel={close}>
      <button onClick={close}>返回讲解</button>
      <h2>{add ? '选择固定修订' : '关联练习'}</h2>
      {node && (
        <label>
          <input
            type="checkbox"
            checked={descendants}
            onChange={(e) => {
              scope(e.target.checked)
              turn(0)
            }}
          />
          {descendants ? '包含下级知识点' : '仅直接关联'}
        </label>
      )}
      <input
        placeholder="检索题干"
        value={keyword}
        onChange={(e) => {
          query(e.target.value)
          turn(0)
        }}
      />
      {error ||
        data?.hits.map((q) => (
          <section key={q.id}>
            <Question question={q.id} revision={q.current_revision_id} />
            {add && (
              <button
                onClick={() => {
                  add({ kind: 'example', key: uuid(), question: q.id, pinned: q.current_revision_id })
                  close()
                }}
              >
                固定修订 #{q.current_revision_id}
              </button>
            )}
          </section>
        ))}
      {data && !data.hits.length && <p>未找到试题</p>}
      <button disabled={!page} onClick={() => turn(page - 1)}>
        上一页
      </button>
      <button disabled={!data?.has_next} onClick={() => turn(page + 1)}>
        下一页
      </button>
    </dialog>
  )
}

export function Blocks({
  body,
  change,
  points,
  subject,
  fail,
  importing,
}: {
  body: Body
  change: (b: Body) => void
  points: KnowledgePoint[]
  subject: string
  fail: (s: string) => void
  importing: (v: boolean) => void
}) {
  const [picker, show] = useState(false)
  const latest = useRef(body)
  latest.current = body
  const blocks = body.blocks
  const update = (blocks: Block[]) => change({ ...body, blocks })
  const append = (b: Block) => update([...blocks, b])
  return (
    <>
      <label>
        讲解标题{' '}
        <input
          value={body.title}
          maxLength={128}
          onChange={(e) => change({ ...body, title: e.target.value })}
        />
      </label>
      {blocks.map((b, i) => {
        function patch(v: object) {
          const current = latest.current
          change({ ...current, blocks: current.blocks.map((x) => (x.key === b.key ? { ...x, ...v } : x)) })
        }
        function move(n: number) {
          const a = [...blocks]
          a.splice(i, 1)
          a.splice(i + n, 0, b)
          update(a)
        }
        function edit(k: string, data: RichDocument, label: string) {
          return (
            <div>
              {label}
              <QuestionEditor
                content={data}
                onChange={(v) => patch({ [k]: v })}
                tables
                externalImages
                onError={fail}
                onImportingChange={importing}
              />
            </div>
          )
        }
        return (
          <section key={b.key}>
            <div className="actions">
              <input
                placeholder="小标题"
                maxLength={128}
                value={b.heading ?? ''}
                onChange={(e) => patch({ heading: e.target.value })}
              />
              <button disabled={!i} onClick={() => move(-1)}>
                上移
              </button>
              <button disabled={i === blocks.length - 1} onClick={() => move(1)}>
                下移
              </button>
              <button onClick={() => update(blocks.filter((x) => x !== b))}>删除区块</button>
            </div>
            {b.kind === 'rich' ? (
              edit('doc', b.doc, '正文')
            ) : b.kind === 'inline' ? (
              <>
                {edit('stem', b.stem, '题干')}
                {edit('answer', b.answer, '答案')}
                {edit('analysis', b.analysis, '解析')}
              </>
            ) : b.kind === 'example' ? (
              <Question question={b.question} revision={b.pinned} />
            ) : (
              points.find((p) => p.id === b.target)?.title
            )}
          </section>
        )
      })}
      <div className="actions">
        <button onClick={() => append(rich())}>添加正文</button>
        <button
          onClick={() =>
            append({ kind: 'inline', key: uuid(), stem: blank(), answer: blank(), analysis: blank() })
          }
        >
          添加内嵌例题
        </button>
        <button onClick={() => show(true)}>引用题库</button>
        <select value="" onChange={(e) => append({ kind: 'link', target: e.target.value, key: uuid() })}>
          <option disabled value="">
            添加相关知识点
          </option>
          {points
            .filter((p) => p.enabled)
            .map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
        </select>
      </div>
      {picker && <Practice subject={subject} add={append} close={() => show(false)} />}
    </>
  )
}
