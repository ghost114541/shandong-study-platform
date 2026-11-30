import { useEffect, useLayoutEffect, useState } from 'react'
import { invoke } from '@tauri-apps/api/core'
import type { ExactPaperMode, PaperHeader, PrintPair, PrintScoring } from './composition-api'
import { blankDraft, composition } from './composition-api'
import { CompositionPaper } from './composition-paper'
import { formatScoreUnits, parseScoreUnits } from './score-units'
import { describeError } from './sqlite-api'
import type { ReportGuard } from './leave-guard'

type Selection = { revisionId: number; score: string; partScores: string }
type FixedPaper = {
  header: PaperHeader
  mode: ExactPaperMode
  items: Array<{ selection: {
    revision_id: number; custom: { score_units: number; part_scores: number[] } | null
  } }>
}

const modes: Record<ExactPaperMode, string> = {
  original: '原卷计分', custom: '自定义计分', practice: '无计分练习',
}

export function ExactComposition({ queued, consume, reportGuard }: {
  queued: readonly number[]
  consume: () => void
  reportGuard: ReportGuard
}) {
  const [title, setTitle] = useState('')
  const [mode, setMode] = useState<ExactPaperMode>('original')
  const [selection, setSelection] = useState<Selection[]>([])
  const [revision, setRevision] = useState('')
  const [papers, setPapers] = useState<PaperHeader[]>([])
  const [saved, setSaved] = useState<FixedPaper | null>(null)
  const [previousId, setPreviousId] = useState<string | null>(null)
  const [preview, setPreview] = useState<PrintPair | null>(null)
  const [answers, setAnswers] = useState(false)
  const [confirmed, setConfirmed] = useState(false)
  const [warnings, setWarnings] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')

  const reload = async () => setPapers(await invoke<PaperHeader[]>('list_exact_compositions'))
  useLayoutEffect(() => reportGuard(dirty, busy))
  useEffect(() => { void reload().catch((cause) => setError(describeError(cause))) }, [])
  useEffect(() => {
    if (!queued.length) return
    setSelection((selected) => {
      const current = new Set(selected.map((item) => item.revisionId))
      return [...selected, ...queued.filter((id) => !current.has(id)).map((revisionId) => ({
        revisionId, score: '', partScores: '',
      }))]
    })
    setDirty(true)
    consume()
  }, [queued, consume])

  function change(action: () => void) {
    action()
    setDirty(true)
    setConfirmed(false)
    setWarnings([])
    setPreview(null)
  }

  async function perform(action: () => Promise<void>) {
    setBusy(true)
    setError('')
    setStatus('')
    try { await action() }
    catch (cause) { setError(describeError(cause)) }
    finally { setBusy(false) }
  }

  function add() {
    const id = Number(revision)
    if (!/^\d+$/.test(revision) || !Number.isSafeInteger(id) || id < 1) {
      setError('请输入有效的修订 ID。')
      return
    }
    if (selection.some(({ revisionId }) => revisionId === id)) {
      setError('此修订已在组卷中。')
      return
    }
    change(() => setSelection([...selection, { revisionId: id, score: '', partScores: '' }]))
    setRevision('')
    setError('')
  }

  function setItem(index: number, patch: Partial<Selection>) {
    change(() => setSelection(selection.map((item, i) => i === index ? { ...item, ...patch } : item)))
  }

  function move(index: number, offset: number) {
    const reordered = [...selection]
    const [item] = reordered.splice(index, 1)
    reordered.splice(index + offset, 0, item)
    change(() => setSelection(reordered))
  }

  async function show(paper: FixedPaper) {
    setSaved(paper)
    setTitle(paper.header.title)
    setMode(paper.mode)
    setPreviousId(paper.header.id)
    setSelection(paper.items.map(({ selection: item }) => ({
      revisionId: item.revision_id,
      score: item.custom ? formatScoreUnits(item.custom.score_units) : '',
      partScores: item.custom?.part_scores.map(formatScoreUnits).join(' / ') ?? '',
    })))
    setDirty(false)
    setPreview(null)
    setConfirmed(false)
    setWarnings([])
    setPreview(await composition.preview(paper.header.id))
  }

  async function save() {
    const group = '试题'
    const items = selection.map((item) => ({
      revision_id: item.revisionId,
      group,
      ...(mode === 'custom' ? { custom: {
        score_units: parseScoreUnits(item.score),
        part_scores: item.partScores.trim() ? item.partScores.split('/').map(parseScoreUnits) : [],
      } } : {}),
    }))
    await show(await invoke<FixedPaper>('save_exact_composition', { draft: {
      title, previous_id: previousId, settings: { ...blankDraft().settings, groups: [group] }, mode, items,
    } }))
    await reload()
  }

  async function exportPair() {
    if (!saved || !preview) return
    const total = preview.paper.total_units
    let scoring: PrintScoring = { mode: 'practice' }
    if (saved.mode !== 'practice') {
      if (!confirmed || total === undefined) throw new Error('请确认固定组卷及其精确总分。')
      scoring = { mode: 'exact_pair', confirmation: {
        mode: saved.mode, paper_id: saved.header.id, identity: preview.identity, total_units: total,
      } }
    }
    const result = await composition.export(saved.header.id, preview.identity, warnings.length > 0, scoring)
    setWarnings(result.warnings)
    if (result.paper && result.answers) setStatus('双 PDF 已导出。题卷 ' + result.paper + ' · 答案卷 ' + result.answers)
  }

  return <main className="panel" aria-label="精确组卷工作区">
    <h1>精确组卷</h1>
    <fieldset disabled={busy}>
      <legend>固定修订与计分方式</legend>
      <label>试卷标题 <input value={title} onChange={(event) => change(() => setTitle(event.target.value))} /></label>
      <label>计分方式 <select value={mode} onChange={(event) => change(() => setMode(event.target.value as ExactPaperMode))}>
        {Object.entries(modes).map(([id, name]) => <option value={id} key={id}>{name}</option>)}
      </select></label>
      <div className="actions">
        <label>固定修订 ID <input inputMode="numeric" value={revision} onChange={(event) => setRevision(event.target.value)} /></label>
        <button type="button" onClick={add}>添加固定修订</button>
      </div>
      <ol>
        {selection.map((item, index) => <li key={item.revisionId}>
          <div className="actions">
            <span>修订 #{item.revisionId}</span>
            {mode === 'custom' && <>
              <label>自定义整题分 <input inputMode="decimal" value={item.score} onChange={(event) => setItem(index, { score: event.target.value })} /></label>
              <label>自定义小问分（可选，用 / 分隔） <input value={item.partScores} onChange={(event) => setItem(index, { partScores: event.target.value })} /></label>
            </>}
            <button disabled={index === 0} onClick={() => move(index, -1)}>上移</button>
            <button disabled={index === selection.length - 1} onClick={() => move(index, 1)}>下移</button>
            <button onClick={() => change(() => setSelection(selection.filter((_, i) => i !== index)))}>移除</button>
          </div>
        </li>)}
      </ol>
      <button disabled={!selection.length || !title.trim() || !dirty} onClick={() => void perform(save)}>
        {previousId ? '保存为新版精确组卷' : '保存精确组卷'}
      </button>
      <button disabled={dirty} onClick={() => {
        setTitle('')
        setMode('original')
        setSelection([])
        setSaved(null)
        setPreviousId(null)
        setPreview(null)
      }}>新建空白精确组卷</button>
      <label>已保存精确组卷 <select value={saved?.header.id ?? ''} disabled={dirty} onChange={(event) => {
        const id = event.target.value
        if (id) void perform(async () => show(await invoke<FixedPaper>('read_exact_composition', { id })))
      }}>
        <option value="">选择组卷</option>
        {papers.map((paper) => <option value={paper.id} key={paper.id}>{paper.title} · {paper.id.slice(0, 8)}</option>)}
      </select></label>
    </fieldset>
    {busy && <p role="status">正在处理精确组卷…</p>}
    {error && <p role="alert">{error}</p>}
    {status && <p role="status">{status}</p>}
    {preview && !dirty && <section>
      <div className="actions">
        <button disabled={busy} onClick={() => setAnswers(!answers)}>{answers ? '预览题卷' : '预览答案卷'}</button>
        {mode !== 'practice' && preview.paper.total_units !== undefined && <label>
          <input type="checkbox" checked={confirmed} disabled={busy} onChange={(event) => setConfirmed(event.target.checked)} />
          确认{modes[mode]}总分 {formatScoreUnits(preview.paper.total_units)} 分及当前固定试题
        </label>}
        <button disabled={busy || (mode !== 'practice' && !confirmed)} onClick={() => void perform(exportPair)}>
          {warnings.length ? '确认提示并导出双 PDF' : '导出精确双 PDF'}
        </button>
      </div>
      {mode === 'original' && preview.paper.total_units === undefined && <p>原卷总分仍未知。请核对分值或打开无计分练习模式另存。</p>}
      {warnings.map((warning) => <p role="alert" key={warning}>{warning}</p>)}
      <CompositionPaper snapshot={answers ? preview.answers : preview.paper} />
    </section>}
  </main>
}
