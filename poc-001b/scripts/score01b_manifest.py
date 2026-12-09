"""Generate a private, read-only manifest from an idle KnowPaper Schema 9/10 library."""

import argparse
from contextlib import closing
from hashlib import sha256
import json
from pathlib import Path
import sqlite3

from content002_trace_audit import controlled_file, readonly_uri
from content004_stable_snapshot import fingerprint_state


def generate(root):
    root = root.resolve(strict=True)
    database = controlled_file(root, 'study.sqlite3')
    with closing(sqlite3.connect(readonly_uri(database), uri=True)) as db:
        db.execute('PRAGMA query_only=ON')
        db.execute('BEGIN')
        integrity = db.execute('PRAGMA integrity_check').fetchall()
        foreign_keys = db.execute('PRAGMA foreign_key_check').fetchall()
        if integrity != [('ok',)] or foreign_keys:
            raise ValueError('Database integrity or foreign-key check failed')

        def rows(sql):
            return [list(row) for row in db.execute(sql)]

        state = fingerprint_state(db, root, schema10_active=rows('PRAGMA user_version') == [[10]],
                                  row_fingerprints=True)
        tables = {
            'logical': 'logical_question', 'revisions': 'question_revision',
            'occurrences': 'question_occurrence', 'papers': 'paper', 'pdf': 'paper_file',
            'fixed': 'composition_item', 'drafts': 'edit_draft', 'compositions': 'composition',
            'human_review': 'verification_record',
        }
        state['counts'] = {key: rows(f'SELECT COUNT(*) FROM {table}')[0][0]
                           for key, table in tables.items()}
        state['counts'].update(
            subjects=rows('SELECT COUNT(DISTINCT subject_id) FROM logical_question')[0][0],
            open_drafts=rows("SELECT COUNT(*) FROM edit_draft WHERE state='active'")[0][0],
            resources=len(state['resources']),
        )
        state.update(
            old_revisions=[row[:-1] + [sha256(row[-1]).hexdigest()] for row in rows(
                'SELECT id,question_id,base_revision_id,scope,content_version,created_at,'
                'CAST(content_json AS BLOB) FROM question_revision ORDER BY id')],
            fixed_references=rows('SELECT * FROM composition_item ORDER BY composition_id,position'),
            fixed_headers=rows('SELECT * FROM composition ORDER BY id'),
            drafts=rows('SELECT * FROM edit_draft ORDER BY id'),
            draft_resources=rows('SELECT * FROM draft_attachment ORDER BY draft_id,attachment_id'),
            migrations=rows('SELECT version,name,checksum FROM schema_migration ORDER BY version'),
            backups=rows('SELECT * FROM backup_record ORDER BY id'),
            paper_ids=[row[0] for row in rows('SELECT id FROM paper ORDER BY id')],
            integrity={'sqlite': 'ok', 'foreign_key_violations': 0},
            application_id=rows('PRAGMA application_id')[0][0],
            schema_objects=rows('SELECT type,name,tbl_name,sql FROM sqlite_schema ORDER BY type,name'),
        )
    return state


def verify_recorded(actual, recorded):
    """Compare every database-derived field in a historical manifest."""
    external = {'qualified_ids', 'prior_verified_score_counts'}
    for key in recorded.keys() - external:
        expected = recorded[key]
        found = actual[key]
        if key == 'counts' and 'qualified' in expected:
            expected = {name: count for name, count in expected.items() if name != 'qualified'}
        if key == 'business':
            found = {
                table: {k: v for k, v in entry.items()
                        if k != 'row_sha256' or k in expected.get(table, {})}
                for table, entry in found.items()
            }
        if found != expected:
            raise ValueError(f'Generated manifest differs from recorded field: {key}')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('library', type=Path)
    parser.add_argument('private_manifest', type=Path)
    parser.add_argument('--compare', type=Path)
    options = parser.parse_args()
    state = generate(options.library)
    if options.compare:
        verify_recorded(state, json.loads(options.compare.read_bytes()))
    output = options.private_manifest.resolve()
    if output.is_relative_to(options.library.resolve()):
        parser.error('Write the private manifest outside the library')
    with output.open('x', encoding='utf-8') as stream:
        json.dump(state, stream, ensure_ascii=False, sort_keys=True, indent=2)
    print(json.dumps({'schema': state['schema'], 'counts': state['counts'],
                      'matched_recorded': options.compare is not None}))


if __name__ == '__main__':
    main()
