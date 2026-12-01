"""Verify private SCORE-01B manifests and emit only aggregate evidence."""

import argparse
from collections import Counter
from contextlib import closing
import json
from pathlib import Path
import sqlite3


def load(folder, phase):
    return json.loads((folder / f'{phase}-manifest.json').read_bytes())


def compare_manifests(folder):
    old = load(folder, 'schema9')
    migrated = load(folder, 'schema10')
    corrected = load(folder, 'corrected10')
    restored = load(folder, 'restored10')
    rolled_back = load(folder, 'rollback9')
    reactivated = load(folder, 'rollback10')
    history = ('old_revisions', 'fixed_references', 'fixed_headers', 'drafts', 'draft_resources')
    stable = ('resources', 'qualified_ids', 'paper_ids')

    assert old['schema'] == 9 and migrated['schema'] == 10
    assert len(old['business']) == len(migrated['business']) == 43
    for key in (*history, *stable, 'counts'):
        assert old[key] == migrated[key], key
    assert old['migrations'] == migrated['migrations'][:-1]
    assert migrated['migrations'][-1][0] == 10
    for key in old['business'].keys() | migrated['business'].keys():
        if key != 'schema_migration':
            assert old['business'][key] == migrated['business'][key], key
    for key in history:
        previous = Counter(map(json.dumps, migrated[key]))
        assert not previous - Counter(map(json.dumps, corrected[key])), key
    for key in stable:
        assert corrected[key] == migrated[key], key
    for key in corrected:
        if key != 'backups':
            assert restored[key] == corrected[key], key
        assert reactivated[key] == corrected[key], key
    for key in old:
        if key != 'backups':
            assert rolled_back[key] == old[key], key

    def ledger(phase):
        return {row[0]: row for row in phase['backups']}

    original_rows = ledger(old)
    source_rows = ledger(rolled_back)
    staged_rows = ledger(migrated)
    final_rows = ledger(corrected)
    recovered_rows = ledger(restored)
    assert all(source_rows[key] == row for key, row in original_rows.items())
    assert all(final_rows[key] == row for key, row in staged_rows.items())
    new_source = [row for key, row in source_rows.items() if key not in original_rows]
    new_final = [row for key, row in final_rows.items() if key not in staged_rows]
    assert len(new_source) == len(new_final) == 1
    assert [row[4] for row in (new_source[0], new_final[0])] == [9, 10]
    assert all(row[7] == 1 and not row[8] for row in (new_source[0], new_final[0]))
    assert recovered_rows.keys() == final_rows.keys()
    differences = [key for key, row in final_rows.items() if recovered_rows[key] != row]
    assert differences == [new_final[0][0]]
    recovered = recovered_rows[differences[0]]
    assert recovered[4] == 10 and recovered[7] == 0 and recovered[8]
    return old, corrected


def compare_revisions(path, old, corrected):
    uri = path.resolve(strict=True).as_uri() + '?mode=ro'
    with closing(sqlite3.connect(uri, uri=True)) as db:
        db.execute('PRAGMA query_only=ON')
        previous_ids = {row[0] for row in old['old_revisions']}
        counts = Counter()
        questions = set()
        v3 = db.execute('SELECT id,question_id,base_revision_id,content_json FROM question_revision WHERE content_version=3')
        for revision, question, base, raw in v3:
            assert base in previous_ids and revision not in previous_ids and question not in questions
            questions.add(question)
            prior_base, prior_raw = db.execute(
                'SELECT question_id,content_json FROM question_revision WHERE id=?', (base,)).fetchone()
            assert prior_base == question
            previous, current = json.loads(prior_raw), json.loads(raw)
            for key in ('question_type', 'stem', 'answer', 'analysis', 'parts', 'attachments'):
                assert previous.get(key) == current.get(key), key
            assert current['original_score']['state'] == 'known'
            assert current['source_snapshot'] and not current['parts']
            assert db.execute('SELECT id FROM current_question_revision WHERE question_id=?', (question,)).fetchone() == (revision,)
            assert not db.execute('SELECT 1 FROM verification_record WHERE revision_id=?', (revision,)).fetchone()
            details = current.get('unmapped_scores', [])
            units = current['original_score']['score_units']
            if details:
                assert sum(detail['original_score']['score_units'] for detail in details) == units
            if previous['score'] == 0:
                assert units > 0 and units % 100 and len(current['historical_verifications']) == 1
                counts['fractional_zero_corrected'] += 1
            elif any(detail['original_score']['score_units'] % 100 for detail in details):
                assert units == previous['score'] * 100
                counts['fractional_detail_corrected'] += 1
            else:
                assert units == previous['score'] * 100
                counts['composition_companion_verified'] += 1

    assert counts == {'fractional_zero_corrected': 8, 'fractional_detail_corrected': 7,
                      'composition_companion_verified': 3}
    assert len(questions) == corrected['counts']['revisions'] - old['counts']['revisions']
    return dict(counts)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('manifests', type=Path)
    parser.add_argument('isolated_database', type=Path)
    options = parser.parse_args()
    old, corrected = compare_manifests(options.manifests)
    counts = compare_revisions(options.isolated_database, old, corrected)
    print(json.dumps({'baseline': old['counts'], 'corrected': corrected['counts'],
                      'changes': counts, 'business_tables': len(old['business']),
                      'independent_restore': True, 'rollback_and_reactivation': True}))


if __name__ == '__main__':
    main()
