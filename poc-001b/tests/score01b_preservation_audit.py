"""Verify private SCORE-01B manifests and emit only aggregate evidence."""

import argparse
from collections import Counter
from contextlib import closing
from hashlib import sha256
import json
from pathlib import Path
import sqlite3
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from content002_trace_audit import readonly_uri
from score01b_manifest import generate, verify_recorded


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

    assert corrected['backups'] == reactivated['backups'], 'reactivation changed backup ledger'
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
    for key in ('logical', 'occurrences', 'papers', 'pdf', 'human_review', 'subjects', 'resources'):
        assert corrected['counts'][key] == migrated['counts'][key], key
    for key in corrected:
        if key != 'backups':
            assert restored[key] == corrected[key], key
        assert reactivated[key] == corrected[key], key
    for key in old:
        if key != 'backups':
            assert rolled_back[key] == old[key], key

    def ledger(phase):
        result = {row[0]: row for row in phase['backups']}
        assert len(result) == len(phase['backups']), 'duplicate backup ledger identity'
        return result

    original_rows = ledger(old)
    source_rows = ledger(rolled_back)
    staged_rows = ledger(migrated)
    final_rows = ledger(corrected)
    recovered_rows = ledger(restored)
    assert all(source_rows[key] == staged_rows[key] == row for key, row in original_rows.items())
    assert staged_rows.keys() == source_rows.keys()
    assert all(final_rows[key] == row for key, row in staged_rows.items())
    new_source = [row for key, row in source_rows.items() if key not in original_rows]
    new_final = [row for key, row in final_rows.items() if key not in staged_rows]
    assert len(new_source) == len(new_final) == 1
    staged = staged_rows[new_source[0][0]]
    assert staged[:5] == new_source[0][:5] and staged[9:] == new_source[0][9:]
    assert staged[7] == 0 and staged[8]
    assert [row[4] for row in (new_source[0], new_final[0])] == [9, 10]
    assert all(row[7] == 1 and not row[8] for row in (new_source[0], new_final[0]))
    assert recovered_rows.keys() == final_rows.keys()
    differences = [key for key, row in final_rows.items() if recovered_rows[key] != row]
    assert differences == [new_final[0][0]]
    recovered = recovered_rows[differences[0]]
    assert recovered[:5] == new_final[0][:5] and recovered[9:] == new_final[0][9:]
    assert recovered[4] == 10 and recovered[7] == 0 and recovered[8]
    return old, corrected


def check_sources(db, revision, question, base, prior_raw, content):
    snapshots = content['source_snapshot']
    score = content['original_score']
    details = content.get('unmapped_scores', [])
    evidence = [score['evidence'], *(detail['original_score']['evidence'] for detail in details)]
    identities = [(s['paper_id'], s['paper_file_id'], s['page']) for s in snapshots]
    assert len(set(identities)) == len(identities), 'duplicate source snapshot'
    assert set(identities) == {(e['paper_id'], e['paper_file_id'], e['page']) for e in evidence}, 'source evidence identity'
    assert all(e['basis'].strip() and e['method'].strip() and e['checked_on'] for e in evidence)
    for snapshot in snapshots:
        paper, file, page = (snapshot[key] for key in ('paper_id', 'paper_file_id', 'page'))
        checksum, page_count = db.execute(
            "SELECT sha256,page_count FROM paper_file WHERE id=? AND paper_id=? AND role='original'",
            (file, paper)).fetchone()
        assert checksum == snapshot['sha256'] and 1 <= page <= page_count, 'source PDF registration'
        assert snapshot['occurrences'], 'empty source occurrence'
        for occurrence in snapshot['occurrences']:
            source = occurrence['source_key']
            assert db.execute('SELECT 1 FROM question_occurrence WHERE question_id=? AND paper_id=? AND source_key=?',
                              (question, paper, source)).fetchone(), 'source occurrence'
            region = occurrence['region']
            expected = (region['page_index'], *region['rect'])
            actual = db.execute(
                'SELECT page_index,x0,y0,x1,y1 FROM paper_region WHERE question_id=? '
                'AND paper_id=? AND file_id=? AND source_key=? AND ordinal=?',
                (question, paper, file, source, occurrence['ordinal'])).fetchone()
            assert actual == expected, 'source region'

    checks = content.get('historical_verifications', [])
    if json.loads(prior_raw)['score'] == 0:
        assert len(checks) == 1, 'historical placeholder count'
        check = checks[0]
        input_record = check['input']
        assert check['historical_question_id'] == question and check['historical_sha256'] == sha256(prior_raw).hexdigest()
        assert (input_record['historical_revision_id'], input_record['part_id'], input_record['stored_points']) == (base, None, 0)
        assert input_record['independent_evidence'].strip() and input_record['verifier'].strip()
        assert check['conclusion'] == 'confirmed_placeholder'
        assert check['corrected_score'] == score and check['source'] in snapshots, 'historical verification source'
        assert (check['source']['paper_id'], check['source']['paper_file_id'], check['source']['page']) == (
            score['evidence']['paper_id'], score['evidence']['paper_file_id'], score['evidence']['page'])
        assert check['source']['sha256'] in input_record['independent_evidence']
    else:
        assert not checks, f'unexpected historical verification on revision {revision}'


