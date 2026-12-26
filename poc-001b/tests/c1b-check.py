import sys,json,re,hashlib
from pathlib import Path
import pymupdf as pdf
from PIL import Image
root=Path(sys.argv[1])
c2=sys.argv[2:]==['--c2']
c1c=c2 or sys.argv[2:]==['--c1c']
def read(name):return json.loads((root/(name+'.json')).read_text('utf8'))
def sha(b):return hashlib.sha256(b).hexdigest()
def norm(t):return re.sub(r'\s','',t)
def words(x):
 if not x:return ''
 return norm(x.get('text',''))+''.join(map(words,x.get('content',[])))
def write(name,obj):(root/(name+'.json')).write_text(json.dumps(obj,ensure_ascii=False,indent=2),'utf8')
book=read('book')
out={}
pages=root/'pages'
pages.mkdir(exist_ok=True)
for path in sorted(root.glob('*.pdf')):
 if c1c and path.name=='revision.pdf':continue
 name,mode=path.stem.split('-')
 doc=pdf.open(path)
 data=out[path.stem]=dict(bytes=path.stat().st_size,sha256=sha(path.read_bytes()),pages=len(doc),checks=[])
 text=''
 for i,p in enumerate(doc,1):
  pix=p.get_pixmap(matrix=pdf.Matrix(1.5,1.5))
  png=pages/f'{path.stem}-{i}.png'
  pix.save(png)
  assert abs(p.rect.width-595)<2 and abs(p.rect.height-842)<2
  t=p.get_text()
  assert f"{i} / {len(doc)}" in t
  assert len(norm(t))>8 and '\ufffd' not in t
  text+=t
  boxes=[b[:4] for b in p.get_text('blocks') if b[4].strip()]
  assert all(p.rect.contains(pdf.Rect(b)) for b in boxes)
  data['checks'].append(dict(page=i,sha256=sha(png.read_bytes()),chars=len(t),images=[a['digest'].hex() for a in p.get_image_info(hashes=True)],drawings=len(p.get_drawings())))
 (pages/(path.stem+'.txt')).write_text(text,'utf8')
 print(path.stem,len(doc),repr(text[-34:]))
def visible(k):
 return norm(re.sub(r'(?m)^\d+ / \d+\s*$','',(pages/(k+'.txt')).read_text('utf8')))
def number(n):return ('%g'%(n/100))+'分'
def expected(name,mode):
 if name=='restart':name='full'
 snap=book['unknown' if name=='single' else name][mode]
 title='知卷试题' if name=='single' else snap['title']
 scoring=snap.get('exact_mode')
 legacy=name=='legacy'
 total=snap.get('total_units')
 result=title+('题卷' if mode=='paper' else '答案解析卷')+'·'
 result+=('自定义计分·总分14分' if legacy else ('无计分练习' if scoring in (None,'practice') else
   ('原卷计分' if scoring=='original' else '自定义计分')+'·总分'+('未知' if total==None else number(total))))
 result+='试题'
 for i,e in enumerate(snap['entries'],1):
  for j,x in enumerate([e]+e['parts']):
   label=f'第{i}题'+(f'（{j}）' if j else '')
   result+=label+('' if j else '·'+e['subject'])
   if legacy:result+='（7分）'
   if scoring in ('original','custom'):
    score=number(x['score']) if x['score']!=None else ('分值未知' if scoring=='original' else '未单独赋分')
    result+=score if j else '（'+score+'）'
   if mode=='paper':result+=words(x['main'])
   else:
    result+=words(x['context'])+label+'参考答案'+(words(x['main']) or '·暂无答案')
    result+=label+'解析'+(words(x['analysis']) or '·暂无解析')
 return norm(result)
assert len(out)==(16 if c2 else 6 if c1c else 18)
for k,data in out.items():
 name,mode=k.split('-')
 if c2:name=name.removeprefix('pre')
 actual=visible(k)
 for f in {'fixed':['f(x)=2x+3'],'scored':['f(x)=2x+3'],'full':['f(x)=2x+3','CaCO\u200b+2HCl→?3'],'original':['f(x)=2x+3'],'mixed':['x2']*4+['f(x)=2x+3'],'legacy':['x2']*4,'legal':['1+2','2+2']}.get('full' if name=='restart' else name,[]):
  assert f in actual,(k,f)
  actual=actual.replace(f,'',1)
 exp=expected(name,mode)
 if actual!=exp:
  i=next((i for i,(a,b) in enumerate(zip(actual,exp)) if a!=b),min(len(actual),len(exp)))
  raise ValueError((k,i,actual[i:i+50],exp[i:i+50]))
 if mode=='paper':assert '参考答案' not in actual and '解析' not in actual
 data['orderedText']=sha(actual.encode())
 assert '公共更新后求面积' not in actual and '个人更新后求立方' not in actual
