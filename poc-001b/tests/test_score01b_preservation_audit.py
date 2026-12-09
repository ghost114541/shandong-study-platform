import copy
from hashlib import sha256
import json
from pathlib import Path
import shutil
import sqlite3
import subprocess
import sys
import tempfile
import unittest

from score01b_preservation_audit import generate

HERE = Path(__file__).resolve().parent
MIGRATIONS = sorted((HERE.parent / 'src-tauri' / 'migrations').glob('00[01][0-9]_*.sql'))[:10]
PHASES = ('schema9', 'schema10', 'corrected10', 'restored10', 'rollback9', 'rollback10')
RESOURCE = b'Original synthetic resource content for a preservation audit fixture.'
HASH = sha256(RESOURCE).hexdigest()


def migrate(db, migrations):
    for file in migrations:
        sql = file.read_text(encoding='utf-8')
        version = int(file.name[:4])
        db.executescript(sql)
        db.execute('INSERT INTO schema_migration(version,name,checksum) VALUES(?,?,?)',
                   (version, file.stem[5:], sha256(sql.encode()).hexdigest()))
        db.execute(f'PRAGMA user_version={version}')


def backup(db, key, version, verified):
    db.execute('INSERT INTO backup_record(id,format_version,backup_type,schema_version,'
               'archive_sha256,file_count,verified,error,location_label) VALUES(?,1,?,?,?,?,?,?,?)',
               (key,'full',version,'a'*64 if verified else None,1 if verified else 0,
                verified, None if verified else 'interrupted fixture snapshot','synthetic'))


def fixture(root):
    root.mkdir()
    resource = root / 'paper-pdfs' / HASH[:2] / HASH
    resource.parent.mkdir(parents=True)
    resource.write_bytes(RESOURCE)
    db = sqlite3.connect(root / 'study.sqlite3')
    db.execute('PRAGMA application_id=0x53484431')
    db.execute('CREATE TABLE schema_migration (version INTEGER PRIMARY KEY,name TEXT,checksum TEXT)')
    migrate(db, MIGRATIONS[:9])
    db.execute("INSERT INTO subject VALUES ('fixture','Fixture Subject')")
    db.execute("INSERT INTO paper(id,title,subject_id) VALUES('paper','Invented paper','fixture')")
    db.execute("INSERT INTO paper_file(id,paper_id,role,sha256,byte_size,page_count,original_name) "
               "VALUES('pdf','paper','original',?,?,1,'invented.pdf')", (HASH,len(RESOURCE)))
    db.execute("INSERT INTO composition(id,title) VALUES('fixed','Fixture pinned paper')")
    for index in range(1,19):
        question=f'fixture-{index}'
        db.execute("INSERT INTO question(id,subject_id) VALUES (?,'fixture')",(question,))
        value=dict(schema_version=1,stem={'type':'doc','content':[]},parts=[],
                   score=0 if index<=8 else 4)
        db.execute("INSERT INTO question_revision(id,question_id,scope,content_version,content_json) "
                   "VALUES(?,?,'public',1,?)",(index,question,json.dumps(value)))
        db.execute("INSERT INTO question_occurrence VALUES('paper',?,?)",(str(index),question))
        db.execute("INSERT INTO paper_region(paper_id,source_key,question_id,file_id,ordinal,page_index,x0,y0,x1,y1) "
                   "VALUES('paper',?,?,'pdf',0,0,0.1,0.2,0.8,0.9)",(str(index),question))
    db.execute("INSERT INTO composition_item(composition_id,position,question_id,revision_id) "
               "VALUES('fixed',1,'fixture-1',1)")
    db.execute("INSERT INTO edit_draft(id,object_type,object_id,base_revision,format_version,payload_json,sequence,state) "
               "VALUES('draft','question','fixture-1',1,1,'{}',1,'active')")
    db.execute("INSERT INTO verification_record(revision_id,reviewer,checked_on,evidence,verdict) "
               "VALUES(1,'Fixture','2026-01-01','fixture historical review','passed')")
    backup(db,'original',9,1)
    db.commit()
    return db,resource


