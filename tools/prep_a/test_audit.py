"""Original synthetic fixture. No external documents or private directories used."""
import copy
import json
import tempfile
import unittest
import uuid
from pathlib import Path

import pymupdf

from audit import audit, digest, score_check, sha

EXPECTED = dict(papers=1, sources=1, questions=1, files=2, occurrences=1,
                revisions=2, reviews=2, scores=2, plans=1, lineage=1)
QUOTE = '共2小题，每小题1.25分'


def ident():
    return 'prepA:' + str(uuid.uuid4())


def save(path, data):
    path.write_text(json.dumps(data), encoding='utf8')


def fixture(folder):
    paper, q, first, last = [ident() for _ in range(4)]
    raw = '1. 蓝盒有两粒再放一粒共有几粒 A.一 B.二 C.三 D.四'
    analysis = '起初蓝盒中有两粒，放入一粒且未取走，数量相加得到三粒，故选C。'
    files = []
    for name, text, role in [('q.pdf', QUOTE + '\n' + raw, 'original'),
                             ('a.pdf', '【答案】C\n' + analysis, 'reference+analysis')]:
        with pymupdf.open() as doc:
            doc.new_page().insert_text((45, 80), text, fontname='china-s')
            doc.save(folder / name)
        files.append(dict(file=name, id=ident(), sha256=sha(folder / name), pages=1, role=role))
    src = dict(paper=paper, files=[f['id'] for f in files], Q=[1, 1], A=[1, 1], numbers=[1])
    score = dict(state='known', mode='original', page=1, evidence=QUOTE, units=125, partUnits=[])
    part = dict(number=1, answer='C', stem=raw.split(' A')[0], options=dict(zip('ABCD', '一二三四')))
    body = dict(raw=raw, shared='', parts=[part], analysis=analysis, source=src, score=score)
    rows, reviews, scores = [], [], []
    for rid in (first, last):
        b = copy.deepcopy(body)
        if rows:
            b['supplement'] = '可用实物计数复查。'
        rows.append(dict(logical=q, revision=rid, parent=first if rows else None,
                         before=rows[0]['after'] if rows else None, after=digest(b), body=b))
        v = dict(revision=rid, id=ident(), hash=digest(b), date='2026-12-12', actor='AI',
                 name='Codex', human=None, basis=rid + '/' + digest(b), reason='合成夹具验证登记结构与数量',
                 answerField=True, analysisField=True, reference='aligned', complete=True,
                 score='known', conclusion='consistent', reasoning='consistent')
        v['decision'] = digest(v)
        reviews.append(v)
        scores.append(dict(revision=rid, file=files[0]['id'], source=src, type='single',
                           score=score, items=[dict(page=1, number=1, kind='question', quote=QUOTE)]))
    return dict(papers=[paper], sources=[dict(paper=paper, files=files, numbers=[1, 2], year=2000,
                                              region='demo', subject='count', exam='sample')],
                questions=[q], occurrences=[dict(id=ident(), logical=q, source=src, revision=last)],
                revisions=rows, reviews=reviews, scores=scores,
                plans=[dict(logical=q, classification=None, blocked=True, latest='pending', history='not_authorized')],
                lineage=[dict(logical=q, old=q, reason='synthetic', source=src)])


class Snapshot(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name) / 'data'
        self.root.mkdir()
        self.t = fixture(self.root.parent)
        self.counts = EXPECTED.copy()

    def seal(self):
        for k, v in self.t.items():
            save(self.root / (k + '.json'), v)
        path = self.root / 'manifest.json'
        save(path, dict(start='2026-12-12', end='2026-12-12', expected=self.counts,
                        hashes={k: sha(self.root / (k + '.json')) for k in self.t}))
        return sha(path)

    def test_valid(self):
        self.assertEqual(audit(self.root, self.seal())['results']['verified'], 1)

    def test_manifest(self):
        pin = self.seal()
        save(self.root / 'manifest.json', {})
        with self.assertRaisesRegex(ValueError, 'pin'):
            audit(self.root, pin)

    def test_lost_file(self):
        pin = self.seal()
        (self.root / 'plans.json').unlink()
        with self.assertRaises(FileNotFoundError):
            audit(self.root, pin)

    def test_table_hash(self):
        pin = self.seal()
        save(self.root / 'papers.json', self.t['papers'])
        with (self.root / 'papers.json').open('a') as f:
            f.write(' ')
        with self.assertRaisesRegex(ValueError, 'fingerprint'):
            audit(self.root, pin)

    def test_pdf(self):
        pin = self.seal()
        (self.root.parent / 'q.pdf').write_bytes(b'changed')
        with self.assertRaisesRegex(ValueError, 'PDF hash'):
            audit(self.root, pin)

    def test_empty(self):
        self.t = {k: [] for k in self.t}
        self.counts = dict.fromkeys(self.counts, 0)
        with self.assertRaisesRegex(ValueError, 'count'):
            audit(self.root, self.seal())

    def test_count(self):
        self.counts['files'] = 3
        with self.assertRaisesRegex(ValueError, 'count'):
            audit(self.root, self.seal())

    def test_lost_record(self):
        self.t['reviews'].pop()
        with self.assertRaisesRegex(ValueError, 'count'):
            audit(self.root, self.seal())

    def test_inherited(self):
        self.t['reviews'][1] = dict(self.t['reviews'][0], revision=self.t['revisions'][1]['revision'], id=ident())
        with self.assertRaisesRegex(ValueError, 'review binding'):
            audit(self.root, self.seal())

    def test_cycle(self):
        first, last = self.t['revisions']
        first.update(parent=last['revision'], before=last['after'])
        with self.assertRaisesRegex(ValueError, 'parent'):
            audit(self.root, self.seal())

    def test_duplicate_review(self):
        self.t['reviews'][1]['id'] = self.t['reviews'][0]['id']
        with self.assertRaisesRegex(ValueError, 'identity'):
            audit(self.root, self.seal())

    def test_duplicate_file(self):
        q, a = self.t['sources'][0]['files']
        a['id'] = q['id']
        with self.assertRaisesRegex(ValueError, 'identity'):
            audit(self.root, self.seal())

    def test_review_copy(self):
        first, last = self.t['reviews']
        last['basis'] = first['basis']
        with self.assertRaisesRegex(ValueError, 'review'):
            audit(self.root, self.seal())

    def test_score_wrong_number(self):
        self.t['scores'][0]['items'][0]['number'] = 2
        with self.assertRaisesRegex(ValueError, 'rubric'):
            audit(self.root, self.seal())

    def test_short_analysis(self):
        r = self.t['revisions'][1]
        r['body']['analysis'] = '故选C。'
        r['after'] = digest(r['body'])
        with self.assertRaisesRegex(ValueError, 'analysis'):
            audit(self.root, self.seal())


