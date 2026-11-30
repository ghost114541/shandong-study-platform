import hashlib
from pathlib import Path
import sqlite3
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from content004_stable_snapshot import stable_state


class ScoreSnapshotTests(unittest.TestCase):
    def test_legacy_only_candidate_checks_projection_and_preserves_fingerprints(self):
        migrations = sorted((ROOT / 'src-tauri' / 'migrations').glob('00[01][0-9]_*.sql'))
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            path = root / 'study.sqlite3'
            db = sqlite3.connect(path)
            self.addCleanup(db.close)
            db.execute('PRAGMA application_id = 0x53484431')
            db.execute('''CREATE TABLE schema_migration (
                version INTEGER PRIMARY KEY, name TEXT NOT NULL, checksum TEXT NOT NULL)''')

            def apply(file):
                version = int(file.name[:4])
                sql = file.read_text(encoding='utf-8')
                db.executescript(sql)
                db.execute('INSERT INTO schema_migration VALUES (?,?,?)',
                           (version, file.stem[5:], hashlib.sha256(sql.encode()).hexdigest()))
                db.execute(f'PRAGMA user_version = {version}')
                db.commit()

            for file in migrations[:9]:
                apply(file)
            db.execute("INSERT INTO subject(id,name) VALUES ('fixture','Fixture')")
            db.execute("INSERT INTO question(id,subject_id) VALUES ('q','fixture')")
            db.execute("INSERT INTO question_part(question_id,id) VALUES ('q','a')")
            payload = ('{"schema_version":1,"question_type":"fixture","score":4294967295,'
                       '"stem":{"type":"doc","content":[{"type":"paragraph"}]},'
                       '"parts":[{"id":"a","score":4294967295,'
                       '"prompt":{"type":"doc","content":[{"type":"paragraph"}]}}]}')
            db.execute("INSERT INTO question_revision(question_id,scope,content_version,content_json)"
                       " VALUES ('q','user',1,?)", (payload,))
            db.commit()
            old = stable_state(root)
            apply(migrations[9])
            with self.assertRaisesRegex(ValueError, 'Expected Schema 9'):
                stable_state(root)
            new = stable_state(root, schema10_candidate=True)
            self.assertEqual(new['historical_score_projection_rows'], 2)
            self.assertEqual(old['resources'], new['resources'])
            self.assertEqual({k: v for k, v in old['business'].items() if k != 'schema_migration'},
                             {k: v for k, v in new['business'].items() if k != 'schema_migration'})
            self.assertEqual(new['business']['schema_migration']['rows'], 10)
            db.executescript('ALTER TABLE schema_migration RENAME TO original_history;'
                             'CREATE TABLE schema_migration AS SELECT * FROM original_history;'
                             "UPDATE schema_migration SET checksum='wrong' WHERE version=10;")
            with self.assertRaisesRegex(ValueError, 'Unexpected Schema 10 migration history'):
                stable_state(root, schema10_candidate=True)
            db.close()
