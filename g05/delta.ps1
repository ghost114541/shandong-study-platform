$ErrorActionPreference='Stop'
$profiles=Get-CimInstance Win32_UserProfile | Where-Object LocalPath -match '\\G05POC01[RS]?_N$'
function Get-Summary {
 $items=@(Get-CimInstance Win32_StartupCommand)
 $extra=@($items|Where-Object {$_.UserSID -in $profiles.SID -or $_.Location -match 'G05POC01' -or $_.Command -match 'G05POC01'})
 $other=@($items | Where-Object {$_ -notin $extra})
 $list=Get-Process -IncludeUserName | Where-Object UserName -match '\\G05POC01[RS]?_N$'
 $procs=Get-CimInstance Win32_Process | Where-Object {$_.Name -in 'msedgewebview2.exe','splwow64.exe','PrintDialog.exe','g05-synthetic.exe','dllhost.exe','ctfmon.exe','RuntimeBroker.exe','PrintIsolationHost.exe','fontdrvhost.exe','conhost.exe','SearchProtocolHost.exe','ApplicationFrameHost.exe','explorer.exe','taskhostw.exe','sihost.exe','backgroundTaskHost.exe','WerFault.exe','rundll32.exe','node.exe','powershell.exe','Probe.exe'}
 $owned=@($procs|Where-Object {($_|Invoke-CimMethod -MethodName GetOwnerSid -ErrorAction SilentlyContinue).Sid -in $profiles.SID})
 $delta=@(foreach($row in $items){
  $remaining=@($items|Where-Object {$_ -ne $row}|ForEach-Object {$_.Name+$_.Command}|Sort-Object)
  $digest=[BitConverter]::ToString([Security.Cryptography.SHA256]::Create().ComputeHash([Text.Encoding]::UTF8.GetBytes(($remaining -join '|')))).Replace('-','')
  if($digest -eq '7456F901C03C991F400A6CF48D7963C0B1B40D0448C914182A8772414C713235'){
   $kind='unclassified'
   foreach($word in 'OneDrive','MicrosoftEdge','EdgeAutoLaunch','SecurityHealth','Teams','Codex','G05POC01','G05Synthetic','Probe.exe','WindowsTerminal','Discord','Steam','ChatGPT','Adobe','Update','Office','Copilot','PowerToys','PhoneExperienceHost','CrossDevice','RtkAud','NVIDIA'){
    if(($row.Name+$row.Command) -match [regex]::Escape($word)){$kind=$word;break}
   }
   [ordered]@{kind=$kind;testSid=($row.UserSID -in $profiles.SID);machine=($row.Location -match 'HKLM|Common Startup');restoredDigest=$digest}
  }
 })
 $data=[ordered]@{delta=$delta;
  testAccounts=@(Get-LocalUser | Where-Object Name -like 'G05POC01*').Count; loadedProfiles=@($profiles|Where-Object Loaded).Count; profiles=$profiles.Count;loaded=@($profiles|Where-Object {Test-Path "Registry::HKEY_USERS\$($_.SID)"}).Count
  testProcesses=@($list|ForEach-Object ProcessName);sidProcesses=@($owned|ForEach-Object Name)
  count=$items.Count;extra=$extra.Count
  syntheticStartup=@($items|Where-Object Command -match 'g05-synthetic|G05Synthetic|Probe.exe').Count
  kinds=@($extra|ForEach-Object {if($_.Command -match 'OneDrive'){'OneDrive'}elseif($_.Command -match 'Edge'){'Edge'}else{'other'}})
  hash=[BitConverter]::ToString([Security.Cryptography.SHA256]::Create().ComputeHash([Text.Encoding]::UTF8.GetBytes((@($items|ForEach-Object {$_.Name+$_.Command}|Sort-Object) -join '|')))).Replace('-','')
  excludingTest=[BitConverter]::ToString([Security.Cryptography.SHA256]::Create().ComputeHash([Text.Encoding]::UTF8.GetBytes((@($other|ForEach-Object {$_.Name+$_.Command}|Sort-Object) -join '|')))).Replace('-','')
 }
 $data|ConvertTo-Json
}
Get-Summary | Set-Content "$PSScriptRoot\delta.json" -Encoding ASCII
