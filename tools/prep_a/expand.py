"""A.2 overlay. All character positions refer to unmodified PDF text, joined by form feed."""
import json
import re
import sys
from collections import Counter
from decimal import Decimal
from pathlib import Path

import pymupdf

from audit import ID, audit, check, digest, norm, positive, sha

KINDS = {'single', 'multiple', 'blank', 'calculation', 'experiment', 'reading', 'material', 'essay', 'open'}
PIN = 'b5268cc2adba4a0bff624c23b8ea71c3be0a74f184b2fb660fe5a663fe476494'


def options(raw):
    matches = list(re.finditer(r'(?m)^([A-H])(?:[.．]| (?=\S))', raw))
    labels = ''.join(m[1] for m in matches)
    check(2 <= len(labels) <= 8 and labels == 'ABCDEFGH'[:len(labels)], 'order')
    return [[m[1], raw[m.end():end].strip()] for m, end in
            zip(matches, [m.start() for m in matches[1:]] + [len(raw)])]


def compare_options(raw, ordered):
    check(options(raw) == ordered, 'option text or order')


def extract(text, loc):
    a, b = loc
    check(type(a) is int and positive(b) and 0 <= a < b <= len(text), 'span')
    return text[a:b]


def sections(text):
    result = []
    start = 1
    for m in re.finditer(r'(?m)^[一二三四]、[^\n]*?共 *(\d+) *小题[，,] *每小题 *(\d+(?:\.\d{1,2})?) *分.*', text):
        title = m[0]
        kind = 'blank' if '填空' in title else (
            'multiple' if '多项' in title or '或' in title or '多个' in title else 'single')
        end = start + int(m[1]) - 1
        result.append(dict(first=start, last=end, kind=kind, units=int(Decimal(m[2])*100),
                           page=text.count('\f', 0, m.start())+1, quote=title, offset=m.start()))
        start = end + 1
    english = re.search(r'第二部分\s+阅读[^\n]*\n第一节\s+（共15 小题；每小题2\.5 分，满分37\.5 分）', text)
    if english and re.search(r'(?m)^20\. ', text[:english.start()]):
        result.append(dict(first=21, last=35, kind='reading', units=250,
                           page=text.count('\f', 0, english.start())+1,
                           quote=english[0], offset=english.start()))
    return result


def verify_score(s, text, file, n, kind, offset):
    if s['state'] == 'unknown':
        check(s == dict(state='unknown', units=None), 'unknown')
        return
    ranges = sections(text)
    eligible = [r for r in ranges if r['offset'] <= offset]
    check(eligible and s['range'] == eligible[-1] and s['file'] == file, 'score source')
    r = eligible[-1]
    check(r['first'] <= n <= r['last'] and r['kind'] == kind, 'interval')
    check(type(s['units']) is int and s['units'] == r['units'] and s['state'] ==
          ('known' if r['units'] else 'known_zero') and digest(s['range']) == digest(r), 'units')


def validate(b, q, a):
    kind, n = b['kind'], b['number']
    check(kind in KINDS and positive(n), 'kind')
    raw = extract(q, b['loc'])
    check(raw == b['raw'] and re.match(str(n) + r'[.． ]', raw), 'number')
    if b['shared'] is not None:
        check(b['shared'][1] <= b['loc'][0] and extract(q, b['shared']).strip(), 'material')
    if kind == 'reading':
        check(b['shared'] is not None, 'reading')
    ans = b['answer']
    check(ans.strip() and extract(a, b['key']) == ans, 'answer')
    check(len(norm(extract(a, b['solution']))) >= 25 and b['solution'][0] >= b['key'][1], 'reasoning')
    if kind in ('single', 'multiple') or (kind == 'reading' and b['options']):
        compare_options(raw, b['options'])
        letters = ''.join(x[0] for x in b['options'])
        check(ans == ''.join(x for x in letters if x in ans) and
              (kind == 'multiple' or len(ans) == 1), 'choice')
    else:
        check(not b['options'] and b['rubric'] in ('unknown', 'provided')
              and b['alternatives'] in ('pending', 'allowed'), 'nonchoice')
    check(b['parts'] == re.findall(r'(?m)^[（(](\d+)[）)]', raw), 'subparts')
    if kind in ('experiment', 'calculation'):
        check(b['parts'] and b['method'].strip(), 'method')
    verify_score(b['score'], q, b['files'][0], n, kind, b['loc'][0])


