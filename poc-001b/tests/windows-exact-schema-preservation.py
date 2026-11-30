import json
import os
from pathlib import Path
import re
import sys
import zipfile

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from content004_stable_snapshot import stable_state


def resolved(path):
    return Path(os.fspath(path).removeprefix('\\\\?\\')).resolve(strict=True)


identifier = sys.argv[1]
assert re.fullmatch(r'org\.shandong-study\.score-b-test-[a-f0-9]{8}', identifier)
profile = Path(os.environ.get('KNOWPAPER_TEST_ROAMING') or os.environ['APPDATA']) / identifier
root = resolved(profile)
journal = json.loads((root / 'data-protection' / 'root.json').read_text(encoding='utf-8'))
candidate = resolved(journal['previous'])
assert candidate.parent == resolved(root.with_name(root.name + '.knowpaper-libraries'))
assert resolved(journal['active']) == root
assert journal['phase'] == 'complete'
before = stable_state(root)
after = stable_state(candidate, schema10_candidate=True)
assert before['resources'] == after['resources']
assert len(after['resources']) == 1
old = {name: data for name, data in before['business'].items() if name != 'schema_migration'}
new = {name: data for name, data in after['business'].items() if name != 'schema_migration'}
assert old == new
assert after['business']['schema_migration']['rows'] == before['business']['schema_migration']['rows'] + 1
assert after['historical_score_projection_rows'] == 1
archive = candidate.with_name(candidate.name + '-schema9.knowbackup')
with zipfile.ZipFile(archive) as backup:
    manifest = json.loads(backup.read('manifest.json'))
    assert manifest['schema_version'] == 9
    assert manifest['file_count'] == 2
print(json.dumps({
    'matched_business_tables': len(old),
    'matched_resources': len(before['resources']),
    'historical_projection_rows': after['historical_score_projection_rows'],
}))
