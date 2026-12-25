import { Fragment } from 'react'
import type { CSSProperties } from 'react'
import { AttachmentDeclarations } from './attachment-image'
import type { PrintSnapshot } from './composition-api'
import type { RichDocument } from './model'
import { Content } from './paper'
import { formatScoreUnits } from './score-units'

type PrintImages = Readonly<Record<string, string>>

function Solution({ label, answer, analysis, images }: {
  label: string; answer: RichDocument | null; analysis: RichDocument | null; images?: PrintImages
}) {
  return <>
    <p className="solution-label">{label}参考答案{!answer && ' · 暂无答案'}</p>
    {answer && <Content data={answer} printImages={images} />}
    <p className="solution-label">{label}解析{!analysis && ' · 暂无解析'}</p>
    {analysis && <Content data={analysis} printImages={images} />}
  </>
}

export function CompositionPaper({ snapshot, images }: { snapshot: PrintSnapshot; images?: PrintImages }) {
  const { entries, settings, mode, custom_scoring } = snapshot
  const answers = mode === 'answers'
  if (answers && entries.some(entry => !entry.context || entry.parts.some(part => !part.context))) {
    return <p role="alert">答案卷题面不完整，请重新预览。</p>
  }
  const exact = snapshot.exact_mode
  const scoring = custom_scoring || exact === 'original'
  const format = (score: number) => exact ? formatScoreUnits(score) : String(score)
  const total = exact ? snapshot.total_units : entries.reduce((sum, entry) => sum + (entry.score ?? 0), 0)
  const totalLabel = total === undefined ? '总分未知' : '总分 ' + format(total) + ' 分'
  return <article className="paper composition-paper" aria-label={answers ? '答案解析卷' : '题卷'}
    data-print-identity={snapshot.identity} data-print-mode={mode} data-custom-scoring={custom_scoring}
    style={{ '--question-gap': settings.gap_mm + 'mm' } as CSSProperties}>
    <h1>{snapshot.title}</h1>
    <p className="paper-meta">{answers ? '答案解析卷' : '题卷'} · {scoring ? <span data-visible-score>{exact === 'original' ? '原卷计分' : '自定义计分'} · {totalLabel}</span> : '无计分练习'}
      {settings.duration_minutes && ' · ' + settings.duration_minutes + ' 分钟'}
      {settings.scope && ' · ' + settings.scope}</p>
    {entries.map((entry, index) => <Fragment key={index}>
      {entry.group !== entries[index - 1]?.group && <h2 className="paper-group">{entry.group}</h2>}
      <section className="composition-print-entry" data-print-group={entry.group}
        data-print-revision={entry.revision_id} data-print-score={entry.score ?? undefined}>
        <h3>第 {index + 1} 题 · {entry.subject}{scoring && <span data-visible-score>{entry.score === null ? '（分值未知）' : '（' + format(entry.score) + ' 分）'}</span>}</h3>
        <AttachmentDeclarations.Provider value={entry.attachments}>
          {answers && entry.context && <Content data={entry.context} printImages={images} />}
          {answers
            ? <Solution label={`第${index + 1}题`} answer={entry.main} analysis={entry.analysis} images={images} />
            : entry.main && <Content data={entry.main} printImages={images} />}
          {entry.parts.map((part, partIndex) => <section key={part.id} className="paper-part" data-print-part={part.id} data-print-part-score={part.score ?? undefined}>
            <h4>第{index + 1}题（{partIndex + 1}）{scoring && <span data-visible-score>{part.score === null ? (custom_scoring ? '未单独赋分' : '分值未知') : format(part.score) + ' 分'}</span>}</h4>
            {answers && part.context && <Content data={part.context} printImages={images} />}
            {answers ? <Solution label={`第${index + 1}题（${partIndex + 1}）`} answer={part.main} analysis={part.analysis} images={images} />
              : part.main && <Content data={part.main} printImages={images} />}
          </section>)}
        </AttachmentDeclarations.Provider>
        {entry.unmapped?.map(([label, units], index) => <p key={index} data-visible-score>
          {label} · {formatScoreUnits(units)} 分（未计入小问合计）
        </p>)}
        {!answers && settings.answer_space_mm > 0 &&
          <div className="answer-space" aria-label="作答空间" style={{ height: settings.answer_space_mm + 'mm' }} />}
      </section>
    </Fragment>)}
  </article>
}
