"""Offline A.1 audit. Supply a manifest digest obtained OUTSIDE the snapshot."""
import datetime
import hashlib
import json
import re
import sys
import unicodedata
from collections import Counter
from decimal import Decimal
from pathlib import Path

import pymupdf

TABLES = ('papers', 'sources', 'questions', 'occurrences', 'revisions',
          'reviews', 'scores', 'plans', 'lineage')
ID = r'prepA:[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}'


def check(ok, reason):
    if not ok:
        raise ValueError(reason)


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def digest(value):
    return hashlib.sha256(json.dumps(value, ensure_ascii=False, sort_keys=True,
                                     separators=(',', ':')).encode()).hexdigest()


def norm(text):
    return re.sub(r'\s+', '', unicodedata.normalize('NFKC', text))


def positive(x):
    return type(x) is int and x > 0


def span(pages, bounds):
    a, b = bounds
    check(positive(a) and positive(b) and a <= b <= len(pages), 'page range')
    return ''.join(pages[a-1:b])


def old_options(raw, part):
    # The frozen format has four labels. Keep PDF extraction order, including math symbols.
    fields = list(part['options'].items())
    check([k for k, v in fields] == list('ABCD'), 'label order')
    start = raw.index(part['stem']) + len(part['stem'])
    tail = raw[start:].strip()
    if all(v.strip() == '原卷第2页顶部曲线图 ' + k for k, v in fields):
        check(part['number'] == 3 and re.fullmatch(r'A\.B\.C\.D\.', norm(tail)), 'figure labels')
        return
    for label, value in fields:
        m = re.match(label + r'(?:[.．]| )', tail)
        check(m and tail[m.end():].lstrip().startswith(value.strip()), 'option binding')
        tail = tail[m.end():].lstrip()[len(value.strip()):].strip()
    check(not tail, 'unbound text')


def score_check(score, parts, pdf, evidence):
    state, units, mode = score['state'], score['units'], score['mode']
    check(type(score['partUnits']) is list, 'part units')
    if state == 'unknown':
        check(mode == 'original' and units is None and score['page'] is None
              and score['evidence'] is None and not score['partUnits']
              and evidence == [], 'unknown')
        return
    check(type(units) is int and units >= 0 and state == ('known' if units else 'known_zero'), 'units')
    check(positive(score['page']) and score['page'] <= len(pdf), 'score page')
    check(len(parts) == len(evidence) and evidence, 'score coverage')
    check(len({p['number'] for p in parts}) == len(parts), 'duplicate part')
    values = []
    for p, item in zip(parts, evidence, strict=True):
        page, quote = item['page'], item['quote']
        check(positive(page) and page <= len(pdf) and norm(quote)
              and norm(quote) in norm(pdf[page-1]), 'quote')
        check(item['kind'] == 'question' and positive(item['number'])
              and item['number'] == p['number'], 'rubric')
        m = re.search(r'共(\d+)小题,每小题(\d+(?:\.\d{1,2})?)分', norm(quote))
        headers = list(re.finditer(r'共(\d+)小题,每小题(\d+(?:\.\d{1,2})?)分',
                                   norm(''.join(pdf))))
        check(m and headers, 'section')
        prior = norm(''.join(pdf[:page-1])) + norm(pdf[page-1]).split(norm(quote), 1)[0]
        first = 1 + sum(int(h[1]) for h in headers if h.end() <= len(prior))
        check(first <= p['number'] < first + int(m[1]), 'section')
        values.append(int(Decimal(m[2]) * 100))
    check(score['page'] == evidence[0]['page'] and score['evidence'] == evidence[0]['quote'], 'locator')
    if mode == 'DerivedFromParts':
        check(len(parts) > 1 and all(type(u) is int for u in score['partUnits'])
              and score['partUnits'] == values and units == sum(values), 'sum')
    else:
        check(mode == 'original' and not score['partUnits'] and values == [units], 'original')


