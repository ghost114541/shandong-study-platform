"""Read only public B.1 evidence. No profile, client or private archive access."""
from pathlib import Path
from hashlib import sha256
import json
import re

tests = Path(__file__).resolve().parent
root = tests.parents[1] / 'final002d1b1-evidence' / 'continued'


def load(name):
    return json.loads((root / (name + '.json')).read_bytes())


def text(name):
    return (root / (name + '.txt')).read_text(encoding='utf8')


def digest(value):
    return sha256(json.dumps(value, ensure_ascii=False, separators=(',', ':')).encode()).hexdigest()


def row(record, pk):
    values = {k: ['integer', str(v)] if type(v) is int else v for k, v in record.items()}
    return [digest([values[pk]]), digest(values)]


provenance = load('provenance')
for script, expected in provenance['canonicalScripts'].items():
    assert sha256((tests / script).read_bytes().replace(b'\r\n', b'\n')).hexdigest() == expected
assert provenance['builds']['final2']['exe'] in text('ui6') and 'D1B1 CLIENT PASS' in text('ui6')
assert provenance['builds']['old']['exe'] in text('readers')
for phase in ('building', 'ready', 'published', 'complete'):
    assert 'unchanged ' + phase in text('readers')
assert len(re.findall(r'rebuilt historical reader \d+ ', text('readers'))) == 4
logs = list(root.glob('r5-*.txt'))
assert len(logs) == 11
for log in logs:
    assert 'test result: ok. 1 passed; 0 failed' in text(log.stem)
assert text('r5-boundaries').count('os error 183') == 2
assert text('r5-processes').count('success=true') == text('r5-processes').count('success=false') == 1
fresh = load('fresh')
assert len(fresh) == 57 and len([t for t in fresh if t.startswith('lesson')]) == 12
assert {k: v['count'] for k, v in fresh.items() if v['count']} == {
    'schema_migration': 11, 'subject': 9, 'knowledge_point': 2, 'favorite_collection': 1}
history = load('history')
assert fresh['schema_migration']['rows'] == sorted(row(r, 'version') for r in history)
for n, record in enumerate(history, 1):
    assert record['version'] == n
    sql, = (tests.parent / 'src-tauri' / 'migrations').glob(f'{n:04d}_*.sql')
    assert sha256(sql.read_bytes().replace(b'\r\n', b'\n')).hexdigest() == record['checksum']
assert load('before') == load('restart')
assert load('saved') == load('readback') == load('restored') == load('rollback-read')
state = load('saved')
assert state['lessonRead']['body']['blocks'][1]['pinned'] == state['pin'] == 1 and state['newer'] == 2
backed = load('backed')
assert backed == load('rollback')
reg = load('registration')
source, = reg['baseline']
recovered, = reg['receipt']
assert source['archive_sha256'] == provenance['archive'] and source['verified'] == source['file_count'] == 1
assert recovered == dict(source, archive_sha256=None, verified=0, file_count=0, error='备份中断，未完成验证。')
for name, record in [('backed', source), ('restored-inventory', recovered)]:
    assert load(name) == dict(load('before'), backup_record={'count': 1, 'rows': [row(record, 'id')]})
binding = load('binding')
assert binding['active'] == binding['snapshot']['file'] != binding['previous']
assert binding['generation'] == 13 and binding['operation'] in text('ui6')
assert 'D1B1 EXISTING PASS' in text('richui2')
for v in [9, 10, 11]:
    snapshot = load(f'existing-{v}')
    assert snapshot == load(f'existing-restart-{v}')
    assert snapshot['schema_migration']['count'] == v
    for key in ['verification_record', 'favorite_member', 'edit_draft', 'sqlite_sequence', 'composition_item', 'backup_record']:
        assert snapshot[key]['rows']
    for folder in ['attachments/', 'paper-pdfs/']:
        key, = [k for k in snapshot if k.startswith(folder)]
        assert key.endswith(snapshot[key]['sha256'])
print('D1B1 evidence OK: migration SQL, 57 tables, fixed revision, backup deltas, identities, resources, reader and Rust logs')
