import { ContextCheck, confirmContext } from './context-check'
import { useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { invoke } from '@tauri-apps/api/core'
import type { ExactPaperMode, PaperHeader, PaperSettings, PrintPair, PrintScoring } from './composition-api'
import { blankDraft, composition } from './composition-api'
import { CompositionPaper } from './composition-paper'
import { formatScoreUnits, parseScoreUnits } from './score-units'
import { describeError } from './sqlite-api'
import type { ReportGuard } from './leave-guard'
import type { DraftToken } from './data-protection-api'
import { useAutosave } from './use-autosave'

type Selection = { revisionId: number; group: string; score: string; partScores: string; scoreEntered: boolean }
type StoredSelection = {
  revision_id: number; group: string; custom: { score_units: number; part_scores: number[] } | null
}
export type ExactDraftPayload = {
  exact_composition_version: 1
  draft: {
    title: string; previous_id: string | null; settings: PaperSettings
    mode: ExactPaperMode; items: StoredSelection[]
  }
}
type FixedPaper = {
  header: PaperHeader
  mode: ExactPaperMode
  settings: PaperSettings
  items: Array<{ selection: StoredSelection }>
}

const newToken = () => ({ id: crypto.randomUUID(), sequence: 0 })
const defaultSettings = () => ({ ...blankDraft().settings, groups: ['试题'] })
const fromStored = (item: StoredSelection): Selection => ({
  revisionId: item.revision_id, group: item.group,
  score: item.custom ? formatScoreUnits(item.custom.score_units) : '',
  scoreEntered: item.custom !== null,
  partScores: item.custom?.part_scores.map(formatScoreUnits).join(' / ') ?? '',
})
const newItem = (revisionId: number, group: string): Selection => ({ revisionId, group, score: '', partScores: '', scoreEntered: false })
const groupItems = (items: Selection[], groups: string[]) =>
  groups.flatMap((group) => items.filter((item) => item.group === group))

const modes: Record<ExactPaperMode, string> = {
  original: '原卷计分', custom: '自定义计分', practice: '无计分练习',
}

export function ExactComposition({ queued, consume, reportGuard, recovered }: {
  queued: readonly number[]
  consume: () => void
  reportGuard: ReportGuard
  recovered?: { token: DraftToken; payload: ExactDraftPayload }
}) {
  const initial = recovered?.payload.draft
  const [identity, setIdentity] = useState(recovered?.token ?? newToken)
  const [title, setTitle] = useState(initial?.title ?? '')
  const [mode, setMode] = useState<ExactPaperMode>(initial?.mode ?? 'original')
  const [settings, setSettings] = useState(initial?.settings ?? defaultSettings)
  const [selection, setSelection] = useState<Selection[]>(() => initial?.items.map(fromStored) ?? [])
  const [groupName, setGroupName] = useState('')
  const [revision, setRevision] = useState('')
  const [papers, setPapers] = useState<PaperHeader[]>([])
  const [saved, setSaved] = useState<FixedPaper | null>(null)
  const [previousId, setPreviousId] = useState<string | null>(initial?.previous_id ?? null)
  const [preview, setPreview] = useState<PrintPair | null>(null)
  const [answers, setAnswers] = useState(false)
  const [confirmed, setConfirmed] = useState(false)
  const [warnings, setWarnings] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [dirty, setDirty] = useState(Boolean(initial))
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')

  const reload = async () => setPapers(await invoke<PaperHeader[]>('list_exact_compositions'))
  const draftState = useMemo(() => {
    if (!dirty) return { payload: null, error: '' }
    try {
      const items = selection.map((item) => ({
        revision_id: item.revisionId, group: item.group,
        custom: mode === 'custom' && (item.scoreEntered || item.partScores.trim()) ? {
          score_units: parseScoreUnits(item.score),
          part_scores: item.partScores.trim() ? item.partScores.split('/').map(parseScoreUnits) : [],
        } : null,
      }))
      const payload: ExactDraftPayload = {
        exact_composition_version: 1, draft: { title, previous_id: previousId, settings, mode, items },
      }
      return { payload: {
        object_type: 'composition' as const, object_id: identity.id, base_revision: null,
        payload, attachments: [],
      }, error: '' }
    } catch (cause) {
      return { payload: null, error: describeError(cause) }
    }
  }, [dirty, identity.id, title, mode, previousId, selection, settings])
  const autosave = useAutosave(identity, draftState.payload, dirty)
  useLayoutEffect(() => reportGuard(dirty, busy, {
    discard: autosave.discard,
    flush: async () => {
      try { await autosave.flush() }
      catch (cause) {
        if (!autosave.hasSaved() || (cause as { kind?: string }).kind !== 'invalid_content') throw cause
      }
    },
  }))
  useEffect(() => { void reload().catch((cause) => setError(describeError(cause))) }, [])
  useEffect(() => {
    if (!queued.length) return
    setSelection((selected) => {
      const current = new Set(selected.map((item) => item.revisionId))
      const group = settings.groups[settings.groups.length - 1]
      return [...selected, ...queued.filter((id) => !current.has(id)).map((id) => newItem(id, group))]
    })
    setDirty(true)
    consume()
  }, [queued, consume, settings.groups])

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
    change(() => setSelection([...selection, newItem(id, settings.groups[settings.groups.length - 1])]))
    setRevision('')
    setError('')
  }

  function setItem(index: number, patch: Partial<Selection>) {
    change(() => setSelection(groupItems(
      selection.map((item, i) => i === index ? { ...item, ...patch } : item), settings.groups,
    )))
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
    setSettings(paper.settings)
    setPreviousId(paper.header.id)
    setSelection(paper.items.map(({ selection: item }) => fromStored(item)))
    setIdentity(newToken())
    setDirty(false)
    setPreview(null)
    setConfirmed(false)
    setWarnings([])
    setPreview(await composition.preview(paper.header.id))
  }

  async function save() {
    const draft = draftState.payload?.payload.draft
    if (!draft || (draft.mode === 'custom' && draft.items.some((item) => !item.custom))) {
      throw new Error('请填写每道题的有效自定义分值。')
    }
    await autosave.flush()
    const draftToken = autosave.token()
    if (!draftToken) throw new Error('请先保存精确组卷草稿。')
    await show(await invoke<FixedPaper>('save_exact_composition', { draft, draftToken, confirmation: await confirmContext(draft.items.map(x=>x.revision_id),'exact') }))
    await reload()
  }

  function reset() {
    setIdentity(newToken())
    setTitle('')
    setMode('original')
    setSettings(defaultSettings())
    setSelection([])
    setSaved(null)
    setPreviousId(null)
    setPreview(null)
    setDirty(false)
  }

  function updateGroups(groups: string[], renamed?: { from: string; to: string }) {
    change(() => {
      setSettings({ ...settings, groups })
      const items = renamed ? selection.map((item) => item.group === renamed.from
        ? { ...item, group: renamed.to } : item) : selection
      setSelection(groupItems(items, groups))
    })
  }

  function moveGroup(index: number, offset: number) {
    const reordered = [...settings.groups]
    const [group] = reordered.splice(index, 1)
    reordered.splice(index + offset, 0, group)
    updateGroups(reordered)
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
    const result = await composition.export(saved.header.id, preview.identity, warnings.length > 0, scoring, preview.paper.entries)
    setWarnings(result.warnings)
    if (result.paper && result.answers) setStatus('双 PDF 已导出。题卷 ' + result.paper + ' · 答案卷 ' + result.answers)
  }

  return <main className="panel" aria-label="精确组卷工作区">
    <h1>精确组卷</h1>
    <fieldset disabled={busy}>
      <legend>固定修订与计分方式</legend>
      <label>试卷标题 <input value={title} maxLength={160} onChange={(event) => change(() => setTitle(event.target.value))} /></label>
      <label>学科或范围 <input value={settings.scope} maxLength={160}
        onChange={(event) => change(() => setSettings({ ...settings, scope: event.target.value }))} /></label>
      {([
        ['duration_minutes', '考试时长（分钟）', 1, 1440],
        ['gap_mm', '题目间距（mm）', 0, 20],
        ['answer_space_mm', '每题作答空间（mm）', 0, 60],
      ] as const).map(([field, label, min, max]) => <label key={field}>{label} <input
        type="number" min={min} max={max} value={settings[field] ?? ''}
        onChange={(event) => {
          const value = event.target.value
          change(() => setSettings({ ...settings, [field]: !value && field === 'duration_minutes'
            ? null : Math.max(min, Math.min(max, Math.trunc(Number(value)))) }))
        }} /></label>)}
      <label>纸张 <output>A4</output></label>
      <label>计分方式 <select value={mode} onChange={(event) => change(() => setMode(event.target.value as ExactPaperMode))}>
        {Object.entries(modes).map(([id, name]) => <option value={id} key={id}>{name}</option>)}
      </select></label>
      <fieldset>
        <legend>分组</legend>
        {settings.groups.map((group, index) => <div className="actions" key={group}>
          <input aria-label={'分组 ' + (index + 1) + ' 名称'} defaultValue={group} maxLength={40}
            onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur() }}
            onBlur={(event) => {
              const name = event.target.value.trim()
              if (name === group) return
              if (!name || settings.groups.includes(name)) {
                event.target.value = group
                setError('分组名称不能为空或重复。')
                return
              }
              setError('')
              updateGroups(settings.groups.map((item) => item === group ? name : item), { from: group, to: name })
            }} />
          <button type="button" disabled={index === 0} onClick={() => moveGroup(index, -1)}>上移分组</button>
          <button type="button" disabled={index === settings.groups.length - 1} onClick={() => moveGroup(index, 1)}>下移分组</button>
          <button type="button" disabled={settings.groups.length === 1 || selection.some((item) => item.group === group)}
            onClick={() => updateGroups(settings.groups.filter((name) => name !== group))}>删除分组</button>
        </div>)}
        <label>新分组名称 <input value={groupName} maxLength={40} onChange={(event) => setGroupName(event.target.value)} /></label>
        <button type="button" disabled={!groupName.trim() || settings.groups.includes(groupName.trim()) || settings.groups.length >= 50}
          onClick={() => { updateGroups([...settings.groups, groupName.trim()]); setGroupName('') }}>添加分组</button>
      </fieldset>
      <div className="actions">
        <label>固定修订 ID <input inputMode="numeric" value={revision} onChange={(event) => setRevision(event.target.value)} /></label>
        <button type="button" onClick={add}>添加固定修订</button>
      </div>
      <ol>
        {selection.map((item, index) => <li key={item.revisionId}>
          <div className="actions">
            <ContextCheck revision={item.revisionId}/>
            <span>修订 #{item.revisionId}</span>
            <label>分组 <select value={item.group} onChange={(event) => setItem(index, { group: event.target.value })}>
              {settings.groups.map((group) => <option key={group}>{group}</option>)}
            </select></label>
            {mode === 'custom' && <>
              <label>自定义整题分 <input inputMode="decimal" value={item.score}
                onChange={(event) => setItem(index, { score: event.target.value, scoreEntered: item.scoreEntered || !!event.target.value.trim() })} /></label>
              <label>自定义小问分（可选，用 / 分隔） <input value={item.partScores} onChange={(event) => setItem(index, { partScores: event.target.value })} /></label>
            </>}
            <button disabled={selection[index - 1]?.group !== item.group} onClick={() => move(index, -1)}>上移</button>
            <button disabled={selection[index + 1]?.group !== item.group} onClick={() => move(index, 1)}>下移</button>
            <button onClick={() => change(() => setSelection(selection.filter((_, i) => i !== index)))}>移除</button>
          </div>
        </li>)}
      </ol>
      <button disabled={!selection.length || !title.trim() || !draftState.payload} onClick={() => void perform(save)}>
        {previousId ? '保存为新版精确组卷' : '保存精确组卷'}
      </button>
      <button disabled={dirty} onClick={reset}>新建空白精确组卷</button>
      {dirty && <button onClick={() => void perform(async () => { await autosave.discard(); reset() })}>放弃精确组卷草稿</button>}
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
    {draftState.error && <p role="alert">{draftState.error}。草稿保留最近有效内容。</p>}
    {dirty && autosave.status && <p role="status">{autosave.status}</p>}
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
