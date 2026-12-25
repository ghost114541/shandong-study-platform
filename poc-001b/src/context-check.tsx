import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { invoke } from '@tauri-apps/api/core'
import type { ExactRevisionContent, RevisionContent, RichDocument } from './model'
import { AttachmentDeclarations } from './attachment-image'
import { Content } from './paper'
import { describeError } from './sqlite-api'

type Question = RevisionContent | ExactRevisionContent
type Checks = { errors: string[]; risks: string[]; manual: string[]; notes: string[] }
type Row = { question: string; id: number; content: Question; previous: Question | null; checks: Checks }
const snapshot = (ids: number[], action?: string) =>
  invoke<{ rows: Row[]; nonce: string }>('context_snapshot', { ids, action })

function Findings({ value }: { value?: Checks }) {
  return (
    <div className="context-check">
      <strong>{value?.errors.length ? '发现缺失或错配' : '材料完整性未核实'}</strong>
      {value?.errors.map((e, i) => (
        <div key={i} role="alert">
          {e}
        </div>
      ))}
      {value?.risks.map((e, i) => (
        <div key={i}>风险提示 · 请人工复核 · {e}</div>
      ))}
      {value?.notes.map((e, i) => (
        <div key={i}>{e}</div>
      ))}
      {!!value?.manual.length && (
        <details>
          <summary>需人工判断（{value.manual.length}）</summary>
          {value.manual.map((e, i) => (
            <div key={i}>{e}</div>
          ))}
        </details>
      )}
    </div>
  )
}

function Full({ q }: { q: Question }) {
  return (
    <AttachmentDeclarations.Provider value={q.attachments}>
      <Content data={q.stem} />
      {[q, ...q.parts].map((p, i) => (
        <div key={i}>
          {'prompt' in p && (
            <>
              <b>第 {i} 问</b>
              <Content data={p.prompt} />
            </>
          )}
          {p.answer && (
            <>
              <b>参考答案</b>
              <Content data={p.answer} />
            </>
          )}
          {p.analysis && (
            <>
              <b>解析</b>
              <Content data={p.analysis} />
            </>
          )}
        </div>
      ))}
    </AttachmentDeclarations.Provider>
  )
}

const templates = [
  ['阅读材料', '阅读原文', '任务'],
  ['多材料分析', '材料一', '材料二', '任务'],
  ['实验', '实验条件与单位', '装置图及图注', '观测数据', '任务'],
  ['地图与表格', '地图与方向', '比例尺', '表格与单位', '任务'],
  ['跨页', '起始页条件', '续页条件', '任务'],
  ['引用前文', '必要前文及前问结论', '任务'],
  ['开放题', '情境材料', '任务'],
]
export function appendTemplate(q: Question, index: number) {
  const [, ...lines] = templates[index]
  const append = (doc: RichDocument | null | undefined, titles: string[]): RichDocument => ({
    type: 'doc',
    content: [
      ...(doc?.content ?? []),
      ...titles.map((title): RichDocument['content'][number] => ({
        type: 'paragraph',
        content: [{ type: 'text', text: title + '：' }],
      })),
    ],
  })
  return {
    stem: append(q.stem, lines),
    ...(index === templates.length - 1
      ? { answer: append(q.answer, ['参考作答']), analysis: append(q.analysis, ['评分依据']) }
      : {}),
  }
}

