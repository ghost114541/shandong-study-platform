$ErrorActionPreference='Stop'
$profiles=Get-CimInstance Win32_UserProfile | Where-Object LocalPath -match '\\G05POC01[RS]?_N$'
function Get-Summary {
 $items=@(Get-CimInstance Win32_StartupCommand)
 $extra=@($items|Where-Object {$_.UserSID -in $profiles.SID -or $_.Location -match 'G05POC01' -or $_.Command -match 'G05POC01'})
 $other=@($items | Where-Object {$_ -notin $extra})
 $list=Get-Process -IncludeUserName | Where-Object UserName -match '\\G05POC01[RS]?_N$'
 $procs=Get-CimInstance Win32_Process | Where-Object {$_.Name -in 'msedgewebview2.exe','splwow64.exe','PrintDialog.exe','g05-synthetic.exe','dllhost.exe','ctfmon.exe','RuntimeBroker.exe','PrintIsolationHost.exe','fontdrvhost.exe','conhost.exe','SearchProtocolHost.exe','ApplicationFrameHost.exe','explorer.exe','taskhostw.exe','sihost.exe','backgroundTaskHost.exe','WerFault.exe','rundll32.exe','node.exe','powershell.exe','Probe.exe'}
 $owned=@($procs|Where-Object {($_|Invoke-CimMethod -MethodName GetOwnerSid -ErrorAction SilentlyContinue).Sid -in $profiles.SID})
 $data=[ordered]@{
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
Get-Summary | Set-Content "$PSScriptRoot\final-host.json" -Encoding ASCII
