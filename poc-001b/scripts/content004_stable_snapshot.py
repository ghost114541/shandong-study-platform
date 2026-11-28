"""Fingerprint Schema 9 business records and registered resource bytes read-only."""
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


def stable_state(root):
    root = root.resolve(strict=True)
    with closing(sqlite3.connect(readonly_uri(root / 'study.sqlite3'), uri=True)) as db:
        db.execute('PRAGMA query_only=ON')
        db.execute('BEGIN')
        schema = db.execute('PRAGMA user_version').fetchone()[0]
        if schema != 9:
            raise ValueError('Expected Schema 9')
        tables = db.execute("SELECT name FROM sqlite_schema WHERE type='table' ORDER BY name")
        business = {}
        for (table,) in tables:
            if table.startswith('sqlite_') or table == 'backup_record':
                continue
            quoted = '"' + table.replace('"', '""') + '"'
            rows = sorted(sha256(repr(row).encode('utf-8')).digest() for row in db.execute(f'SELECT * FROM {quoted}'))
            business[table] = {'rows':len(rows), 'sha256':sha256(b''.join(rows)).hexdigest()}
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
    return {'schema':schema, 'business':business, 'resources':resources}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('library', type=Path)
    parser.add_argument('snapshot', type=Path)
    options = parser.parse_args()
    state = stable_state(options.library)
    write_trace(options.snapshot, {'captured_at_utc':datetime.now(timezone.utc).isoformat(), 'state':state})
    print(json.dumps({'business_tables':len(state['business']), 'resources':len(state['resources'])}))
