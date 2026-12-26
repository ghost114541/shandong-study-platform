"""Offline check of FINAL-002-D public artifacts. Only writes to a temporary copy."""
import hashlib
import json
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile

if not __debug__:
    raise RuntimeError("Run with Python assertions enabled")
tests = Path(__file__).resolve().parent
root = Path(sys.argv[1]) if len(sys.argv)>1 else tests.parents[1]/'final002d-evidence'

def read(name):
    return json.loads((root/(name+'.json')).read_text('utf8'))

def digest(rows):
    return hashlib.sha256(json.dumps(rows,separators=(',',':')).encode()).hexdigest()

def additions(left, right, expected, files=0):
    a,b=read(left),read(right)
    delta={}
    assert a.keys() <= b.keys() and len(b)-len(a)==files
    for k,item in a.items():
        if '/' in k:
            assert item==b[k]
            continue
        if k!='sqlite_sequence':
            assert all(row in b[k]['rows'] for row in item['rows']), (left,right,k)
        n=b[k]['count']-item['count']
        if n: delta[k]=n
    assert delta==expected,(left,right,delta)
    print(left,right,'preserved, allowed rows',sum(delta.values()),'new files',files)

build=(root/'build.txt').read_text('utf8')
exe=re.search(r'Final SHA256 ([A-F0-9]{64})',build)[1]
assert build.count(exe)==2 and '1 passed; 0 failed' in build
count=0
for d in ['lesson','author','life','search','daily']:
    log=(root/(d+'.txt')).read_text('utf8')
    assert log.startswith('client '+exe.lower()) and log.strip().endswith('exit=0')
    for name in re.findall(r'inventory (\S+) integrity ok, FK empty, sequences checked',log):
        snap=read(d+'/'+name)
        assert sum('/' not in k for k in snap)==(45 if name=='fresh' else 57)
        for k,r in snap.items():
            if '/' in k:
                assert k.endswith('/'+r['sha256']) and r['bytes']>0
            else:
                assert len(r['rows'])==r['count']
                assert all(re.fullmatch('[a-f0-9]{64}',v) for pair in r['rows'] for v in pair)
        if name.startswith('raw-'):
            assert read('search/'+name[4:])=={k:dict(count=r['count'],sha256=digest(r['rows'])) if 'rows' in r else r for k,r in snap.items()}
        count+=1
assert count==46
print('inventories',count,'EXE',exe)
assert read('lesson/fresh')['question']['count']==0
additions('lesson/seeded','lesson/end',dict(question_revision=1,sqlite_sequence=1,revision_search_text=1,
    attachment=1,lesson=2,lesson_revision=5,lesson_seal=5,lesson_head=2,lesson_choice=2,lesson_image=5,
    lesson_example=12,lesson_link=4,lesson_review=1,lesson_draft=7,lesson_draft_image=6,lesson_trash=2),1)
assert read('author/seed')==read('author/seeded')
additions('author/seed','author/before',dict(favorite_collection=1,favorite_member=1,favorite_target=1,edit_draft=1))
additions('author/before','author/end',dict(question=30,question_part=18,paper=2,question_occurrence=3,
    question_revision=32,composition=2,composition_item=2,revision_search_text=32,paper_user_metadata=2,
    attachment=3,revision_attachment=7,paper_file=2,paper_region=3,backup_record=1,edit_draft=17),5)
assert read('daily/initial')==read('life/restored')==read('daily/readonly')
additions('daily/initial','daily/two',dict(knowledge_point=1,question_knowledge=1))
additions('search/raw-initial','search/raw-upgrade',dict(read('life/allowed')['upgraded'],
    question_revision=6,revision_search_text=6),1)
additions('life/restored','search/raw-before',dict(knowledge_point=2,question=3,question_part=2,paper=1,
    question_occurrence=1,question_revision=4,question_knowledge=1,revision_search_text=4,question_annotation=1,
    question_tag=1,paper_user_metadata=1,trash_item=1))
additions('search/raw-before','search/raw-restored',dict(backup_record=1))
assert len(read('search/queries'))==74
assert len(list((root/'life').glob('pre*.pdf')))==8
assert {k:b['paper']['total_units'] for k,b in read('life/book').items() if k in ['scored','mixed']}==dict(scored=300,mixed=1820)
with tempfile.TemporaryDirectory() as temp:
    tmp=Path(temp)
    for d in ['life','search']:
        shutil.copytree(root/d,tmp/d)
    def run(script,*args):
        subprocess.run([sys.executable,'-X','utf8',tests/script,*args],check=True)
    run('c1c-check.py',tmp/'life','preserve')
    run('c1b-check.py',tmp/'life','--c2')
    for n in ['pdf','allowed']:
        assert json.loads((tmp/'life'/(n+'.json')).read_text('utf8'))==read('life/'+n)
    run('c2-check.py',tmp,'--daily')
print('D offline PASS')