EXPECTED_COUNTS = {'fractional_zero_corrected': 8, 'fractional_detail_corrected': 7,
                   'composition_companion_verified': 3}


def compare_revisions(path, old, corrected, targets):
    previous_ids = {row[0] for row in old['old_revisions']}
    assert targets.keys() == EXPECTED_COUNTS.keys(), 'target categories'
    expected = {key: set(map(tuple, values)) for key, values in targets.items()}
    for key, count in EXPECTED_COUNTS.items():
        assert len(targets[key]) == len(expected[key]) == count, 'target cardinality'
    assert len({row[0] for values in expected.values() for row in values}) == sum(EXPECTED_COUNTS.values())

    actual = {key: set() for key in expected}
    questions = set()
    with closing(sqlite3.connect(readonly_uri(path), uri=True)) as db:
        db.execute('PRAGMA query_only=ON')
        db.execute('BEGIN')
        assert not db.execute('SELECT question_id FROM question_revision WHERE content_version=3 '
                              'GROUP BY question_id HAVING COUNT(*) > 1').fetchone(), 'duplicate correction'
        v3 = db.execute('SELECT id,question_id,base_revision_id,content_json FROM question_revision WHERE content_version=3')
        for revision, question, base, raw in v3:
            assert base in previous_ids and revision not in previous_ids and question not in questions, 'revision identity or duplicate correction'
            questions.add(question)
            prior_base, prior_raw = db.execute(
                'SELECT question_id,CAST(content_json AS BLOB) FROM question_revision WHERE id=?', (base,)).fetchone()
            assert prior_base == question
            previous, current = json.loads(prior_raw), json.loads(raw)
            for key in ('question_type', 'stem', 'answer', 'analysis', 'parts', 'attachments'):
                assert previous.get(key) == current.get(key), key
            assert current['original_score']['state'] == 'known'
            assert current['source_snapshot'] and not current['parts']
            assert db.execute('SELECT id FROM current_question_revision WHERE question_id=?', (question,)).fetchone() == (revision,)
            assert not db.execute('SELECT 1 FROM verification_record WHERE revision_id=?', (revision,)).fetchone(), 'new revision inherited formal review'
            details = current.get('unmapped_scores', [])
            units = current['original_score']['score_units']
            if details:
                assert sum(detail['original_score']['score_units'] for detail in details) == units
            check_sources(db, revision, question, base, prior_raw, current)
            if previous['score'] == 0:
                assert units > 0 and units % 100 and len(current['historical_verifications']) == 1
                category = 'fractional_zero_corrected'
            elif any(detail['original_score']['score_units'] % 100 for detail in details):
                assert units == previous['score'] * 100
                category = 'fractional_detail_corrected'
            else:
                assert units == previous['score'] * 100
                category = 'composition_companion_verified'
            actual[category].add((question, base))

    assert actual == expected, 'registered and corrected identities differ'
    assert len(questions) == corrected['counts']['revisions'] - old['counts']['revisions']
    return {key: len(rows) for key, rows in actual.items()}


def audit(folder, library, targets):
    old, corrected = compare_manifests(folder)
    verify_recorded(generate(library), corrected)
    counts = compare_revisions(library / 'study.sqlite3', old, corrected, targets)
    return {'baseline': old['counts'], 'corrected': corrected['counts'], 'changes': counts,
            'target_identity_match': True, 'actual_corrected_manifest_match': True,
            'business_tables': len(old['business']), 'independent_restore': True,
            'rollback_and_reactivation': True}


def main():
    if not __debug__:
        raise SystemExit('Run the preservation audit with Python assertions enabled')
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('manifests', type=Path)
    parser.add_argument('isolated_library', type=Path)
    parser.add_argument('--targets', required=True, type=Path,
                        help='Private JSON mapping category names to [question_id, base_revision_id] pairs')
    options = parser.parse_args()
    result = audit(options.manifests, options.isolated_library,
                   json.loads(options.targets.read_bytes()))
    print(json.dumps(result))


if __name__ == '__main__':
    main()
