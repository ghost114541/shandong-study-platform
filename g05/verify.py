from pathlib import Path
import re,hashlib
p=Path(__file__).parent
for d in (p/'B',p/'C',p/'D',p/'E',p):
 lines=(d/'events.txt').read_text(encoding='utf-8-sig').splitlines()
 assert lines[-1]=='finished'
 def state(name):
  return {x.split()[1]:x.split(' ',2)[2] for x in lines if x.startswith(name+' ')}
 before=state('initial')
 after=state('rollback')
 assert len(before)==18 and all(after[k]==v for k,v in before.items())
 assert all(';;;ROLE_N' not in s for s in after.values())
 for k,v in state('granted').items():
  assert after[k].split()[:2]==v.split()[:2]
 assert hashlib.sha256(b'new+N').hexdigest().upper() in after[r'vault\fresh\test']
 diff={key for key,v in state('before').items() if state('after').get(key)!=v}
 if d==p:
  assert diff=={'startup'}
  print('F immediate startup DIFFERENCE',state('before')['startup'],state('after')['startup'])
 else:assert not diff
 assert lines.count('baseline 5')==4
 assert lines.count('DEC27 OK')==2
 assert lines.count('N removed')==lines.count('O removed')==1
 print(d.name,'baseline restored',len(before),'retained additions',len(after)-len(before),'host sets',len(state('after')))
 if 'app O exit=0' in lines:
  art=[x for x in lines if x.startswith('ART ')]
  checks=[x for x in lines if x.startswith('app/')]
  assert len(checks)==3*len(art) and all(x.endswith(' 5') for x in checks)
  print('O denied on app artifacts',len(art))
 if d.name=='B':continue
 for role,block in [('O1',lines[lines.index('first O exit=0')+1:lines.index('readyD')]),('O2',lines[lines.index('second O exit=0')+1:]),('D',(d/'D.txt').read_text().splitlines())]:
  assert 'match=True admin=False users=True' in block[0]
  assert 'control OK' in block
  for k in ('enum','archiveRun','archiveRead','shortcut','renamedRun','parentDeleteChild','vaultDelete'):
   assert k+' 5' in block
  for action in ('read','write','delete','rename','remove','replace','create'):
   found={x for x in block if not x.startswith('app/') and x.endswith('/'+action+' 5') and x.count('/')==2}
   assert len(found)==14,(action,len(found))
  print(role,'14 x 7 denied')
def sha(file):return hashlib.sha256(file.read_bytes().replace(b"\r\n",b"\n")).hexdigest()
manifest=p/'SHA256SUMS'
if manifest.exists():
 for entry in manifest.read_text().splitlines():
  digest,name=entry.split('  ',1)
  assert sha(p.parent/name)==digest,name
 print('manifest verified')

original=(p/'original.md').read_text(encoding="utf-8-sig")
matrix=(p.parent/'G05_POC_01_TEST_MATRIX.md').read_text(encoding="utf-8-sig")
rows=re.findall(r"^\| DEC-\d{2} .*$",original,re.M)
actual=re.findall(r"^\| DEC-\d{2} .*$",matrix,re.M)
assert len(rows)==len(actual)==32
for i,(row,line) in enumerate(zip(rows,actual),1):
 assert row.startswith(f"| DEC-{i:02} |") and line.startswith(row)
print("32 source rows matched")
import json
host=json.loads((p/'delta.json').read_text())
assert not any(host[k] for k in ('testAccounts','loadedProfiles','loaded','testProcesses','sidProcesses','syntheticStartup','extra'))
assert host['profiles']==3 and host['count']==5
assert host['delta'][0]['restoredDigest']==state('before')['startup'].split()[1]
assert host['delta'][0]['kind']=='MicrosoftEdge'
assert 'APP return OK' in lines and 'APP exit=1' in lines
print("Host PARTIAL: MicrosoftEdge difference. Print cancellation FAIL retained.")
