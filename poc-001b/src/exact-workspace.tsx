import { ContextCheck, confirmContext } from './context-check'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { invoke } from '@tauri-apps/api/core'
import { QuestionEditor } from './editor'
import { parseExactDraftContent, parseExactRevisionContent, parseRevisionContent } from './model'
import type { ExactRevisionContent, RichDocument } from './model'
import { displayScore, formatScoreUnits, parseScoreUnits, projectLegacyScore } from './score-units'
import type { OriginalScore } from './score-units'
import { describeError, isExact, resolveQuestion, reviewStatusLabel, sqlite } from './sqlite-api'
import type { QuestionSummary, RevisionReview, RevisionSummary } from './sqlite-api'
import { QuestionKnowledge } from './question-knowledge'
import { PaperLocations } from './paper-locations'
import type { ReaderTarget, RegionLink } from './paper-reader-api'
import { Content } from './paper'
import { AttachmentDeclarations } from './attachment-image'
import { protection } from './data-protection-api'
import type { DraftRecord } from './data-protection-api'
import type { ReportGuard } from './leave-guard'
import { useAutosave } from './use-autosave'
import { CompositionPaper } from './composition-paper'
import type { PaperMode, PrintSnapshot } from './composition-api'

type Evidence = Extract<OriginalScore, { state: 'known' }>['evidence']
type HistoricalCheckInput = {
  historical_revision_id: number; part_id: string | null; stored_points: number
  reason: string; verifier: string; independent_evidence: string
}
type HistoricalCheckFields = Omit<HistoricalCheckInput, 'historical_revision_id' | 'stored_points'> & {
  historical_revision_id: string; stored_points: string
}
type HistoricalCheck = {
  input: HistoricalCheckInput; corrected_score: OriginalScore
  source: { sha256: string; page: number; occurrences: { source_key: string; region: { rect: number[] } }[] }
}
type EditableRevision = {
  id: number; question_id: string; subject_id?: string; content: ExactRevisionContent
  historical_verifications?: HistoricalCheck[]
}
type Field = 'stem' | 'answer' | 'analysis'
type DraftPayload = { content: ExactRevisionContent; new_subject?: string; source?: RegionLink; historical_checks?: HistoricalCheckInput[]; retain_historical_sources?: boolean }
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

