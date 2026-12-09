"""Fingerprint Schema 9 and Schema 10 libraries read-only."""
import argparse
from contextlib import closing
from datetime import datetime, timezone
from hashlib import sha256
import json
from pathlib import Path
import re
import sqlite3

from content002_trace_audit import controlled_file, digest, readonly_uri
from content003_trace import write_trace


def check_schema10_candidate(db, *, active=False):
    """Verify the migration history, legacy projection and revision version tags."""
    migrations = Path(__file__).resolve().parents[1] / 'src-tauri' / 'migrations'
    files = sorted(migrations.glob('00[01][0-9]_*.sql'))[:10]
    history = db.execute('SELECT version,name,checksum FROM schema_migration ORDER BY version').fetchall()
    expected = [(int(file.name[:4]), file.stem[5:], sha256(file.read_text(encoding='utf-8').encode()).hexdigest())
                for file in files]
    if db.execute('PRAGMA application_id').fetchone()[0] != 0x53484431 or len(expected) != 10 or history != expected:
        raise ValueError('Unexpected Schema 10 migration history')
    with closing(sqlite3.connect(':memory:')) as reference:
        reference.executescript(files[-1].read_text(encoding='utf-8'))
        view_sql = """SELECT replace(sql, char(13) || char(10), char(10))
                      FROM sqlite_schema WHERE type='view' AND name='historical_score_v10'"""
        if db.execute(view_sql).fetchone() != reference.execute(view_sql).fetchone():
            raise ValueError('Unexpected Schema 10 candidate view')

    expected_scores = []
    for revision_id, question_id, version, payload in db.execute(
        'SELECT id, question_id, content_version, content_json FROM question_revision'
    ):
        content = json.loads(payload)
        if active and version == 3 and content.get('schema_version') == 3:
            if not isinstance(content.get('source_snapshot'), list) or 'score' in content:
                raise ValueError('精确修订缺少来源快照或携带旧分值字段')
            continue
        if version not in {1, 2} or content.get('schema_version') != version:
            raise ValueError('Schema 10 candidate only supports legacy revision auditing')
        parts = [(None, content['score']), *((part['id'], part['score']) for part in content['parts'])]
        for part_id, value in parts:
            if type(value) not in {int, float} or not (0 <= value <= 0xffffffff) or int(value) != value:
                raise ValueError('Invalid legacy score in Schema 10 candidate')
            points = int(value)
            expected_scores.append((revision_id, question_id, part_id, points, points * 100,
                                    'historical_positive' if points else 'historical_zero'))
    projected = db.execute(
        'SELECT revision_id,question_id,part_id,stored_points,historical_units,state FROM historical_score_v10'
    ).fetchall()
    if sorted(projected, key=repr) != sorted(expected_scores, key=repr):
        raise ValueError('Schema 10 candidate legacy projection differs from revision JSON')
    return len(projected)


def stable_state(root, *, schema10_candidate=False, schema10_active=False):
    root = root.resolve(strict=True)
    with closing(sqlite3.connect(readonly_uri(root / 'study.sqlite3'), uri=True)) as db:
        db.execute('PRAGMA query_only=ON')
        db.execute('BEGIN')
        return fingerprint_state(db, root, schema10_candidate=schema10_candidate,
                                 schema10_active=schema10_active)


def fingerprint_state(db, root, *, schema10_candidate=False, schema10_active=False, row_fingerprints=False):
    schema = db.execute('PRAGMA user_version').fetchone()[0]
    projection_rows = None
    if schema == 10 and (schema10_candidate or schema10_active):
        projection_rows = check_schema10_candidate(db, active=schema10_active)
        if schema10_active and (db.execute('PRAGMA integrity_check').fetchone() != ('ok',)
                                or db.execute('PRAGMA foreign_key_check').fetchone()):
            raise ValueError('Schema 10 integrity or foreign-key checks failed')
    elif schema != 9 or schema10_candidate or schema10_active:
        raise ValueError('Expected Schema 9 or an explicitly selected Schema 10 database')
    tables = db.execute("SELECT name FROM sqlite_schema WHERE type='table' ORDER BY name")
    business = {}
    for (table,) in tables:
        if table.startswith('sqlite_') or table == 'backup_record':
            continue
        quoted = '"' + table.replace('"', '""') + '"'
        rows = sorted(sha256(repr(row).encode('utf-8')).digest() for row in db.execute(f'SELECT * FROM {quoted}'))
        business[table] = {'rows':len(rows), 'sha256':sha256(b''.join(rows)).hexdigest()}
        if row_fingerprints:
            business[table]['row_sha256'] = [row.hex() for row in rows]
    registered = db.execute("""
        SELECT 'attachments', sha256, byte_size FROM attachment
        UNION SELECT 'paper-pdfs', sha256, byte_size FROM paper_file
        UNION SELECT 'attachments', sha256, byte_size FROM pack_file WHERE role='image'
        UNION SELECT 'paper-pdfs', sha256, byte_size FROM pack_file WHERE role='pdf'
    """)
    resources = {}
    for directory, checksum, size in registered:
        if not re.fullmatch('[a-f0-9]{64}', checksum):
            raise ValueError('Invalid registered resource hash')
        name = f'{directory}/{checksum[:2]}/{checksum}'
        path = controlled_file(root, name)
        if path.stat().st_size != size or digest(path) != checksum:
            raise ValueError('Registered resource bytes differ')
        resources[name] = {'bytes':size, 'sha256':checksum}
    legacy = root / 'questions.json'
    if legacy.exists() or legacy.is_symlink():
        path = controlled_file(root, legacy.name)
        resources[legacy.name] = {'bytes':path.stat().st_size, 'sha256':digest(path)}
    state = {'schema':schema, 'business':business, 'resources':resources}
    if projection_rows is not None:
        state['historical_score_projection_rows'] = projection_rows
    return state


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('library', type=Path)
    parser.add_argument('snapshot', type=Path)
    schema10 = parser.add_mutually_exclusive_group()
    schema10.add_argument('--schema10-candidate', action='store_true')
    schema10.add_argument('--schema10-active', action='store_true')
    options = parser.parse_args()
    state = stable_state(options.library, schema10_candidate=options.schema10_candidate,
                         schema10_active=options.schema10_active)
    write_trace(options.snapshot, {'captured_at_utc':datetime.now(timezone.utc).isoformat(), 'state':state})
    print(json.dumps({'business_tables':len(state['business']), 'resources':len(state['resources'])}))
