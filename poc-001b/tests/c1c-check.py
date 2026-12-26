import sys, json, zipfile, hashlib
from pathlib import Path
import pymupdf as pdf

root = Path(sys.argv[1])
def digest(b):
    return hashlib.sha256(b).hexdigest()

if sys.argv[2] == 'author':
    doc = pdf.open()
    p = doc.new_page()
    p.insert_text((60, 160), 'Original C04 revised / f(x)=2x+3')
    p.insert_text((60, 195), 'a. f(4) [1.50 points]')
    p.insert_text((60, 225), 'b. Solve f(x)=1 [1.75 points]')
    doc.save(root/'revision.pdf')
    sys.exit()

if sys.argv[2] == 'audit':
    for name in ['first','next']:
        with zipfile.ZipFile(root/(name+'.studyzip')) as z:
            files = {k:z.read(k) for k in z.namelist()}
            m = json.loads(files['manifest.json'])
            assert len(files)==len(z.namelist())==1+len(m['files'])
            assert set(files)=={'manifest.json'}|{x['path'] for x in m['files']}
            for x in m['files']:
                b=files[x['path']]
                assert len(b)==x['bytes'] and digest(b)==x['sha256']
            assert all(b'C1C-PRIVATE' not in b for b in files.values())
            assert m['counts']==dict(knowledge=0,questions=32,papers=2,images=3,pdfs=2)
            assert m['exact']['historical_policy']=='excluded'
            (root/(name+'-manifest.json')).write_text(json.dumps(m,indent=2))
            assert all(k.startswith(('attachments/','paper-pdfs/')) or k in
                ['manifest.json',m['license_manifest'],'data/questions.jsonl','data/knowledge.jsonl','data/papers.jsonl'] for k in files)
            print(name,'verified members',len(files))
    for variant in ['digest','missing','source']:
        d=files.copy()
        q='data/questions.jsonl'
        if variant=='digest':
            d[q]=d[q].replace(b'C01',b'X01',1)
            assert d[q]!=files[q]
        elif variant=='missing':
            del d[next(k for k in d if k.startswith('attachments/'))]
        else:
            rows=[json.loads(line) for line in d[q].splitlines()]
            next(r for r in rows if r['id']=='C04')['content']['source_snapshot'][0]['page']=2
            d[q]=(''.join(json.dumps(r,ensure_ascii=False,separators=(',',':'))+'\n' for r in rows)).encode()
            next(x for x in m['files'] if x['path']==q).update(bytes=len(d[q]),sha256=digest(d[q]))
            d['manifest.json']=json.dumps(m).encode()
        with zipfile.ZipFile(root/(variant+'.studyzip'),'x') as out:
            for k,b in d.items():
                out.writestr(k,b)
    sys.exit()

assert sys.argv[2]=='preserve'
def load(n):
    return json.loads((root/(n+'.json')).read_text('utf8'))
def counts(s):
    return {k:int(v) for k,v in (item.split('=') for item in s.split())}

common='pack_operation=1 pack_version=1 pack_file=9 pack_operation_blob=5 pack_question_version=32 pack_paper_version=2 pack_paper_file=2 pack_paper_occurrence=3'
allow={
    'installed':counts(common+' question=32 question_part=20 paper=2 question_occurrence=3 question_revision=32 sqlite_sequence=1 revision_search_text=32 attachment=3 revision_attachment=7 paper_file=2 paper_region=3 pack_identity=1 pack_question_owner=32 pack_paper_owner=2'),
    'personal':counts('knowledge_point=1 question=2 question_revision=3 sqlite_sequence=2 verification_record=1 composition=3 composition_item=13 question_knowledge=1 revision_search_text=3 favorite_collection=1 favorite_target=1 favorite_member=1 edit_draft=1 draft_attachment=1 lesson=1 lesson_revision=1 lesson_seal=1 lesson_head=1 lesson_choice=1 lesson_example=1 lesson_draft=1'),
    'upgraded':counts(common+' question_occurrence=1 question_revision=5 revision_search_text=5 revision_attachment=1 paper_file=1 paper_region=1'),
    'backed':{'backup_record':1},
    'restored':{'backup_record':1},
}
if 'full' in load('book'):
    allow['personal'].update(composition=4,composition_item=30)
    assert load('installed')==load('read-only')
    assert load('personal')==load('printed')
for start,end in [('empty','installed'),('installed','personal'),('personal','upgraded'),('upgraded','backed'),('upgraded','restored')]:
    a,b=load(start),load(end)
    assert set(a)<=set(b)
    delta={}
    for k,item in b.items():
        if '/' in k:
            if k in a: assert item==a[k]
            continue
        if k!='sqlite_sequence':
            assert all(row in item['rows'] for row in a[k]['rows']), (start,end,k)
        n=item['count']-a[k]['count']
        if n:delta[k]=n
    assert delta==allow[end],delta
    assert len(b)-len(a)==dict(installed=5,upgraded=1).get(end,0)
    print(start,end,'allowed additions only',delta)
for n in ['same','badbase','clash','next','first','other','digest','missing','source']:
    assert load('before-'+n)==load('after-'+n)==load('personal' if n in ['same','badbase','clash'] else 'upgraded')
assert load('after-update')==load('after-restore')
assert load('restored')==load('final')
assert load('upgraded')==load('checked')
assert {r[0] for r in load('backed')['backup_record']['rows']}=={r[0] for r in load('restored')['backup_record']['rows']}
(root/'allowed.json').write_text(json.dumps(allow,indent=2))
print('Verified all preservation transitions')