def case(table, index, field, value, error):
    def run(self):
        rows = self.t[table]
        if field == 'duplicate':
            rows.append(rows[0])
            self.counts[table] += 1
        elif field is None:
            rows[index] = value
        elif field == 'drop':
            del rows[index][value]
        else:
            rows[index][field] = value
        with self.assertRaisesRegex((ValueError, KeyError), error):
            audit(self.root, self.seal())
    return run


for name, args in {
    'wrong_paper': ('papers', 0, None, ident(), 'paper set'),
    'text': ('revisions', 1, 'body', {}, 'revision hash'),
    'binding': ('reviews', 0, 'revision', ident(), 'reviews'),
    'logical': ('questions', 0, 'duplicate', None, 'identity'),
    'occurrence': ('occurrences', 0, 'duplicate', None, 'occurrences'),
    'new': ('plans', 0, 'classification', 'NEW', 'merge'),
    'file': ('scores', 0, 'file', ident(), 'score file'),
    'orphan': ('revisions', 1, 'parent', ident(), 'parent'),
    'parent_hash': ('revisions', 1, 'before', 'bad', 'parent'),
    'reviewer': ('reviews', 0, 'name', 'unknown', 'binding'),
    'missing_id': ('reviews', 0, 'drop', 'id', 'id'),
    'human': ('reviews', 0, 'human', 'Codex', 'binding'),
    'date': ('reviews', 0, 'date', '2026-02-31', 'day'),
    'reason': ('reviews', 0, 'reason', '', 'review'),
    'conclusion': ('reviews', 0, 'conclusion', 'maybe', 'review'),
    'duplicate_revision': ('revisions', 0, 'duplicate', None, 'identity'),
}.items():
    setattr(Snapshot, 'test_' + name, case(*args))


class Scores(unittest.TestCase):
    def setUp(self):
        self.s = dict(mode='DerivedFromParts', state='known', units=250, page=1,
                      partUnits=[125, 125], evidence=QUOTE)
        self.p = [dict(number=i) for i in [1, 2]]
        self.e = [dict(**p, page=1, quote=QUOTE, kind='question') for p in self.p]

    def validate(self):
        score_check(self.s, self.p, [QUOTE], self.e)

    def test_known_zero(self):
        quote = '共1小题，每小题0分'
        self.s.update(mode='original', state='known_zero', units=0, partUnits=[], evidence=quote)
        score_check(self.s, self.p[:1], [quote], [dict(self.e[0], quote=quote)])

    def test_false_parts(self):
        self.p[1]['number'] = 1
        self.e[1]['number'] = 1
        with self.assertRaises(ValueError):
            self.validate()

    def test_parts(self):
        self.validate()

    def test_rubric(self):
        self.e[0]['kind'] = 'rubric'
        with self.assertRaises(ValueError):
            self.validate()

    def test_unknown(self):
        self.s.update(state='unknown', units=None, partUnits=[], page=None, evidence=None)
        self.e = []
        with self.assertRaises(ValueError):
            self.validate()
        self.s.update(mode='original')
        self.validate()
        self.s.update(units=0)
        with self.assertRaises(ValueError):
            self.validate()


def invalid(**change):
    def run(self):
        self.s.update(change)
        with self.assertRaises(ValueError):
            self.validate()
    return run


for name, change in dict(zero_page=dict(page=0), overflow=dict(page=2), bool_page=dict(page=True),
                         wrong_sum=dict(units=249), custom=dict(mode='Custom'), float_units=dict(units=250.0),
                         float_part=dict(partUnits=[125.0, 125])).items():
    setattr(Scores, 'test_' + name, invalid(**change))