def append_revisions(db):
    targets={'fractional_zero_corrected':[], 'fractional_detail_corrected':[], 'composition_companion_verified':[]}
    for base,question,raw in db.execute('SELECT id,question_id,CAST(content_json AS BLOB) FROM question_revision').fetchall():
        old=json.loads(raw)
        category=list(targets)[0 if base<=8 else 1 if base<=15 else 2]
        targets[category].append([question,base])
        evidence=dict(paper_id='paper',paper_file_id='pdf',page=1,basis='Invented rubric',method='Synthetic check',
                      checked_on='2026-01-01')
        def score(units):
            return dict(state='known',score_units=units,evidence=evidence)
        source=dict(paper_id='paper',paper_file_id='pdf',page=1,sha256=HASH,occurrences=[
            dict(ordinal=0,source_key=str(base),region=dict(page_index=0,rect=[0.1,0.2,0.8,0.9]))])
        del old['score']
        current={**old,'schema_version':3,'original_score':score(250 if base<=8 else 400),
                 'source_snapshot':[source]}
        if base<=8:
            current['historical_verifications']=[dict(
                historical_question_id=question,historical_sha256=sha256(raw).hexdigest(),
                conclusion='confirmed_placeholder',corrected_score=score(250),source=source,
                input=dict(historical_revision_id=base,part_id=None,stored_points=0,
                           independent_evidence=HASH,verifier='Synthetic reviewer'))]
        elif base<=15:
            current['unmapped_scores']=[dict(label='a',original_score=score(150)),
                                        dict(label='b',original_score=score(250))]
        db.execute("INSERT INTO question_revision(id,question_id,base_revision_id,scope,content_version,content_json) "
                   "VALUES(?,?,?,'user',3,?)",(100+base,question,base,json.dumps(current)))
    db.commit()
    return targets


