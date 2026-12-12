"""Read-only checkpoint audit. Stdout includes private identifiers in detail mode."""
import hashlib
import itertools
import json
import re
import sys
import unicodedata
from collections import Counter
from pathlib import Path


def require(ok, label):
    if not ok:
        raise ValueError(label)


def digest(body):
    data = json.dumps(body, ensure_ascii=False, sort_keys=True, separators=(',', ':'))
    return hashlib.sha256(data.encode()).hexdigest()


def validate_score(score, count):
    units = score['units']
    state = score['state']
    require(score['mode'] in ('original', 'DerivedFromParts'), 'custom excluded')
    if state == 'unknown':
        require(units is None and not score['partUnits'], 'unknown')
        return
    require(type(units) is int and units >= 0 and state == ('known' if units else 'known_zero'), 'units')
    require(score['page'] and score['evidence'], 'missing evidence')
    if score['mode'] == 'DerivedFromParts':
        parts = score['partUnits']
        require(len(parts) == count and all(type(p) is int and p >= 0 for p in parts)
                and sum(parts) == units, 'parts')


def normalize(text):
    text = re.sub(r'第\d+ 页/共\d+ 页|学科网（北京）股份有限公司', '', text)
    return re.sub(r'\s+', '', unicodedata.normalize('NFKC', text))


def signature(body):
    return [normalize(body['shared'])] + [
        [normalize(re.sub(r'^\d+[.．]', '', p['stem'])),
         sorted(normalize(x) for x in p['options'].values())] for p in body['parts']]


def grams(s):
    return set(zip(s, s[1:]))


def audit(root):
    def read(name):
        return json.loads((root / name / 'records.json').read_text(encoding='utf8'))

    sources = read('source-register')
    papers = {s['paper']: s for s in sources}
    require(len(papers) == len(sources) == len(set(read('paper-identities'))), 'papers')
    require(len({(s['year'], s['region'], s['subject'], s['exam']) for s in sources})
            == len(sources), 'edition review')
    files = [f for s in sources for f in s['files']]
    require(len(files) == len(set(f['sha256'] for f in files)) == len(set(f['id'] for f in files)), 'files')
    for f in files:
        path = Path(f['file'])
        require(path.name == str(path) and path.suffix == '.pdf', 'filename')
        require(hashlib.sha256((root.parent / path).read_bytes()).hexdigest() == f['sha256'], 'bytes')
    rows = read('revisions')
    reviews = read('review-history')
    require(len(rows) == len(set(r['revision'] for r in rows)) == len(set(read('question-identities'))), 'count')
    seen = set()
    signatures = {}
    counts = Counter()
    for r, review, occ, ev, plan in zip(rows, reviews, read('occurrences'), read('score-evidence'),
                                         read('merge-plan'), strict=True):
        b = r['body']
        src = b['source']
        paper = papers[src['paper']]
        require(r['revision'] == review['revision'] == occ['revision'] == ev['revision']
                and review['hash'] == r['after'] == digest(b), 'binding')
        require(r['logical'] == occ['logical'] == plan['logical'] and plan['classification'] is None
                and plan['blocked'] and plan['latest'] == 'pending', 'merge')
        require(src == occ['source'] == ev['source'] and b['score'] == ev['score']
                and src['files'] == [f['id'] for f in paper['files']], 'source')
        require(src['numbers'] == [p['number'] for p in b['parts']], 'numbers')
        for p in b['parts']:
            key = src['paper'], p['number']
            require(key not in seen and key[1] in paper['numbers'], 'occurrence')
            seen.add(key)
            require(p['stem'] and set(p['options']) == set('ABCD') and all(x.strip() for x in p['options'].values())
                    and re.fullmatch('[ABCD]+', p['answer']), 'fields')
        validate_score(b['score'], len(b['parts']))
        counts[b['score']['state']] += 1
        counts[b['score']['mode']] += 1
        counts[paper['subject']] += 1
        counts[review['answer']] += 1
        counts[review['analysis']] += 1
        require(re.findall('故(?:本题)?选([ABCD]+)', b['analysis']) == [p['answer'] for p in b['parts']], 'analysis')
        signatures[r['logical']] = signature(b)
    require(set(signatures) == set(read('question-identities')) and len(signatures) == len(rows), 'logical')
    require(len(set(map(digest, signatures.values()))) == len(rows), 'exact duplicate')
    pairs = []
    for (i, a), (j, b) in itertools.combinations(signatures.items(), 2):
        def flattened(x):
            return x[0] + ''.join(s + ''.join(o) for s, o in x[1:])
        x, y = grams(flattened(a)), grams(flattened(b))
        pairs.append((len(x & y) / max(1, len(x | y)), i, j))
    return dict(papers=len(papers), files=len(files), questions=len(rows), numbers=len(seen),
                comparisons=len(pairs), counts=counts), sorted(pairs, reverse=True)


if __name__ == '__main__':
    summary, pairs = audit(Path(sys.argv[1]))
    print(json.dumps(pairs if '--detail' in sys.argv else summary, ensure_ascii=False))