def verify(root, pin, old):
    from preserve import preserve, compare, read
    preserve(old)
    audit(old, PIN)
    path = root / 'manifest.json'
    check(sha(path) == pin, 'pin')
    m = json.loads(path.read_text(encoding='utf8'))
    check(m['expectedPrevious'] == PIN and m['counts'] ==
          dict(sources=16, legacy=67, rows=133, plans=200), 'frozen scope')
    data = {}
    for k in ('sources', 'rows', 'legacy', 'plans'):
        f = root / (k + '.json')
        check(sha(f) == m['hashes'][k], 'file')
        data[k] = json.loads(f.read_text(encoding='utf8'))
        check(positive(m['counts'][k]) and len(data[k]) == m['counts'][k], 'count')
    check(len(data['sources']) == 16 and len(data['rows']) == 133, 'scope')
    check(data['sources'][:5] == read(old/'sources.json'), 'old sources')
    check(len({(s['year'], s['region'], s['subject']) for s in data['sources']}) == 16, 'paper identity')
    used, seen, hashes, positions = set(), set(), set(), set()
    old_revisions = read(old/'revisions.json')
    frozen_ids = {x['revision'] for x in old_revisions} | {x['id'] for x in read(old/'reviews.json')}
    frozen_ids |= {x['old'] for x in read(old/'lineage.json')}
    frozen_ids |= {x['id'] for x in read(old.parent/'checkpoint/occurrences/records.json')}
    frozen_ids |= {x['revision'] for x in read(old.parent/'checkpoint/revisions/records.json')}

    def register(x):
        check(re.fullmatch(ID, x) and x not in used, 'id')
        used.add(x)

    sources, docs = {}, {}
    for s in data['sources']:
        register(s['paper'])
        sources[s['paper']] = s
        check(s['rights'] in ('PERSONAL_ONLY', 'PERSONAL_ONLY 禁止外发') and len(s['files']) == 2, 'rights')
        for f in s['files']:
            register(f['id'])
            path = root.parent / f['file']
            check(path.name == f['file'] and sha(path) == f['sha256'] and f['sha256'] not in hashes, 'pdf')
            hashes.add(f['sha256'])
            with pymupdf.open(path) as doc:
                check(len(doc) == f['pages'], 'pages')
                docs[f['id']] = '\f'.join(p.get_text() for p in doc)
    for r in data['legacy'] + data['rows']:
        b, v = r['body'], r['review']
        for x in (r['logical'], r['revision'], r['occurrence'], v['id']):
            register(x)
        check(v['actor'] == 'AI' and v['human'] is None and v['reason'].strip() and
              v['revision'] == r['revision'] and v['hash'] == digest(b) == r['after']
              and v['status'] in ('consistent', 'disputed', 'pending'), 'review')
        check(b['files'] == [f['id'] for f in sources[b['paper']]['files']], 'binding')
        q, a = [docs[f] for f in b['files']]
        pos = b['paper'], b['number']
        check(pos not in positions, 'position')
        positions.add(pos)
        if 'oldHash' in r:
            verify_legacy(b, q)
        else:
            check(not frozen_ids.intersection([r['logical'], r['revision'], r['occurrence'], v['id']]),
                  'historical identity reuse')
            validate(b, q, a)
            check(b['number'] <= sources[b['paper']]['numbers'] and
                  b['pages'] == [[text.count('\f', 0, l)+1, text.count('\f', 0, h)+1]
                                 for text, (l, h) in [(q,b['loc']),(a,b['key']),(a,b['solution'])]], 'pages')
            if b['options']:
                check(re.search('故(?:本题)?选[:]?'+b['answer']+'(?![ABCD])',
                                norm(extract(a, b['solution']))), 'key mismatch')
            check(v['date'] == '2026-12-13' and v['name'] == 'Codex' and len(v['reason']) >= 8
                  and v['decision'] == digest({k: x for k, x in v.items() if k != 'decision'}), 'review digest')
            check(v['answer'] == v['status'] and v['analysis'] == v['status']
                  and v['source'] == 'PDF' and r['before'] is None, 'initial review')
        key = norm(re.sub(r'^\d+[.． ]', '', b['raw']))
        check(key not in seen, 'duplicate')
        seen.add(key)
    check({s for s, n in positions} == set(sources), 'unused source')
    rows = data['legacy'] + data['rows']
    check(data['plans'] == [dict(logical=r['logical'], blocked=True, classification=None,
                                 latest='pending', history='not_authorized') for r in rows], 'plan')
    check(all('oldHash' not in r for r in data['rows']), 'legacy bypass')
    heads = {r['logical']: r for r in json.loads((old/'revisions.json').read_text(encoding='utf8'))}
    check(set(heads) == {r['logical'] for r in data['legacy']}, 'history')
    before = {k: v['after'] for k, v in heads.items()}
    combined = {r['logical']: r.get('oldHash', r['after']) for r in rows}
    compare(before, combined, m['allowed'])
    check(digest(m['allowed']) == digest({r['logical']: r['after'] for r in data['rows']}), 'allowlist digest')
    old_views = {v['revision']: v for v in read(old/'reviews.json')}
    old_occ = {o['logical']: o['id'] for o in read(old/'occurrences.json')}
    for r in data['legacy']:
        v = old_views[r['revision']]
        check(r['occurrence'] == old_occ[r['logical']] and r['review']['id'] == v['id']
              and r['review']['status'] == v['conclusion'] and r['review']['reason'] == v['reason'], 'old view')
        h = heads[r['logical']]
        p = h['body']['parts'][0]
        b = r['body']
        check(r['oldHash'] == h['after'] and r['revision'] == h['revision']
              and b['raw'] == h['body']['raw'] and b['options'] == [[k, v.strip()] for k, v in p['options'].items()]
              and b['number'] == p['number'] and b['paper'] == h['body']['source']['paper']
              and b['score']['units'] == h['body']['score']['units'], 'legacy')
    check(len(hashes) == 32, 'files')
    print(len(rows), len(hashes), Counter(r['review']['status'] for r in rows),
          Counter(r['body']['kind'] for r in rows), Counter(r['body']['score']['state'] for r in rows))


def verify_legacy(b, q):
    raw = b['raw']
    check(raw == extract(q, b['loc']), 'old text')
    expected = options(raw)
    if all(not v for k, v in expected):
        check(b['number'] == 3 and b['loc'][0] < q.index('\f') < b['loc'][1], 'figure')
        expected = [[k, '原卷第2页顶部曲线图 ' + k] for k, v in expected]
    check(expected == b['options'], 'old options')
    verify_score(b['score'], q, b['files'][0], b['number'], b['kind'], b['loc'][0])


if __name__ == '__main__':
    verify(Path(sys.argv[1]), sys.argv[2], Path(sys.argv[3]))
