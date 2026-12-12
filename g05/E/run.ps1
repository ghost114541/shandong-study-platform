param([string]$root='C:\G05POC01E')
$ErrorActionPreference='Stop'
if(Test-Path $root){throw 'exists'}
$admin="$PSScriptRoot\admin.ps1"
$proc=Start-Process "$env:windir\System32\WindowsPowerShell\v1.0\powershell.exe" -Verb RunAs -WindowStyle Hidden -PassThru -ArgumentList "-NoProfile -NonInteractive -File ""$admin"" -root $root"
$done=$false
while(!$proc.HasExited){
 if(!$done -and (Test-Path "$root\readyD")){
  if((Get-FileHash "$root\tools\Probe.exe").Hash -ne '489A885A65E0D7A43ECF7FFFB3785F36AF06CB6A709F912152268D37F77CADB0'){throw 'hash'}
  & "$root\tools\Probe.exe" D ([Security.Principal.WindowsIdentity]::GetCurrent().User.Value) | Set-Content "$PSScriptRoot\D.txt" -Encoding ASCII
  $done=$true
 }
 Start-Sleep -Milliseconds 500
}
$proc.ExitCode
if(Test-Path "$root\events.txt"){Get-Content "$root\events.txt" -Tail 10}
