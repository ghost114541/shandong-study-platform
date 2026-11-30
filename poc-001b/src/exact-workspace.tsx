import { useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { invoke } from '@tauri-apps/api/core'
import { QuestionEditor } from './editor'
import { parseExactDraftContent, parseExactRevisionContent, parseRevisionContent } from './model'
import type { ExactRevisionContent, RichDocument } from './model'
import { formatScoreUnits, parseScoreUnits, projectLegacyScore } from './score-units'
import type { OriginalScore } from './score-units'
import { describeError } from './sqlite-api'
import { protection } from './data-protection-api'
import type { DraftRecord } from './data-protection-api'
import type { ReportGuard } from './leave-guard'
import { useAutosave } from './use-autosave'

type Evidence = Extract<OriginalScore, { state: 'known' }>['evidence']
type EditableRevision = { id: number; question_id: string; content: ExactRevisionContent }
type Field = 'stem' | 'answer' | 'analysis'
type DraftPayload = { content: ExactRevisionContent; new_subject?: string }
const blankDocument: RichDocument = { type: 'doc', content: [{ type: 'paragraph' }] }
const unknown: OriginalScore = { state: 'unknown' }
const blankQuestion = (): ExactRevisionContent => ({
  schema_version: 3, question_type: '', original_score: unknown, stem: blankDocument, answer: null,
  analysis: null, parts: [], parts_cover_total: false, unmapped_scores: [], attachments: [],
})
const newToken = () => ({ id: crypto.randomUUID(), sequence: 0 })

function ScoreField({ label, score, onChange, onInvalid }: {
  label: string
  score: OriginalScore
  onChange: (value: OriginalScore) => void
  onInvalid: (invalid: boolean) => void
}) {
  const [mode, setMode] = useState(score.state)
  const [text, setText] = useState(score.state === 'known' ? formatScoreUnits(score.score_units) : '')
  const [evidence, setEvidence] = useState<Evidence>('evidence' in score ? score.evidence : {
    paper_id: '', paper_file_id: '', page: 1, basis: '', checked_on: '', method: '',
  })
  const exact = mode === 'known' || mode === 'known_zero'
  function update(next: OriginalScore['state'], input: string, origin: Evidence) {
    if (next === 'unknown') {
      onInvalid(false)
      onChange(unknown)
    } else if (next === 'known' || next === 'known_zero') {
      try {
        const units = next === 'known' ? parseScoreUnits(input) : 0
        if (next === 'known' && units === 0) throw new Error('请选择真实零分')
        onChange(next === 'known' ? { state: 'known', score_units: units, evidence: origin } : { state: 'known_zero', evidence: origin })
        onInvalid(false)
      } catch {
        onInvalid(true)
      }
    }
  }
  const descriptors: [keyof Evidence, string][] = [
    ['paper_id', '原卷 ID'], ['paper_file_id', 'PDF 版本 ID'], ['page', '页码'],
    ['basis', '核对依据'], ['checked_on', '核对日期'], ['method', '核对方式'],
  ]
  return <fieldset>
    <legend>{label}</legend>
    <label>分值状态 <select aria-label={label + '状态'} value={mode} onChange={(event) => {
      const next = event.target.value as OriginalScore['state']
      setMode(next)
      update(next, text, evidence)
    }}>
      {mode.startsWith('historical_') && <option value={mode} disabled>
        {mode === 'historical_zero' ? '历史零值待核' : '历史待核整数'}
        {'stored_points' in score ? ' · ' + score.stored_points : ''}
      </option>}
      <option value="unknown">未知</option><option value="known">已知原卷分</option><option value="known_zero">真实零分</option>
    </select></label>
    {mode === 'known' && <label>分值 <input aria-label={label + '分值'} inputMode="decimal" value={text}
      onChange={(event) => { setText(event.target.value); update(mode, event.target.value, evidence) }} /></label>}
    {exact && descriptors.map(([key, title]) => <label key={key}>{title} <input aria-label={label + title}
      type={key === 'checked_on' ? 'date' : key === 'page' ? 'number' : 'text'} value={evidence[key]}
      onChange={(event) => {
        const next = { ...evidence, [key]: key === 'page' ? Number(event.target.value) : event.target.value }
        setEvidence(next)
        update(mode, text, next)
      }} /></label>)}
  </fieldset>
}

export function ExactWorkspace({ recovered, reportGuard }: { recovered?: DraftRecord; reportGuard: ReportGuard }) {
  const [questionId, setQuestionId] = useState(recovered?.object_id ?? crypto.randomUUID())
  const [lookup, setLookup] = useState('')
  const [subject, setSubject] = useState('math')
  const [subjects, setSubjects] = useState<{ id: string; name: string }[]>([])
  const [base, setBase] = useState<number | null>(recovered?.base_revision ?? null)
  const [content, setContent] = useState(blankQuestion)
  const [identity, setIdentity] = useState(() => recovered ? { id: recovered.id, sequence: recovered.sequence } : newToken())
  const [dirty, setDirty] = useState(false)
  const [busy, setBusy] = useState(Boolean(recovered))
  const [importing, setImporting] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [epoch, setEpoch] = useState(0)
  const [field, setField] = useState<Field>('stem')
  const [slot, setSlot] = useState('')
  const [invalid, setInvalid] = useState<Set<string>>(new Set())
  const draft = useMemo(() => {
    if (!dirty || invalid.size) return null
    try {
      return {
        object_type: 'question' as const, object_id: questionId, base_revision: base,
        payload: { content: parseExactDraftContent(content), ...(base === null ? { new_subject: subject } : {}) },
        attachments: content.attachments.map((item) => item.id),
      }
    } catch { return null }
  }, [dirty, invalid, content, questionId, base, subject])
  const autosave = useAutosave(identity, draft)
  useLayoutEffect(() => reportGuard(dirty, busy || importing, draft ? autosave : undefined))
  useEffect(() => {
    void invoke<typeof subjects>('list_subjects').then(setSubjects).catch((cause) => setError(describeError(cause)))
    if (recovered) {
      void protection.load<DraftPayload>(recovered.id).then((value) => {
        setContent(parseExactDraftContent(value.content))
        if (value.new_subject) setSubject(value.new_subject)
        setDirty(true)
        setEpoch((value) => value + 1)
      }).catch((cause) => setError(describeError(cause))).finally(() => setBusy(false))
    }
  }, [recovered])

  function change(update: (value: ExactRevisionContent) => ExactRevisionContent) {
    setContent(update)
    setDirty(true)
    setNotice('')
  }
  function mark(key: string) {
    return (bad: boolean) => {
      setDirty(true)
      setInvalid((previous) => {
        if (previous.has(key) === bad) return previous
        const next = new Set(previous)
        if (bad) next.add(key)
        else next.delete(key)
        return next
      })
    }
  }
  async function load() {
    setBusy(true)
    setError('')
    try {
      const id = lookup.trim()
      let result: EditableRevision
      try {
        const current = await invoke<EditableRevision | null>('current_exact_revision', { questionId: id })
        if (!current) throw new Error('找不到试题')
        result = { ...current, content: parseExactRevisionContent(current.content) }
      } catch (cause) {
        if ((cause as {kind?: string}).kind !== 'unsupported_content') throw cause
        const legacy = await invoke<{ revision: { id: number; content: unknown } } | null>('current_revision', { questionId: id })
        if (!legacy) throw new Error('找不到试题')
        const previous = parseRevisionContent(legacy.revision.content)
        const { score, parts, ...body } = previous
        result = { id: legacy.revision.id, question_id: id, content: {
          ...body, schema_version: 3, original_score: projectLegacyScore(score), parts_cover_total: parts.length > 0,
          unmapped_scores: [], parts: parts.map(({ score, ...part }) => ({ ...part, original_score: projectLegacyScore(score) })),
        } }
      }
      setQuestionId(result.question_id)
      setBase(result.id)
      setContent(result.content)
      setIdentity(newToken())
      setDirty(false)
      setInvalid(new Set())
      setEpoch((value) => value + 1)
      setSlot('')
      setField('stem')
      setNotice('已读取修订 ' + result.id)
    } catch (cause) { setError(describeError(cause)) }
    finally { setBusy(false) }
  }
  async function save() {
    setBusy(true)
    setError('')
    try {
      if (invalid.size) throw new Error('请修正分值输入')
      const validated = parseExactRevisionContent(content)
      await autosave.flush()
      const saved = await invoke<EditableRevision>('save_exact_question', {
        questionId, newSubject: base === null ? subject : null, expectedCurrent: base,
        contentJson: JSON.stringify(validated), draftToken: autosave.token(),
      })
      setBase(saved.id)
      setContent(parseExactRevisionContent(saved.content))
      setIdentity(newToken())
      setDirty(false)
      setNotice('已保存精确修订 ' + saved.id)
    } catch (cause) { setError(describeError(cause)) }
    finally { setBusy(false) }
  }
  const selected = content.parts.find((part) => part.id === slot)
  const document = selected ? (field === 'stem' ? selected.prompt : selected[field]) : content[field]
  const disabled = busy || importing
  return <main className="panel">
    <h1>精确分值编辑</h1>
    <p>试题 {questionId}{base !== null && ' · 当前修订 ' + base}</p>
    <div className="actions">
      <label>试题 ID <input aria-label="试题 ID" value={lookup} onChange={(event) => setLookup(event.target.value)} /></label>
      <button disabled={disabled || dirty || !lookup.trim()} onClick={() => void load()}>读取精确编辑</button>
    </div>
    {base === null && <label>学科 <select value={subject} onChange={(event) => { setSubject(event.target.value); setDirty(true) }}>
      {subjects.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}
    </select></label>}
    <label>题型 <input aria-label="精确题型" value={content.question_type}
      onChange={(event) => change((current) => ({ ...current, question_type: event.target.value }))} /></label>
    <div key={epoch}>
      <ScoreField label="整题" score={content.original_score} onInvalid={mark('question')}
        onChange={(score) => change((current) => ({ ...current, original_score: score }))} />
      {content.parts.map((part, index) => <ScoreField key={part.id} label={'小问 ' + (index + 1)} score={part.original_score}
        onInvalid={mark(part.id)} onChange={(score) => change((current) => ({
          ...current, parts: current.parts.map((entry) => entry.id === part.id ? { ...entry, original_score: score } : entry),
        }))} />)}
      {content.unmapped_scores.map((detail, index) => <ScoreField key={index} label={detail.label} score={detail.original_score}
        onInvalid={mark('detail:' + index)} onChange={(score) => change((current) => ({
          ...current, unmapped_scores: current.unmapped_scores.map((entry, i) => i === index ? { ...entry, original_score: score } : entry),
        }))} />)}
    </div>
    <div className="actions">
      <button disabled={disabled} onClick={() => change((current) => ({ ...current, parts: [...current.parts, {
        id: crypto.randomUUID(), original_score: unknown, prompt: blankDocument, answer: null, analysis: null,
      }] }))}>新增小问</button>
      {content.parts.length > 0 && <label><input type="checkbox" checked={content.parts_cover_total}
        onChange={(event) => change((current) => ({ ...current, parts_cover_total: event.target.checked }))} />小问完整覆盖整题</label>}
      <label>编辑范围 <select value={slot} onChange={(event) => setSlot(event.target.value)}>
        <option value="">整题</option>{content.parts.map((part, index) => <option key={part.id} value={part.id}>小问 {index + 1}</option>)}
      </select></label>
      <label>富文本字段 <select value={field} onChange={(event) => setField(event.target.value as Field)}>
        <option value="stem">题面</option><option value="answer">答案</option><option value="analysis">解析</option>
      </select></label>
    </div>
    <QuestionEditor key={epoch + slot + field} content={document ?? blankDocument} tables externalImages
      onError={setError} onImportingChange={setImporting} onChange={(data, attachment) => change((current) => ({
        ...current,
        ...(slot ? { parts: current.parts.map((part) => part.id === slot
          ? { ...part, [field === 'stem' ? 'prompt' : field]: data } : part) } : { [field]: data }),
        attachments: attachment && !current.attachments.some((item) => item.id === attachment.id)
          ? [...current.attachments, attachment] : current.attachments,
      }))} />
    {dirty && !draft && <p role="alert">当前输入未通过校验。自动保存保留最近一次有效草稿。</p>}
    {error && <p role="alert">{error}</p>}
    {notice && <p role="status">{notice}</p>}
    {autosave.status && <p role="status">{autosave.status}</p>}
    <button disabled={disabled || !dirty || !draft} onClick={() => void save()}>保存精确修订</button>
  </main>
}
