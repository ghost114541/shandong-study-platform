from pathlib import Path
import hashlib,json,re,sys
root=Path(sys.argv[1])
def read(d,n):
    return json.loads((root/d/(n+'.json')).read_text('utf8'))
def sha(b):
    return hashlib.sha256(b).hexdigest()
def search(n):
    return read('search',n)
assert search('queries')[9:]+search('extra')==search('replay')
assert len(search('replay'))==78
for name in ['initial','upgrade','before','restored']:
    other={'before':'after'}.get(name,name+'-end')
    assert search(name)==search(other)
assert [k for k,v in search('before').items() if v!=search('restored')[k]]==['backup_record']
cases=search('union')
assert len(cases)==20 and cases==search('union-restored')
total=0
for case in cases:
    groups={}
    filters=set()
    for scope,pages in case['pages'].items():
        ids={}
        for i,page in enumerate(pages):
            q=page['query']
            assert q['page']==i and q['scope']==scope and q['keyword']==case['keyword']
            filters.add(json.dumps({k:v for k,v in q.items() if k not in ('page','scope')},sort_keys=True))
            assert page['r']['has_next']==(i+1<len(pages))
            for h in page['r']['hits']:
                assert h['id'] not in ids
                ids[h['id']]=h['current_revision_id']
            total+=1
        groups[scope]=set(ids.items())
    assert len(filters)==1
    assert groups['all']==groups['stem']|groups['answer']|groups['analysis']
print(len(cases),'unions, pages per pass',total)
life=root/'life'
for p in life.glob('pre*.pdf'):
    a,b=[re.sub(rb"/(CreationDate|ModDate) \(D:\d{14}",rb"/\1 (D:",f.read_bytes()) for f in (p,life/p.name[3:])]
    assert a==b,p
for d,num in ([('life',16)] if sys.argv[2:]==['--daily'] else [('life',16),('print',18)]):
    pdf=read(d,'pdf')
    assert len(pdf)==num
    for name,row in pdf.items():
        data=(root/d/(name+'.pdf')).read_bytes()
        assert sha(data)==row['sha256'] and len(data)==row['bytes']
        assert len(row['checks'])==row['pages']
        for c in row['checks']:
            assert sha((root/d/'pages'/f"{name}-{c['page']}.png").read_bytes())==c['sha256']
        if name.startswith('pre'):
            assert row['checks']==pdf[name[3:]]['checks']
            assert row['orderedText']==pdf[name[3:]]['orderedText']
    print(d,num,'PDFs',sum(r['pages'] for r in pdf.values()),'pages')
for p in life.glob('*.json'):
    data=json.loads(p.read_text('utf8'))
    if 'sqlite_sequence' in data:
        assert len([k for k in data if '/' not in k])==57
        for k,r in data.items():
            if '/' in k: assert k.endswith(r['sha256']) and r['bytes']>0
old=read('life','1.0.0')
latest=read('life','1.1.0')
core=[r for k,r in old.items() if k.startswith('C')]
assert len(core)==17 and len({r['subject_id'] for r in core})==9 and sum(len(r['content']['parts']) for r in core)==16
assert len(old)==len(latest)==32
assert [k for k in old if old[k]!=latest[k]]==['C01','C04','C06','C10','C13']
for key,pair in read('life','book').items():
    paper,answers=pair['paper'],pair['answers']
    ids=[e['revision_id'] for e in paper['entries']]
    assert ids==[e['revision_id'] for e in answers['entries']]
    if key=='full':assert ids==[r['id'] for r in core]
    print(key,ids,paper.get('total_units'))
