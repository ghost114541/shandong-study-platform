$ErrorActionPreference = 'Stop'
$root = Join-Path ([IO.Path]::GetTempPath()) ('kp-reader-' + [guid]::NewGuid())
New-Item -ItemType Directory -Path $root | Out-Null
$source = Get-Content -Raw -Encoding UTF8 (Join-Path $PSScriptRoot 'FINAL-002_B_READER.html')
$checks = @"
<script>
window.onload=async()=>{
 let n=0
 function check(ok){if(!ok)throw Error('check '+(n+1));n++}
 try{
 const get=s=>document.querySelector(s)
 function query(id,count){
 get(id).click();check(panel.querySelectorAll('details').length===count);panel.querySelector('button').click()
 }
 for(let i=0;i<6;i++){
 subject.selectedIndex=i;subject.onchange()
 check(page.querySelector('h1')&&page.querySelector('details'))
 if(i<2) await page.querySelector('img').decode()
 if(i<2) check(page.querySelector('img').naturalWidth>0)
 if(i===1)check(page.querySelectorAll('td').length===6)
 if(i===2)check(page.querySelectorAll('sub').length===2)
 if(i===4)check(page.querySelector('blockquote'))
 if(i===5)check(page.querySelector('em'))
 query('#direct',1);query('#all',2)
 page.querySelector('button').click();check(point.selectedIndex===1&&!page.querySelector('details'))
 query('#all',1)
 }
 subject.selectedIndex=0;subject.onchange()
 check(page.querySelector('mfrac').getBoundingClientRect().height>0)
 get('#tabs').lastChild.click();check(!page.querySelector('math'))
 get('#tabs').firstChild.click();check(page.querySelectorAll('details').length===2)
 check(pin('q0',99).includes('alert')&&pin('q1',1).includes('alert'))
 page.querySelectorAll('summary').forEach(e=>e.click())
 page.scrollTop=180
 const y=page.scrollTop
 check(y>0&&page.innerText.includes('q0 #1'))
 get('#all').click();check(panel.innerText.includes('q0 #2'))
 panel.querySelector('summary').click();check(panel.querySelector('details').open)
 panel.querySelector('button').click()
 check(page.scrollTop===y&&page.querySelectorAll('details[open]').length===2&&page.innerText.includes('q0 #1'))
 document.title='PASS '+n
 }catch(e){document.title='FAIL '+e.message}
}
</script>
"@
$file = Join-Path $root 'check.html'
[IO.File]::WriteAllText($file,$source.Replace('</html>', $checks + '</html>'))
$chrome = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
$run = Start-Process -FilePath $chrome -WindowStyle Hidden -Wait -PassThru -ArgumentList @('--headless','--disable-background-networking','--no-first-run','--disable-sync','--dump-dom',("--user-data-dir=""$root\profile"""),([uri]$file).AbsoluteUri) -RedirectStandardOutput "$root\result.txt" -RedirectStandardError "$root\chrome.txt"
$result = [regex]::Match([IO.File]::ReadAllText("$root\result.txt"),'<title>(.*?)</title>').Groups[1].Value
Write-Output "$result ($root)"
if($run.ExitCode -ne 0 -or $result -ne 'PASS 44'){throw 'Reader check failed'}