def chain(rows):
    by_id = {r['revision']: r for r in rows}
    previous = None
    for r in rows:  # chronological within each logical identity
        check(r['parent'] == previous and r['before'] == (by_id[previous]['after'] if previous else None),
              'parent')
        check(r['after'] == digest(r['body']) and r['before'] != r['after'], 'revision hash')
        previous = r['revision']
    return rows[-1]


def audit(root, pin):
    root = Path(root)
    manifest = root / 'manifest.json'
    check(sha(manifest) == pin, 'external pin')
    load = lambda path: json.loads(path.read_text(encoding='utf8'))
    m = load(manifest)
    tables = {k: load(root / (k + '.json')) for k in TABLES}
    files = [f for s in tables['sources'] for f in s['files']]
    counts = m['expected']
    check(set(counts) == set(TABLES) | {'files'}, 'count keys')
    for key, rows in dict(tables, files=files).items():
        check(type(rows) is list and positive(counts[key]) and len(rows) == counts[key], 'count ' + key)
    used = set()

    def register(value):
        check(re.fullmatch(ID, value) and value not in used, 'identity')
        used.add(value)

    for value in tables['papers'] + tables['questions']:
        register(value)
    papers = {s['paper']: s for s in tables['sources']}
    check(len(papers) == len(tables['papers']) and set(papers) == set(tables['papers']), 'paper set')
    check(len({(s['year'], s['region'], s['subject'], s['exam']) for s in papers.values()})
          == len(papers), 'paper duplicate')
    pdf = {}
    check(len({f['sha256'] for f in files}) == len(files), 'file duplicate')
    for f in files:
        register(f['id'])
        path = root.parent / f['file']
        check(path.name == f['file'] and path.suffix == '.pdf' and sha(path) == f['sha256'], 'PDF hash')
        with pymupdf.open(path) as doc:
            check(doc.is_pdf and positive(f['pages']) and len(doc) == f['pages'], 'PDF pages')
            pdf[f['id']] = [page.get_text() for page in doc]
    for s in papers.values():
        check([f['role'] for f in s['files']] == ['original', 'reference+analysis'], 'roles')
    groups = {q: [] for q in tables['questions']}
    for r in tables['revisions']:
        register(r['revision'])
        check(r['logical'] in groups, 'orphan')
        groups[r['logical']].append(r)
    check({x['source']['paper'] for x in tables['occurrences']} == set(papers), 'unused paper')
    check(all(groups.values()), 'missing revision')
    heads = {k: chain(v) for k, v in groups.items()}
    for key in ('occurrences', 'plans', 'lineage'):
        check(Counter(x['logical'] for x in tables[key]) == Counter(groups.keys()), key)
    for x in tables['plans']:
        check(x['classification'] is None and x['latest'] == 'pending' and x['blocked'] is True
              and x['history'] == 'not_authorized', 'premature merge')
    for x in tables['lineage']:
        check(re.fullmatch(ID, x['old']) and x['reason'].strip() and x['source'] ==
              heads[x['logical']]['body']['source'], 'lineage')
    seen = set()
    signatures = set()
    for x in tables['occurrences']:
        register(x['id'])
        r = heads[x['logical']]
        b = r['body']
        check(x['revision'] == r['revision'] and x['source'] == b['source'], 'occurrence')
        for n in x['source']['numbers']:
            key = (x['source']['paper'], n)
            check(key not in seen, 'position')
            seen.add(key)
        sig = [norm(b['shared'])] + [[norm(re.sub(r'^\d+[.．]', '', p['stem'])),
                                     sorted(norm(v) for v in p['options'].values())] for p in b['parts']]
        check(digest(sig) not in signatures, 'duplicate')
        signatures.add(digest(sig))
    revisions = {r['revision']: r for r in tables['revisions']}
    for key in ('scores', 'reviews'):
        check(Counter(x['revision'] for x in tables[key]) == Counter(revisions.keys()), key)
    reviews = {v['revision']: v for v in tables['reviews']}
    scores = {v['revision']: v for v in tables['scores']}
    stats = Counter()
    for rid, r in revisions.items():
        b, ev, v = r['body'], scores[rid], reviews[rid]
        src, parts = b['source'], b['parts']
        s = papers[src['paper']]
        qid, aid = src['files']
        check([qid, aid] == [f['id'] for f in s['files']], 'files')
        qtext, atext = span(pdf[qid], src['Q']), span(pdf[aid], src['A'])
        check(norm(b['raw']) and norm(b['raw']) in norm(qtext) and norm(b['shared']) in norm(qtext), 'text')
        check(all(positive(n) for n in src['numbers']), 'positive numbers')
        check(parts and src['numbers'] == [p['number'] for p in parts], 'parts')
        for p in parts:
            n, ans = p['number'], p['answer']
            check(positive(n) and n in s['numbers'] and norm(p['stem']) in norm(b['raw'])
                  and re.match(str(n) + r'[.．]', p['stem']), 'stem')
            check(set(p['options']) == set('ABCD') and all(norm(t) for t in p['options'].values())
                  and re.fullmatch('[ABCD]+', ans) and ans == ''.join(sorted(set(ans))), 'options')
            old_options(b['raw'], p)
            check(ev['type'] in ('single', 'multiple') and (ev['type'] != 'single' or len(ans) == 1), 'type')
        analysis = b['analysis']
        check(norm(analysis) in norm(atext) and len(norm(analysis)) >= 25
              and re.findall('故(?:本题)?选([ABCD]+)', analysis) == [p['answer'] for p in parts], 'analysis')
        # Check the reference key preceding this explanation, independently of its closing text.
        prefix = norm(atext).split(norm(analysis), 1)[0]
        key = prefix.rsplit('【答案】', 1)
        check(len(key) == 2, 'reference missing')
        for p in parts:
            label = str(p['number'])
            keytext = key[1].split('【', 1)[0]
            match = re.search(r'(?<!\d)' + label + r'\.([ABCD]+)', keytext)
            check((match[1] if match else keytext) == p['answer'], 'reference key')
        check(ev['file'] == qid and ev['source'] == src and digest(ev['score']) == digest(b['score']), 'score file')
        score_check(b['score'], parts, pdf[qid], ev['items'])
        register(v['id'])
        check(v['hash'] == r['after'] and v['actor'] == 'AI' and v['name'] == 'Codex'
              and v['human'] is None, 'review binding')
        date = datetime.date.fromisoformat(v['date'])
        check(m['start'] <= date.isoformat() <= m['end'] and v['date'] == date.isoformat(), 'date')
        check(v['answerField'] is True and v['analysisField'] is True
              and v['reference'] in ('aligned', 'pending', 'conflict') and type(v['complete']) is bool
              and v['score'] == b['score']['state'], 'fields')
        check(v['basis'].strip() and v['basis'] == rid + '/' + r['after']
              and len(v['reason'].strip()) >= 8 and v['conclusion'] in ('consistent', 'disputed', 'failed')
              and v['reasoning'] in ('consistent', 'disputed', 'failed'), 'review')
        check(v['decision'] == digest({k: val for k, val in v.items() if k != 'decision'}), 'decision')
        if heads[r['logical']] is r:
            stats['answer_' + v['conclusion']] += 1
            stats['verified'] += int(v['complete'] and v['reasoning'] == 'consistent'
                                     and v['reference'] == 'aligned' and v['conclusion'] == 'consistent')
            stats[v['score']] += 1
    check(set(m['hashes']) == set(TABLES) and all(sha(root / (k + '.json')) == m['hashes'][k]
                                                for k in TABLES), 'table fingerprint')
    return dict(counts=counts, results=dict(stats))


if __name__ == '__main__':
    print(json.dumps(audit(*sys.argv[1:])))