export function ContextCheck({
  content,
  revision,
  apply,
}: {
  content?: Question
  revision?: number | null
  apply?: (update: ReturnType<typeof appendTemplate>) => void
}) {
  const [record, set] = useState<Row>()
  const [failure, fail] = useState('')
  const [checks, show] = useState<Checks>()
  useEffect(() => {
    let live = true
    set(undefined)
    fail('')
    if (revision)
      void snapshot([revision])
        .then((r) => {
          if (live) set(r.rows[0])
        })
        .catch((e) => {
          if (live) fail(describeError(e))
        })
    return () => {
      live = false
    }
  }, [revision])
  const row = record?.id === revision ? record : undefined
  useEffect(() => {
    let live = true
    show(undefined)
    if (!content) return
    const timer = setTimeout(
      () =>
        void invoke<Checks>('inspect_context', { content, previous: row?.content })
          .then((v) => {
            if (live) show(v)
          })
          .catch((e) => {
            if (live) fail(describeError(e))
          }),
      300,
    )
    return () => {
      live = false
      clearTimeout(timer)
    }
  }, [content, row])
  const [index, select] = useState(0)
  const [expanded, expand] = useState(false)
  return (
    <>
      {failure && <p role="alert">固定引用或资源核验失败 · {failure}</p>}
      <Findings value={content ? checks : row?.checks} />
      {content && !!row?.checks.risks.length && (
        <details>
          <summary>当前已保存版本存在变动，需对照基线</summary>
          <Findings value={row.checks} />
        </details>
      )}
      {content && (
        <details className="context-tools" onToggle={(e) => expand(e.currentTarget.open)}>
          <summary>材料清单与修订对照</summary>
          <p>
            逐段对照原卷或可靠底稿，补齐各页条件、图表与单位、前问结论。逐项核对选项、空号和参考答案。结构检查不代表审核通过。
          </p>
          {apply && (
            <>
              <select aria-label="材料模板" value={index} onChange={(e) => select(Number(e.target.value))}>
                {templates.map(([name], i) => (
                  <option key={i} value={i}>
                    {name}
                  </option>
                ))}
              </select>
              <button type="button" onClick={() => apply(appendTemplate(content, index))}>
                追加提纲
              </button>
              <small>按标题补写正文，用编辑器插入实际图表。开放题同步追加答案及评分依据标题。</small>
            </>
          )}
          {expanded && (
            <div className="context-columns">
              {row && (
                <section>
                  <b>编辑前 #{revision}</b>
                  <Full q={row.content} />
                </section>
              )}
              <section>
                <b>当前内容</b>
                <Full q={content} />
              </section>
            </div>
          )}
          {expanded && row?.previous && (
            <details>
              <summary>上一个基线版本</summary>
              <Full q={row.previous} />
            </details>
          )}
        </details>
      )}
    </>
  )
}

type Proof = { nonce: string; reference: string }
export async function confirmContext(ids: number[], action: string): Promise<Proof> {
  const { rows, nonce } = await snapshot(ids, action)
  const dialog = document.createElement('dialog')
  dialog.className = 'context-dialog'
  document.body.append(dialog)
  const root = createRoot(dialog)
  try {
    return await new Promise<Proof>((resolve, reject) => {
      dialog.oncancel = () => reject(Error('未完成核对，已取消操作'))
      root.render(
        <form
          onSubmit={(e) => {
            e.preventDefault()
            const reference = String(new FormData(e.currentTarget).get('reference')).trim()
            const field = e.currentTarget.querySelector('input[name=reference]') as HTMLInputElement
            if ([...reference].length < 4) {
              field.setCustomValidity('请输入至少四个字符的有效依据及定位')
              field.reportValidity()
              return
            }
            resolve({ nonce, reference })
          }}
        >
          <h2>本次操作 · 核对固定内容</h2>
          <p>
            文字识别可能混淆材料编号与选项。请逐题对照原卷或可靠底稿。缺少依据、材料或发现错配时请取消并修复。核对仅本次有效，不改变审核状态。
          </p>
          {rows.map((r, i) => (
            <section key={i}>
              <h3>
                第 {i + 1} 题 · {r.question} · 修订 #{r.id}
              </h3>
              <Findings value={r.checks} />
              {r.previous && (
                <details>
                  <summary>对照基线版本</summary>
                  <Full q={r.previous} />
                </details>
              )}
              <Full q={r.content} />
              <label>
                <input type="checkbox" required disabled={!!r.checks.errors.length} />
                已核对本题材料、图表、前置条件、选项与答案
              </label>
            </section>
          ))}
          <label>
            依据及定位（至少四字）
            <input
              name="reference"
              onInput={(e) => e.currentTarget.setCustomValidity('')}
              required
              minLength={4}
              maxLength={300}
              placeholder="原卷名称与页码或底稿版本"
            />
          </label>
          <button type="button" onClick={() => reject(Error('材料完整性未核实，已取消操作'))}>
            无可靠依据或取消
          </button>
          <button type="submit" disabled={rows.some((r) => r.checks.errors.length)}>
            本次已核对，继续
          </button>
        </form>,
      )
      dialog.showModal()
    })
  } finally {
    root.unmount()
    dialog.close()
    dialog.remove()
  }
}
