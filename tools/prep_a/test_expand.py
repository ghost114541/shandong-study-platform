import unittest
from expand import compare_options, options, sections, validate, verify_score
from preserve import compare, mapping


class Extension(unittest.TestCase):
    def test_options(self):
        for size in (2, 3, 4, 5, 8):
            text = '\n'.join(c + '. value' + c for c in 'ABCDEFGH'[:size])
            opts = options(text)
            compare_options(text, opts)
            for bad in (opts[::-1], opts[:-1], [['A', 'changed']] + opts[1:],
                        [['A', opts[1][1]], ['B', opts[0][1]]] + opts[2:]):
                with self.assertRaises(ValueError):
                    compare_options(text, bad)

    def test_sections(self):
        text = '一、选择题共2小题，每小题3分\n1. x\n2. y\n二、多项选择题共2小题，每小题4分\n3. z'
        for i, t in enumerate(('single', 'multiple')):
            r = sections(text)[i]
            s = dict(state='known', range=r, units=r['units'], file='q')
            verify_score(s, text, 'q', r['first'], t, len(text) if i else 20)
        for k, v in [('first', 1), ('page', 2), ('kind', 'single'), ('last', 8)]:
            with self.assertRaises(ValueError):
                verify_score(dict(s, range=dict(r, **{k: v})), text, 'q', 3, t, len(text))
        for n, kind, file in [(1,t,'q'), (3,'single','q'), (3,t,'a')]:
            with self.assertRaises(ValueError):
                verify_score(s, text, file, n, kind, len(text))

    def test_allow(self):
        compare({'a': 1}, {'a': 1, 'b': 2}, ['b'])
        for bad in ({}, {'a': 2}, {'a': 1, 'b': 2}):
            with self.assertRaises(ValueError):
                compare({'a': 1}, bad, [])

    def test_split(self):
        old = [dict(logical='a', revision='v', after='h', body=dict(source=dict(paper='p', numbers=[1, 2])))]
        links = [dict(old='a', oldRevision='v', oldHash='h', source=dict(paper='p', numbers=[n])) for n in [1, 2]]
        mapping(old, links)
        for bad in (links[:1], links[::-1], [dict(links[0], oldHash='x'), links[1]]):
            with self.assertRaises(ValueError):
                mapping(old, bad)


def sample(kind):
    def run(self):
        choice = kind in ('single', 'multiple')
        raw = '1. prompt\n（1）first\n（2）second' + ('\nA. x\nB. y\nC. z' if choice else '')
        ans = 'AB' if kind == 'multiple' else 'A' if choice else 'sample response'
        a = ans + 'A synthetic explanation connecting evidence and conclusion.'
        b = dict(kind=kind, number=1, files=['q','a'], raw=raw, loc=[1, len(raw)+1], shared=[0,1],
                 answer=ans, key=[0,len(ans)], solution=[len(ans),len(a)], parts=['1','2'],
                 options=options(raw) if choice else [], method='compare', rubric='unknown',
                 alternatives='pending', score=dict(state='unknown', units=None))
        validate(b, 'S'+raw, a)
        for bad in (dict(b, answer='wrong'), dict(b, parts=[]), dict(b, kind='listening')):
            with self.assertRaises(ValueError):
                validate(bad, 'S'+raw, a)
    return run


for name in 'single multiple blank calculation experiment reading material essay open'.split():
    setattr(Extension, 'test_' + name, sample(name))


class LegacyGuard(unittest.TestCase):
    def test_exact(self):
        from audit import old_options
        old_options('1. pick A. a B. b C. c D. d',
                    dict(stem='1. pick', options=dict(zip('ABCD','abcd'))))

    def test_alter_or_swap(self):
        from audit import old_options
        for word in ('abce', 'bacd', 'abdc'):
            with self.assertRaises(ValueError):
                old_options('1. pick A. a B. b C. c D. d',
                            dict(stem='1. pick', options=dict(zip('ABCD',word))))

    def test_wrong_binding(self):
        from expand import compare_options, options
        with self.assertRaises(ValueError):
            compare_options('2. question\nA. lime\nB. tan', options('1. other\nA. blue\nB. pink'))

    def test_cross_section(self):
        from audit import score_check
        pdf = ['共2小题，每小题1分', '共3小题，每小题2分']
        s = dict(mode='original', state='known', units=200, page=2, evidence=pdf[1], partUnits=[])
        for n in (1, 3):
            args = (s, [dict(number=n)], pdf, [dict(number=n, page=2, quote=pdf[1], kind='question')])
            if n == 1:
                with self.assertRaises(ValueError):
                    score_check(*args)
            else:
                score_check(*args)

    def test_fractional_reading(self):
        q = '20. last\n第二部分  阅读\n第一节  （共15 小题；每小题2.5 分，满分37.5 分）\n21. pick'
        r, = sections(q)
        self.assertEqual((r['first'], r['last'], r['units']), (21, 35, 250))

    def test_old_fingerprint(self):
        old = {'v1': {'body': 'frozen'}}
        with self.assertRaises(ValueError):
            compare(old, {'v1': {'body': 'edited'}, 'v2': {}}, ['v2'])
