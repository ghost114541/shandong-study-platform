param([string]$root='C:\G05POC01B')
$ErrorActionPreference='Stop'
if(Test-Path $root){throw 'exists'}
$admin="$PSScriptRoot\admin.ps1"
$proc=Start-Process "$env:windir\System32\WindowsPowerShell\v1.0\powershell.exe" -Verb RunAs -WindowStyle Hidden -PassThru -ArgumentList "-NoProfile -NonInteractive -File ""$admin"" -root $root"
$done=$false
while(!$proc.HasExited){
 if(!$done -and (Test-Path "$root\readyD")){
  if((Get-FileHash "$root\tools\Probe.exe").Hash -ne 'F150411F47585BF0F05DCFE66B6FCF447F45CB448F0D1778712D1FB9312632CB'){throw 'hash'}
  & "$root\tools\Probe.exe" D | Set-Content "$PSScriptRoot\D.txt" -Encoding ASCII
  $done=$true
 }
 Start-Sleep -Milliseconds 500
}
$proc.ExitCode
if(Test-Path "$root\events.txt"){Get-Content "$root\events.txt" -Tail 10}
