param([string]$root='C:\G05POC01F')
$ErrorActionPreference='Stop'
if(Test-Path $root){throw 'exists'}
$admin="$PSScriptRoot\admin.ps1"
$proc=Start-Process "$env:windir\System32\WindowsPowerShell\v1.0\powershell.exe" -Verb RunAs -WindowStyle Hidden -PassThru -ArgumentList "-NoProfile -NonInteractive -File ""$admin"" -root $root"
$done=$false
while(!$proc.HasExited){
 if(!$done -and (Test-Path "$root\readyD")){
  if((Get-FileHash "$root\tools\Probe.exe").Hash -ne '6A270C1DED524BEC729129672F4AF12AEA67A2A3B3D34074858733CB6660FB81'){throw 'hash'}
  & "$root\tools\Probe.exe" D ([Security.Principal.WindowsIdentity]::GetCurrent().User.Value) | Set-Content "$PSScriptRoot\D.txt" -Encoding ASCII
  $done=$true
 }
 Start-Sleep -Milliseconds 500
}
$proc.ExitCode
if(Test-Path "$root\events.txt"){Get-Content "$root\events.txt" -Tail 10}