export function ExactWorkspace({ recovered, initialQuestion, returnReader, openReader, reportGuard }: {
  recovered?: DraftRecord
  initialQuestion?: QuestionSummary
  returnReader?: ReaderTarget
  openReader: (target: ReaderTarget) => void
  reportGuard: ReportGuard
}) {
  const [questionId, setQuestionId] = useState(recovered?.object_id ?? initialQuestion?.id ?? crypto.randomUUID())
  const [historical, setHistorical] = useState<number | null>(null)
  const [lookup, setLookup] = useState(initialQuestion?.id ?? '')
  const [subject, setSubject] = useState('math')
  const [currentSubject, setCurrentSubject] = useState(initialQuestion?.subject_id)
  const [newSource, setNewSource] = useState<RegionLink>()
  const [detailKeys, setDetailKeys] = useState<string[]>([])
  const [subjects, setSubjects] = useState<{ id: string; name: string }[]>([])
  const [base, setBase] = useState<number | null>(recovered?.base_revision ?? null)
  const [content, setContent] = useState(blankQuestion)
  const [identity, setIdentity] = useState(() => recovered ? { id: recovered.id, sequence: recovered.sequence } : newToken())
  const [dirty, setDirty] = useState(false)
  const [busy, setBusy] = useState(Boolean(recovered))
  const operation = useRef(Boolean(recovered))
  const importingNow = useRef(false)
  const [importing, setImporting] = useState(false)

  function setImportActive(active: boolean) {
    importingNow.current = active
    setImporting(active)
  }

  function beginOperation() {
    if (operation.current || importingNow.current) return false
    operation.current = true
    setBusy(true)
    setError('')
    setNotice('')
    return true
  }

  function endOperation() {
    operation.current = false
    setBusy(false)
  }
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [preview, setPreview] = useState<PrintSnapshot | null>(null)
  const [epoch, setEpoch] = useState(0)
  const [field, setField] = useState<Field>('stem')
  const [slot, setSlot] = useState('')
  const [invalid, setInvalid] = useState<Set<string>>(new Set())
  const [checks, setChecks] = useState<HistoricalCheckFields[]>([])
  const [retainHistoricalSources, setRetainHistoricalSources] = useState(false)
  const draft = useMemo(() => {
    if (!dirty || invalid.size) return null
    try {
      const historical_checks = checks.map((item) => {
        const historical_revision_id = Number(item.historical_revision_id)
        const stored_points = Number(item.stored_points)
        if (!/^\d+$/.test(item.historical_revision_id) || !Number.isSafeInteger(historical_revision_id) || historical_revision_id < 1
          || !/^\d+$/.test(item.stored_points) || stored_points > 0xffffffff
          || ![item.reason, item.verifier, item.independent_evidence].every((value) => value.trim())) {
          throw new Error('请填写完整的历史占位核验记录。')
        }
        return { ...item, historical_revision_id, stored_points }
      })
      const payload: DraftPayload = {
        content: parseExactDraftContent(content), ...(base === null ? { new_subject: subject, source: newSource } : {}),
        ...(historical_checks.length ? { historical_checks } : {}),
        ...(retainHistoricalSources ? { retain_historical_sources: true } : {}),
      }
      return {
        object_type: 'question' as const, object_id: questionId, base_revision: base,
        payload,
        attachments: content.attachments.map((item) => item.id),
      }
    } catch { return null }
  }, [dirty, invalid, content, questionId, base, subject, newSource, checks, retainHistoricalSources])
  const autosave = useAutosave(identity, draft)
  useLayoutEffect(() => reportGuard(dirty, busy || importing, draft ? autosave : undefined))
  useEffect(() => {
    void invoke<typeof subjects>('list_subjects').then(setSubjects).catch((cause) => setError(describeError(cause)))
    if (recovered) {
      void protection.load<DraftPayload>(recovered.id).then((value) => {
        replaceContent(parseExactDraftContent(value.content))
        if (value.new_subject) setSubject(value.new_subject)
        setNewSource(value.source)
        setRetainHistoricalSources(value.retain_historical_sources === true)
        setChecks((value.historical_checks ?? []).map((item) => ({
          ...item, historical_revision_id: String(item.historical_revision_id), stored_points: String(item.stored_points),
        })))
        setDirty(true)
        setEpoch((value) => value + 1)
      }).catch((cause) => setError(describeError(cause))).finally(endOperation)
    } else if (initialQuestion) void load(initialQuestion.id, initialQuestion.current_revision_id)
  }, [recovered, initialQuestion])

  function replaceContent(next: ExactRevisionContent) {
    setPreview(null)
    setContent(next)
    setDetailKeys(next.unmapped_scores.map(() => crypto.randomUUID()))
  }

  function clearInvalid(key: string) {
    setInvalid((previous) => {
      const next = new Set(previous)
      next.delete(key)
      return next
    })
  }

  function change(update: (value: ExactRevisionContent) => ExactRevisionContent) {
    if (operation.current) return
    setContent(update)
    setDirty(true)
    setNotice('')
  }
  function mark(key: string) {
    return (bad: boolean) => {
      if (operation.current) return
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
  async function load(id: string, pinned?: number | null) {
    if (dirty || !beginOperation()) return
    try {
      const detail = await resolveQuestion({ id, subject_id: '', current_revision_id: pinned ?? null })
      if (!detail) throw new Error('找不到试题')
      if (pinned != null && (await sqlite.mixedCurrent(id))?.revision.id !== pinned) {
        setHistorical(pinned)
        return
      }
      const result: EditableRevision = isExact(detail) ? detail.revision
        : { ...detail.revision, content: projectLegacy(detail.revision.content) }
      setQuestionId(result.question_id)
      setBase(result.id)
      setNewSource(undefined)
      setChecks([])
      setRetainHistoricalSources(false)
      setCurrentSubject(result.subject_id ?? (initialQuestion?.id === id ? initialQuestion.subject_id : undefined))
      replaceContent(result.content)
      setIdentity(newToken())
      setDirty(false)
      setInvalid(new Set())
      setEpoch((value) => value + 1)
      setSlot('')
      setField('stem')
      setNotice('已读取修订 ' + result.id)
    } catch (cause) { setError(describeError(cause)) }
    finally { endOperation() }
  }
  async function save() {
    if (!dirty || !draft || !beginOperation()) return
    try {
      if (invalid.size) throw new Error('请修正分值输入')
      const validated = parseExactRevisionContent(content)
      await autosave.flush()
      const saved = await invoke<EditableRevision>('save_exact_question', {
        questionId, newSubject: base === null ? subject : null, expectedCurrent: base,
        source: base === null ? newSource : undefined, contentJson: JSON.stringify(validated), draftToken: autosave.token(),
        historicalChecks: draft.payload.historical_checks,
        retainHistoricalSources: draft.payload.retain_historical_sources,
      })
      setBase(saved.id)
      setNewSource(undefined)
      setChecks([])
      setRetainHistoricalSources(false)
      setCurrentSubject(saved.subject_id)
      replaceContent(parseExactRevisionContent(saved.content))
      setEpoch((value) => value + 1)
      setIdentity(newToken())
      setDirty(false)
      setNotice('已保存精确修订 ' + saved.id + (retainHistoricalSources ? ' · 已选择沿用原历史来源快照' : ''))
    } catch (cause) { setError(describeError(cause)) }
    finally { endOperation() }
  }

  async function print(action: 'preview' | 'export', kind: PaperMode) {
    if (base === null || dirty || !beginOperation()) return
    try {
      if (action === 'preview') {
        setPreview(await invoke<PrintSnapshot>('preview_single_question', { kind, revisionId: base }))
      } else {
        if (!preview || preview.mode !== kind) return
        const page = window.document.querySelector('.composition-paper')
        const attachmentIssue = page?.querySelector('.attachment-notice')
        if (attachmentIssue) throw new Error('无法导出 PDF。' + attachmentIssue.textContent)
        await Promise.all(Array.from(page?.querySelectorAll('img') ?? []).map((image) => image.decode()))
        await window.document.fonts.ready
        const path = await invoke<string>('export_pdf', {
          kind, longSample: false, revisionId: base, confirmation: await confirmContext([base], 'single/'+preview.identity), identity: preview.identity,
        })
        setNotice('PDF 已保存到 ' + path)
      }
    } catch (cause) { setError(describeError(cause)) }
    finally { endOperation() }
  }
  const selected = content.parts.find((part) => part.id === slot)
  const document = selected ? (field === 'stem' ? selected.prompt : selected[field]) : content[field]
  if (historical !== null) return <main className="panel">
    <h1>指定历史修订 #{historical}</h1>
    {returnReader && <button onClick={() => openReader(returnReader)}>返回原卷定位</button>}
    <ExactHistory questionId={questionId} current={null} pinned={historical} reportGuard={setImportActive} />
  </main>
  const disabled = busy || importing
  return <main className="panel">
    <h1>精确分值编辑</h1>
    <p>试题 {questionId}{base !== null && ' · 当前修订 ' + base}</p>
    <nav className="mode-bar" aria-label="精确单题预览">
      <button onClick={() => setPreview(null)} disabled={!preview || disabled}>编辑试题</button>
      <button onClick={() => void print('preview', 'paper')} disabled={base === null || dirty || disabled}>题卷预览</button>
      <button onClick={() => void print('preview', 'answers')} disabled={base === null || dirty || disabled}>答案卷预览</button>
      {preview && <button onClick={() => void print('export', preview.mode)} disabled={disabled}>确认并导出单题 PDF</button>}
    </nav>
    {preview && <><ContextCheck revision={base}/><CompositionPaper snapshot={preview} /></>}
    <div hidden={Boolean(preview)}>
    <fieldset disabled={disabled} inert={disabled} aria-label="精确试题编辑区">
    <div className="actions">
      <label>试题 ID <input aria-label="试题 ID" value={lookup} onChange={(event) => setLookup(event.target.value)} /></label>
      <button disabled={disabled || dirty || !lookup.trim()} onClick={() => void load(lookup.trim())}>读取精确编辑</button>
    </div>
    {base === null && <label>学科 <select value={subject} onChange={(event) => { setSubject(event.target.value); setDirty(true) }}>
      {subjects.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}
    </select></label>}
    <ContextCheck revision={base} content={content} apply={patch=>{
      change(q=>({...q,...patch}))
      setEpoch(e=>e+1)
    }}/>
    <label>题型 <input aria-label="精确题型" value={content.question_type}
      onChange={(event) => change((current) => ({ ...current, question_type: event.target.value }))} /></label>
    <div key={epoch}>
      <ScoreField label="整题" score={content.original_score} onInvalid={mark('question')}
        onChange={(score) => change((current) => ({ ...current, original_score: score }))} />
      {content.parts.map((part, index) => <ScoreField key={part.id} label={'小问 ' + (index + 1)} score={part.original_score}
        onInvalid={mark(part.id)} onChange={(score) => change((current) => ({
          ...current, parts: current.parts.map((entry) => entry.id === part.id ? { ...entry, original_score: score } : entry),
        }))} />)}
      {content.unmapped_scores.map((detail, index) => {
        const key = detailKeys[index]
        const updateDetail = (update: Partial<typeof detail>) => change((current) => ({
          ...current, unmapped_scores: current.unmapped_scores.map((entry, i) => i === index ? { ...entry, ...update } : entry),
        }))
        return <div key={key}>
          <label>明细名称 <input value={detail.label} onChange={(event) => updateDetail({ label: event.target.value })} /></label>
          <ScoreField label={'未映射明细 ' + (index + 1)} score={detail.original_score} onInvalid={mark(key)}
            onChange={(original_score) => updateDetail({ original_score })} />
          <button onClick={() => {
            change((current) => ({ ...current, unmapped_scores: current.unmapped_scores.filter((_, i) => i !== index) }))
            setDetailKeys((previous) => previous.filter((_, i) => i !== index))
            clearInvalid(key)
          }}>删除未映射明细 {index + 1}</button>
        </div>
      })}
      <button onClick={() => {
        setDetailKeys((previous) => [...previous, crypto.randomUUID()])
        change((current) => ({
          ...current, parts_cover_total: false, unmapped_scores: [...current.unmapped_scores, { label: '', original_score: unknown }],
        }))
      }}>新增未映射明细</button>
    </div>
    <div className="actions">
      <button disabled={disabled} onClick={() => change((current) => ({ ...current, parts: [...current.parts, {
        id: crypto.randomUUID(), original_score: unknown, prompt: blankDocument, answer: null, analysis: null,
      }] }))}>新增小问</button>
      {content.parts.length > 0 && <label><input type="checkbox" checked={content.parts_cover_total} disabled={content.unmapped_scores.length > 0}
        onChange={(event) => change((current) => ({ ...current, parts_cover_total: event.target.checked }))} />小问完整覆盖整题</label>}
      <label>编辑范围 <select value={slot} onChange={(event) => setSlot(event.target.value)}>
        <option value="">整题</option>{content.parts.map((part, index) => <option key={part.id} value={part.id}>小问 {index + 1}</option>)}
      </select></label>
      {selected && <button onClick={() => {
        change((current) => {
          const parts = current.parts.filter((part) => part.id !== selected.id)
          return { ...current, parts, parts_cover_total: parts.length > 0 && current.parts_cover_total }
        })
        clearInvalid(selected.id)
        setSlot('')
      }}>删除当前小问</button>}
      <label>富文本字段 <select value={field} onChange={(event) => setField(event.target.value as Field)}>
        <option value="stem">题面</option><option value="answer">答案</option><option value="analysis">解析</option>
      </select></label>
    </div>
    <QuestionEditor key={epoch + slot + field} content={document ?? blankDocument} tables externalImages readOnly={busy}
      onError={setError} onImportingChange={setImportActive} onChange={(data, attachment) => change((current) => ({
        ...current,
        ...(slot ? { parts: current.parts.map((part) => part.id === slot
          ? { ...part, [field === 'stem' ? 'prompt' : field]: data } : part) } : { [field]: data }),
        attachments: attachment && !current.attachments.some((item) => item.id === attachment.id)
          ? [...current.attachments, attachment] : current.attachments,
      }))} />
    {base !== null && <section key={questionId}>
      <label><input type="checkbox" checked={retainHistoricalSources} onChange={(event) => {
        setRetainHistoricalSources(event.target.checked)
        setDirty(true)
      }} />保留原历史来源快照</label>
      <details>
        <summary>登记历史分值占位核验</summary>
        <p>在相应计分项填写已核对的原卷分值、页码、日期和方法。保存时，核验记录会绑定当前新修订。</p>
        {checks.map((item, index) => {
          const edit = (patch: Partial<HistoricalCheckFields>) => {
            setChecks(checks.map((check, position) => position === index ? { ...check, ...patch } : check))
            setDirty(true)
          }
          return <fieldset key={index}>
            <legend>核验记录 {index + 1}</legend>
            <label>历史修订 ID <input inputMode="numeric" value={item.historical_revision_id}
              onChange={(event) => edit({ historical_revision_id: event.target.value })} /></label>
            <label>历史计分项 <select value={item.part_id ?? ''}
              onChange={(event) => edit({ part_id: event.target.value || null })}>
              <option value="">整题</option>
              {content.parts.map((part, i) => <option key={part.id} value={part.id}>小问 {i + 1}</option>)}
            </select></label>
            <label>旧存储分值 <input inputMode="numeric" value={item.stored_points}
              onChange={(event) => edit({ stored_points: event.target.value })} /></label>
            <label>占位认定原因 <input maxLength={500} value={item.reason}
              onChange={(event) => edit({ reason: event.target.value })} /></label>
            <label>核对人员 <input maxLength={120} value={item.verifier}
              onChange={(event) => edit({ verifier: event.target.value })} /></label>
            <label>独立核验证据 <textarea maxLength={2000} value={item.independent_evidence}
              onChange={(event) => edit({ independent_evidence: event.target.value })} /></label>
            <button type="button" onClick={() => setChecks(checks.filter((_, position) => position !== index))}>移除此核验记录</button>
          </fieldset>
        })}
        <button type="button" disabled={checks.length >= content.parts.length + 1} onClick={() => {
          setChecks([...checks, { historical_revision_id: '', part_id: null, stored_points: '',
            reason: '', verifier: '', independent_evidence: '' }])
          setDirty(true)
        }}>添加占位核验记录</button>
      </details>
      {returnReader && <button onClick={() => openReader(returnReader)}>返回原卷定位</button>}
      <PaperLocations questionId={questionId} open={(location) => openReader({
        fileId: location.file_id, page: location.page_index, location,
        returnQuestion: { id: questionId, subject_id: currentSubject ?? '', current_revision_id: base },
      })} />
      {currentSubject && <QuestionKnowledge questionId={questionId} subjectId={currentSubject} editable />}
      <ExactHistory questionId={questionId} current={base} reportGuard={setImportActive} />
    </section>}
    </fieldset>
    {!preview && <button disabled={disabled || !dirty || !draft} onClick={() => void save()}>保存精确修订</button>}
    </div>
    {busy && <p role="status">正在处理精确试题…</p>}
    {dirty && !draft && <p role="alert">当前输入未通过校验。自动保存保留最近一次有效草稿。</p>}
    {error && <p role="alert">{error}</p>}
    {notice && <p role="status">{notice}</p>}
    {autosave.status && <p role="status">{autosave.status}</p>}
  </main>
}

function ExactHistory({ questionId, current, pinned, reportGuard }: { questionId: string; current: number | null; pinned?: number; reportGuard: (busy: boolean) => void }) {
  const [history, setHistory] = useState<RevisionSummary[]>([])
  const [selected, setSelected] = useState<number | null>(pinned ?? null)
  const [review, setReview] = useState<RevisionReview | null>(null)
  const [record, setRecord] = useState<EditableRevision | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    void sqlite.revisions(questionId).then((value) => { if (active) setHistory(value) })
      .catch((cause) => { if (active) setError(describeError(cause)) })
    return () => { active = false }
  }, [questionId, current])
  useEffect(() => {
    if (selected === null) return
    let active = true
    void resolveQuestion({ id: questionId, subject_id: '', current_revision_id: selected }).then((detail) => {
      if (!active || !detail) return
      setRecord(isExact(detail) ? detail.revision
        : { ...detail.revision, content: projectLegacy(detail.revision.content) })
      setReview(detail)
    }).catch((cause) => { if (active) setError(describeError(cause)) })
    return () => { active = false }
  }, [selected, questionId])

  const original = history.slice().reverse().find(({ scope }) => scope === 'public')
  const view = (id: number) => { setError(''); setSelected(id) }
  const visible = record?.id === selected ? record?.content : null
  return <section aria-label="试题修订阅读">
    <h2>试题修订</h2>
    <div className="actions">
      {current !== null && <button onClick={() => view(current)}>阅读当前修订</button>}
      {original && <button onClick={() => view(original.id)}>阅读公共原版</button>}
      <label>历史修订 <select value={selected ?? ''} onChange={(event) => {
        if (event.target.value) view(Number(event.target.value))
        else setSelected(null)
      }}>
        <option value="">选择修订</option>
        {history.map(({ id, scope }) => <option key={id} value={id}>#{id} · {scope === 'public' ? '公共修订' : '个人修订'}</option>)}
      </select></label>
    </div>
    {error && <p role="alert">{error}</p>}
    {selected !== null && !visible && !error && <p role="status">正在读取修订…</p>}
    {visible && <AttachmentDeclarations.Provider value={visible.attachments}>
      <article aria-label={'修订 ' + selected}>
        <h3>修订 #{selected} · {displayScore(visible.original_score)}</h3>
        {review && <p>答案审核记录 · {reviewStatusLabel(review)}</p>}
        {record?.historical_verifications?.map(({ input, corrected_score, source }) => <section key={input.part_id ?? 'whole'}>
          <h4>已核验历史分值占位</h4>
          <p>历史修订 #{input.historical_revision_id} · {input.part_id ?? '整题'} · 旧存储 {input.stored_points} 分 · {displayScore(corrected_score)}</p>
          <p>{input.verifier} · {'evidence' in corrected_score && corrected_score.evidence.checked_on} · {input.reason}</p>
          <p>{input.independent_evidence}</p>
          <p>第 {source.page} 页 · SHA-256 {source.sha256}</p>
          <ul>{source.occurrences.map(({ source_key, region }, i) => <li key={i}>{source_key} · {region.rect.join(', ')}</li>)}</ul>
        </section>)}
        <Content data={visible.stem} />
        {visible.answer && <section><h4>答案</h4><Content data={visible.answer} /></section>}
        {visible.analysis && <section><h4>解析</h4><Content data={visible.analysis} /></section>}
        {visible.parts.map((part, index) => <section key={part.id}>
          <h4>小问 {index + 1} · {displayScore(part.original_score)}</h4><Content data={part.prompt} />
          {part.answer && <Content data={part.answer} />}
          {part.analysis && <Content data={part.analysis} />}
        </section>)}
        {visible.unmapped_scores.map((detail, index) => <p key={index}>{detail.label} · {displayScore(detail.original_score)}</p>)}
      </article>
    </AttachmentDeclarations.Provider>}
    {record && record.id === selected && <ContextCheck revision={record.id}/>}
    {record && record.id === selected && review && <ReviewForm key={record.id} revisionId={record.id}
      reportGuard={reportGuard} review={review} onChange={setReview} />}
  </section>
}

function projectLegacy({ score, parts, ...body }: ReturnType<typeof parseRevisionContent>): ExactRevisionContent {
  return {
    ...body, schema_version: 3, original_score: projectLegacyScore(score), parts_cover_total: parts.length > 0,
    unmapped_scores: [], parts: parts.map(({ score, ...part }) => ({ ...part, original_score: projectLegacyScore(score) })),
  }
}

function ReviewForm({ revisionId, review, reportGuard, onChange }: {
  revisionId: number
  review: RevisionReview
  reportGuard: (busy: boolean) => void
  onChange: (review: RevisionReview) => void
}) {
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  return <details>
    <summary>登记人工审核 · 修订 #{revisionId}</summary>
    <form onSubmit={async (event) => {
      event.preventDefault()
      const form = event.currentTarget
      const input = Object.fromEntries(new FormData(form))
      setError('')
      setNotice('')
      reportGuard(true)
      try {
        const updated = await invoke<RevisionReview>('record_revision_review', {
          revisionId, input: { ...input, review_of: review.latest_review_id, expires_on: input.expires_on || null },
        })
        onChange(updated)
        form.reset()
        setNotice('人工审核记录已保存。')
      } catch (cause) {
        setError(describeError(cause))
      } finally { reportGuard(false) }
    }}>
      <label>审核人 <input name="reviewer" required /></label>
      <label>核对日期 <input name="checked_on" type="date" required /></label>
      <label>通过有效期至 <input name="expires_on" type="date" /></label>
      <label>核对依据 <textarea name="evidence" required /></label>
      <label>结论 <select name="verdict" required defaultValue="">
        <option value="" disabled>选择审核结论</option>
        <option value="passed">通过</option><option value="disputed">争议</option><option value="failed">不通过</option>
      </select></label>
      <button type="submit">保存此修订的人工审核</button>
    </form>
    {notice && <p role="status">{notice}</p>}
    {error && <p role="alert">{error}</p>}
  </details>
}
