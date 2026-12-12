import unittest
from audit import digest, signature, validate_score


class Synthetic(unittest.TestCase):
    def score(self, state, units, parts=None):
        validate_score(dict(state=state, units=units, partUnits=parts or [],
                            mode='DerivedFromParts' if parts else 'original',
                            page=1, evidence='synthetic'), 2)

    def test_exact(self):
        self.score('known', 125, [50, 75])
        self.score('known_zero', 0)
        self.score('unknown', None)

    def test_invalid(self):
        for args in [('unknown', 0), ('known', 0), ('known_zero', 10),
                     ('known', 1.5), ('known', 124, [50, 75]), ('known', True)]:
            with self.subTest(args=args), self.assertRaises(ValueError):
                self.score(*args)

    def test_custom(self):
        with self.assertRaises(ValueError):
            validate_score(dict(mode='Custom', units=150, state='known'), 1)

    def test_reorder(self):
        def sample(n, a, b):
            return dict(shared='', parts=[dict(stem=n + '. x+1', options=dict(A=a, B=b))])
        x, y = sample('1', 'a', 'b'), sample('7', 'b', 'a')
        self.assertEqual(signature(x), signature(y))
        self.assertNotEqual(digest(x), digest(y))
        self.assertNotEqual(signature(x), signature(sample('1', 'a', 'c')))