if c2:
 for key in ('full','fixed','scored','mixed'):
  for mode in ('paper','answers'):
   k=key+'-'+mode
   a,b=out[k],out['pre'+k]
   assert a['checks']==b['checks'] and a['orderedText']==b['orderedText'],k
   assert (pages/(k+'.txt')).read_bytes()==(pages/('pre'+k+'.txt')).read_bytes()
   with pdf.open(root/(k+'.pdf')) as x,pdf.open(root/('pre'+k+'.pdf')) as y:
    a['metadataDiff']={f:[y.metadata[f],v] for f,v in x.metadata.items() if y.metadata[f]!=v}
   if key=='full':
    source=Path(__file__).resolve().parents[1]/'output/final002c0'
    assert [v for page in a['checks'] for v in page['images']]==[hashlib.md5(Image.open(source/(f+'.png')).convert('RGB').tobytes()).hexdigest() for f in ('C10','C11','C14')]
if c1c:
 source=Path(__file__).resolve().parents[1]/'output/final002c0/C10.png'
 for mode in ('paper','answers'):
  data=out['fixed-'+mode]
  assert [v for page in data['checks'] for v in page['images']]==[hashlib.md5(Image.open(source).convert('RGB').tobytes()).hexdigest()]
  with pdf.open(root/('fixed-'+mode+'.pdf')) as doc:
   for a,b in [('第1页','第2页'),('观察记录第1天','记录结束')]:
    start,end=[next(i for i,p in enumerate(doc) if label in norm(p.get_text())) for label in (a,b)]
    assert start<end
  for term in ('C1C-PRIVATE','蓝漆','电压U','A.25'):
   assert term not in visible('fixed-'+mode)
  assert '总分3分' in visible('scored-'+mode)
 write('pdf',out)
 print('Verified',len(out),'PDFs',sum(v['pages'] for v in out.values()),'pages')
 sys.exit()
for mode in ('paper','answers'):
 assert out['restart-'+mode]['checks']==out['full-'+mode]['checks']
 for name,count in [('full',3),('legal',4)]:
  def images(m):return [v for x in out[name+'-'+m]['checks'] for v in x['images']]
  source=Path(__file__).resolve().parents[1]/'output/final002c0'
  original=['C10','C11','C14'] if name=='full' else ['C10','C14']*2
  # PyMuPDF ImageInfo digest is MD5 of decoded pixels. File integrity uses SHA-256.
  assert images(mode)==[hashlib.md5(Image.open(source/(f+'.png')).convert('RGB').tobytes()).hexdigest() for f in original]
  assert len(images(mode))==count and images(mode)==images('paper')
 assert '请在答案中保留单位' in visible('long-'+mode)
 with pdf.open(root/('long-'+mode+'.pdf')) as doc:
  start,end=[next(i for i,p in enumerate(doc) if label in norm(p.get_text())) for label in ('第1页','第2页')]
  assert start<end
 assert '第1页' in visible('long-'+mode) and '第2页' in visible('long-'+mode)
 for k in ('full','legacy','mixed'):assert any(x['drawings']>=15 for x in out[k+'-'+mode]['checks'])
write('pdf',out)
baseline=read('print-before')
assert baseline==read('print-after')==read('restart-after')
for phase in ('seed','before','print-before'):
 d=read(phase)
 assert len([k for k in d if '/' not in k])==57
 for k,v in d.items():
  if '/' in k:assert v==baseline[k]
  elif k!='sqlite_sequence':
   assert all(row in baseline[k]['rows'] for row in v['rows']),k
 print(phase,sum(v['count'] for k,v in d.items() if '/' not in k and k!='sqlite_sequence'),len(d)-57)
print('Verified',len(out),'PDFs',sum(v['pages'] for v in out.values()),'pages')
