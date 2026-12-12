"""Verify the frozen A/A.1 snapshots and additive-only A.2 policy."""
from pathlib import Path
import json
import sys
from audit import check, digest, sha


def read(f):
    return json.loads(f.read_text(encoding='utf8'))


def compare(before, after, permitted):
    check(set(before) <= set(after) and set(after) - set(before) == set(permitted), 'allowlist')
    for key, value in before.items():
        check(digest(after[key]) == digest(value), 'overwritten')


def mapping(old, links):
    for r in old:
        rows = [x for x in links if x['old'] == r['logical']]
        check(all(x['oldRevision'] == r['revision'] and x['oldHash'] == r['after']
                  and x['source']['paper'] == r['body']['source']['paper'] for x in rows)
              and [n for x in rows for n in x['source']['numbers']] == r['body']['source']['numbers'], 'split')


def preserve(root):
    base = root.parent
    for folder, name, pin in [
        (root, base/'a1-seal.json', '372890a3ba7e61fed338dc2e99f8b30dbece8cc7e5f745b6877fcbb5d45b390e'),
        (base, base/'freeze746d/index.json', 'f71152b94d091547f9b200ee9a7013c6841da68a1f2c4857583faf6cc21f5c43')]:
        check(sha(name) == pin, 'seal')
        for k, h in read(name).items():
            check(sha(folder/k) == h, 'old bytes')
            if folder == base:
                check(sha(base/'freeze746d'/k) == h, 'backup')
    mid = base/'candidate1'
    check(sha(mid/'manifest.json') == '922c9a2289e1d214c7556ca1307c50efb3cec486c040883dcbb79a28a60b17eb', 'mid')
    for k, h in read(mid/'manifest.json')['hashes'].items():
        check(sha(mid/(k+'.json')) == h, 'mid table')
    mapping(read(base/'checkpoint/revisions/records.json'), read(root/'lineage.json'))
    print('frozen snapshots OK')


if __name__ == '__main__':
    if len(sys.argv) == 2:
        preserve(Path(sys.argv[1]))
    else:
        from expand import verify
        verify(Path(sys.argv[2]), sys.argv[3], Path(sys.argv[1]))