class AuditFaults(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.folder=Path(self.temp.name)
        self.library=self.folder/'library'
        db,self.resource=fixture(self.library)
        self.addCleanup(db.close)
        self.db=db
        old=self.capture()
        backup(db,'preupgrade',9,1)
        db.commit()
        rolled_back=self.capture()
        db.execute("UPDATE backup_record SET verified=0,error='interrupted fixture snapshot',"
                   "archive_sha256=NULL,file_count=0 WHERE id='preupgrade'")
        migrate(db,MIGRATIONS[9:])
        db.commit()
        migrated=self.capture()
        self.targets=append_revisions(db)
        backup(db,'corrected',10,1)
        db.commit()
        corrected=self.capture()
        restored=copy.deepcopy(corrected)
        for row in restored['backups']:
            if row[0]=='corrected':
                row[5:9]=[None,0,0,'interrupted fixture snapshot']
        self.phases=dict(zip(PHASES,(old,migrated,corrected,restored,rolled_back,copy.deepcopy(corrected))))

    def capture(self, library=None):
        result=generate(library or self.library)
        for table in result['business'].values():
            del table['row_sha256']
        result['qualified_ids'] = []
        # Use the historical manifest schema. Full generator metadata remains covered by the fixture.
        for key in ('schema_objects','application_id','integrity'):
            del result[key]
        return result

    def change_current(self, expression):
        self.db.execute('DROP TRIGGER question_revision_no_update')
        self.db.execute('UPDATE question_revision SET content_json='+expression+' WHERE id=101')
        self.db.commit()
        self.reflect_current_change()

    def reflect_current_change(self):
        # Rebuild all current manifests to force the audit past the file-binding gate.
        current=self.capture()
        for phase in ('corrected10','restored10','rollback10'):
            self.phases[phase].update({k: copy.deepcopy(v) for k,v in current.items() if k!='backups'})

    def run_audit(self, expected=None):
        for phase, content in self.phases.items():
            (self.folder/f'{phase}-manifest.json').write_text(json.dumps(content),encoding='utf-8')
        targets=self.folder/'targets.json'
        targets.write_text(json.dumps(self.targets),encoding='utf-8')
        result=subprocess.run([sys.executable,'-B',str(HERE/'score01b_preservation_audit.py'),
                               str(self.folder),str(self.library),'--targets',str(targets)],
                              capture_output=True,text=True,check=False)
        if expected is None:
            self.assertEqual(result.returncode,0,result.stderr)
            self.assertTrue(json.loads(result.stdout)['target_identity_match'])
        else:
            self.assertNotEqual(result.returncode,0,result.stdout)
            self.assertIn(expected,result.stderr)
            self.assertFalse(result.stdout)

    def test_control(self):
        self.run_audit()

    def test_01_history(self):
        self.db.execute('DROP TRIGGER question_revision_no_update')
        self.db.execute("UPDATE question_revision SET content_json=json_set(content_json,'$.stem.audit',1) WHERE id=1")
        self.db.commit()
        self.reflect_current_change()
        self.run_audit('old_revisions')

    def test_02_fixed_reference(self):
        self.db.execute('DROP TRIGGER composition_item_no_update')
        self.db.execute('UPDATE composition_item SET revision_id=101 WHERE position=1')
        self.db.commit()
        self.reflect_current_change()
        self.run_audit('fixed_references')

    def test_03_missing_draft(self):
        self.db.execute('DELETE FROM edit_draft')
        self.db.commit()
        self.reflect_current_change()
        self.run_audit('drafts')

    def test_04_resource_bytes(self):
        self.resource.write_bytes(b'X'+RESOURCE[1:])
        self.run_audit('Registered resource bytes differ')

    def test_05_missing_resource(self):
        self.resource.unlink()
        self.run_audit('FileNotFoundError')

    def test_06_wrong_target_same_count(self):
        self.targets['fractional_zero_corrected'][0]=['different-identity',1]
        self.run_audit('registered and corrected identities differ')

    def test_07_duplicate_correction(self):
        self.db.execute('INSERT INTO question_revision(question_id,base_revision_id,scope,content_version,content_json) '
                        'SELECT question_id,base_revision_id,scope,content_version,content_json '
                        'FROM question_revision WHERE id=101')
        self.db.commit()
        self.reflect_current_change()
        self.run_audit('duplicate correction')

    def test_08_inherited_review(self):
        self.db.execute('DROP TRIGGER verification_record_no_delete')
        self.db.execute('DELETE FROM verification_record WHERE revision_id=1')
        self.db.execute("INSERT INTO verification_record(revision_id,reviewer,checked_on,evidence,verdict) "
                        "VALUES(101,'Fixture','2026-01-01','invented inheritance','passed')")
        self.db.commit()
        self.reflect_current_change()
        self.run_audit('new revision inherited formal review')

    def test_09_backup_ledger(self):
        for phase,key in [('rollback9','original'),('restored10','corrected'),('rollback10','corrected')]:
            with self.subTest(phase=phase):
                ledger=self.phases[phase]['backups']
                row=next(row for row in ledger if row[0]==key)
                previous=row[3]
                row[3]='checkpoint'
                self.run_audit('AssertionError')
                row[3]=previous

    def test_10_reactivation_loses_revision(self):
        rolled_back = self.folder / 'reactivated-library'
        shutil.copytree(self.library, rolled_back)
        with sqlite3.connect(rolled_back / 'study.sqlite3') as reactivated:
            reactivated.execute('DROP TRIGGER question_revision_no_delete')
            reactivated.execute('DELETE FROM revision_search_text WHERE revision_id=118')
            reactivated.execute('DELETE FROM question_revision WHERE id=118')
        reactivated.close()
        self.phases['rollback10'] = self.capture(rolled_back)
        self.run_audit('business')

    def test_11_inventory_stale_for_database(self):
        self.db.execute("INSERT INTO favorite_collection(id,name) VALUES('extra','New synthetic folder')")
        self.db.commit()
        self.run_audit('Generated manifest differs from recorded field: business')

    def test_12_snapshot_check_mismatch(self):
        self.change_current("json_set(content_json,'$.historical_verifications[0].source.page',2)")
        self.run_audit('historical verification source')


if __name__ == '__main__':
    unittest.main()
