(() => {
  if (window.__knowpaperSmokeStarted) return
  window.__knowpaperSmokeStarted = true
  const invoke = (name, args = {}) => window.__TAURI_INTERNALS__.invoke(name, args)
  const check = (condition, message) => { if (!condition) throw new Error(message) }
  const doc = (text) => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] })
  const equal = (left, right) => JSON.stringify(left) === JSON.stringify(right)

  async function run() {
    const schema = await invoke('database_status')
    if (window.__knowpaperExactPhase === 'upgrade') {
      check(schema === 9, 'Isolated starting library must be Schema 9')
      const backup = await invoke('upgrade_exact_schema')
      check((await invoke('protection_status')).phase === 'pending', 'Expected pending upgrade')
      return { ok: true, schema, backup }
    }
    check(schema === 10, 'Expected Schema 10 after restart')
    const root = await invoke('protection_status')
    check(root.phase === 'complete' && root.previous && root.previous !== root.directory, 'Expected separate upgraded library')
    if (window.__knowpaperExactPhase === 'verify-upgrade') return { ok: true, schema, root }

    const historicalQuestion = 'ci-macos-historical-quarter'
    const quarter = await invoke('current_exact_revision', { questionId: 'public-exact-fixture-q2' })
    check(quarter.source_snapshot.length === 1 && quarter.content.original_score.score_units === 25, 'Expected bound 0.25-point fixture')
    const file = quarter.source_snapshot[0]
    const legacy = await invoke('create_question', { questionId: historicalQuestion, subjectId: 'math',
      contentJson: JSON.stringify({ schema_version: 1, question_type: 'fixture', score: 0, stem: doc('MAC-HISTORICAL-STEM'), parts: [] }),
    })
    const link = { file_id: file.paper_file_id, source_key: 'ci-macos-history', regions: [file.occurrences[0].region] }
    await invoke('link_paper_regions', { questionId: historicalQuestion, link, correct: false })
    const evidence = { ...quarter.content.original_score.evidence, basis: 'Initial synthetic quarter-point rubric' }
    const reviewed = { schema_version: 3, question_type: 'fixture',
      original_score: { state: 'known', score_units: 25, evidence }, stem: doc('MAC-HISTORICAL-STEM'),
      answer: doc('MAC-HISTORICAL-ANSWER'), parts_cover_total: false, parts: [],
    }
    const record = { historical_revision_id: legacy.id, part_id: null, stored_points: 0,
      reason: 'Unverified legacy placeholder', verifier: 'Synthetic Mac operator', independent_evidence: 'Quarter point in original fixture region',
    }
    const save = (expectedCurrent, content, options = {}) => invoke('save_exact_question', {
      questionId: historicalQuestion, expectedCurrent, contentJson: JSON.stringify(content), ...options,
    })
    const first = await save(legacy.id, reviewed, { historicalChecks: [record] })
    const [x0, y0, x1, y1] = link.regions[0].rect
    const corrected = { ...link, regions: [{ ...link.regions[0], rect: [x0, y0, x1, Math.max((y0 + y1) / 2, y1 - 0.005)] }] }
    await invoke('link_paper_regions', { questionId: historicalQuestion, link: corrected, correct: true })
    for (const flags of [{}, { historicalChecks: [record] }]) {
      const error = await save(first.id, reviewed, flags).then(() => null, cause => cause)
      check(error?.kind === 'invalid_content', 'P1-09 source change accepted stale or omitted evidence')
    }
    const retained = await save(first.id, reviewed, { retainHistoricalSources: true })
    check(equal(retained.source_snapshot, first.source_snapshot) && !retained.historical_verifications, 'Expected original evidence and no new check')
    const current = await save(retained.id, { ...reviewed, original_score: {
      ...reviewed.original_score, evidence: { ...evidence, basis: 'Rubric checked after the region correction' },
    } }, { historicalChecks: [{ ...record, independent_evidence: 'Independently confirmed quarter-point after region correction' }] })
    check(equal(current.historical_verifications[0].source.occurrences[0].region, corrected.regions[0]), 'Expected newly verified region')
    check(equal(await invoke('read_exact_revision', { revisionId: first.id }), first), 'Earlier revision changed')

    const qDraft = await invoke('load_draft', { id: 'ab37cd49-1a35-4a37-a943-807cb9e02013' })
    const cDraft = await invoke('load_draft', { id: 'ab37cd49-1a35-4a37-a943-807cb9e02014' })
    check(qDraft.content.schema_version === 3 && qDraft.content.original_score.state === 'unknown', 'Exact question draft missing after restart')
    check(cDraft.draft.mode === 'practice' && cDraft.resources.length === 4, 'Exact composition draft missing after restart')

    const papers = await invoke('list_exact_compositions')
    const pairs = {}
    for (const [mode, title] of [['original', 'Original'], ['practice', 'Practice']]) {
      const id = papers.find(paper => paper.title === title + ' exact cross-platform fixture')?.id
      check(id, 'Missing ' + mode + ' composition')
      const preview = await invoke('preview_composition', { id })
      const expected = mode === 'original' ? 2275 : undefined
      check(preview.paper.total_units === expected && preview.answers.total_units === expected, 'Unexpected ' + mode + ' total')
      const scoring = mode === 'original' ? { mode: 'exact_pair', confirmation: {
        paper_id: id, identity: preview.identity, mode, total_units: expected,
      } } : { mode: 'practice' }
      const request = { id, identity: preview.identity, confirmed: false, scoring }
      const warning = await invoke('export_composition', request)
      check(warning.warnings.some(message => message.includes('16 × 16')), 'Expected warning for the small public fixture image')
      check(!warning.paper && !warning.answers, 'Warning must precede publishing PDFs')
      pairs[mode] = await invoke('export_composition', { ...request, confirmed: true })
      check(pairs[mode].paper && pairs[mode].answers, 'Expected both PDF paths')
    }
    const single = {}
    for (const kind of ['paper', 'answers']) {
      const snapshot = await invoke('preview_single_question', { kind, revisionId: current.id })
      check(snapshot.total_units === 25, 'Wrong single-question score')
      single[kind] = await invoke('export_pdf', { kind, longSample: false, revisionId: current.id, identity: snapshot.identity })
    }
    return { ok: true, schema, historical: { first: first.id, retained: retained.id, current: current.id }, draftsRecovered: 2, pairs, single }
  }

  run().then(result => { window.__knowpaperSmokeResult = result }, error => {
    window.__knowpaperSmokeResult = { ok: false, error: error?.message ?? String(error) }
  })
})()
