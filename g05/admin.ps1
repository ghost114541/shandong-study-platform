param([string]$root='C:\G05POC01F')
$ErrorActionPreference='Stop'
if($root -notmatch '^C:\\G05POC01[B-Z]?$' -or (Test-Path $root)){throw 'collision'}
if(!( [Security.Principal.WindowsPrincipal]::new([Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole(544))){throw 'admin'}
$src=(Resolve-Path "$PSScriptRoot\..\..\g05-build").Path
$ba=[Security.Principal.SecurityIdentifier]'S-1-5-32-544'
$bu=[Security.Principal.SecurityIdentifier]'S-1-5-32-545'
function New-SafeDir($path,$public){
 $acl=New-Object Security.AccessControl.DirectorySecurity
 $sd='O:BAG:BAD:P(A;OICI;FA;;;BA)(A;OICI;FA;;;SY)'
 if($public){$sd+='(A;OICI;0x1200a9;;;BU)'}
 $acl.SetSecurityDescriptorSddlForm($sd)
 if(Test-Path $path){throw 'exists'}
 $d=[IO.Directory]::CreateDirectory($path,$acl)
 if(($d.Attributes -band 1024) -or (Get-Acl $path).GetOwner([Security.Principal.SecurityIdentifier]) -ne $ba){throw 'unsafe'}
}
New-SafeDir $root $true
Set-Location $root
$log="$root\events.txt"
function Record($s){[IO.File]::AppendAllText($log,($s+[Environment]::NewLine))}
$ids=@{};$keys=@{}
function Snapshot($tag){
 $data=@(Get-Item vault; Get-ChildItem vault -Recurse -Force)
 foreach($i in $data){
  if($i.Attributes -band 1024){throw 'link'}
  $sd=(Get-Acl $i.FullName).Sddl
  foreach($k in $ids.Keys){$sd=$sd.Replace($ids[$k].Value,"ROLE_$k")}
  $sd=$sd -replace 'S-1-5-21-[0-9-]+','LOCAL'
  $hash=if($i.PSIsContainer){'-'}else{(Get-FileHash $i.FullName).Hash}
  $fid=(& fsutil.exe file queryfileid $i.FullName) -replace '^.*0x',''
  Record "$tag $($i.FullName.Substring($root.Length+1)) $fid $hash $sd"
 }
}
function HostState($tag){
 $sets=@{
  services=@(Get-Service | ForEach-Object Name)
  tasks=@(Get-ScheduledTask | ForEach-Object {$_.TaskPath+$_.TaskName})
  startup=@(Get-CimInstance Win32_StartupCommand | ForEach-Object {$_.Name+$_.Command})
  local=@(Get-LocalUser | ForEach-Object {$_.SID.Value+$_.Enabled})
  policy=@(Get-ExecutionPolicy -List | Out-String; (Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\System').EnableLUA; Get-NetFirewallProfile | ForEach-Object Enabled)
 }
 foreach($k in $sets.Keys){
  $bytes=[Text.Encoding]::UTF8.GetBytes(($sets[$k] | Sort-Object) -join '|')
  Record "$tag $k $($sets[$k].Count) $([BitConverter]::ToString([Security.Cryptography.SHA256]::Create().ComputeHash($bytes)).Replace('-',''))"
 }
}
function Invoke-Role($k,$phase){
 $pi=New-Object Diagnostics.ProcessStartInfo
 $pi.FileName="$root\tools\Probe.exe";$pi.WorkingDirectory=$root
 $pi.Arguments="$k $phase";$pi.UseShellExecute=$false;$pi.CreateNoWindow=$true
 $pi.UserName="G05POC01S_$k";$pi.Domain=$env:COMPUTERNAME;$pi.Password=$keys[$k]
 $pi.RedirectStandardOutput=$true
 $p=[Diagnostics.Process]::Start($pi)
 $out=$p.StandardOutput.ReadToEnd()
 $p.WaitForExit()
 Record "$phase $k exit=$($p.ExitCode)"
 Record $out.Trim()
 if($p.ExitCode){throw 'probe'}
}
function Invoke-Business {
 $test="$src\poc-001b\src-tauri\target\release\g05-synthetic.exe"
 if((Get-FileHash $test).Hash -ne 'B883487D0CCD42A8FF24A7D722879F20216987A0C50C4AFE98CD60A12ED14A29'){throw 'build'}
 Copy-Item $test tools
 Copy-Item "$src\install0.2.*.exe" tools
 Copy-Item "$PSScriptRoot\cancel.ps1" tools
 Copy-Item "$src\packs\small.studyzip" tools
 Copy-Item "$PSScriptRoot\business.mjs" tools
 foreach($file in 'windows-exact-revision.mjs','windows-exact-composition.mjs','windows-pdf-dialog.ps1'){Copy-Item "$src\poc-001b\tests\$file" tools}
 $picker="$root\tools\windows-pdf-dialog.ps1"
 $body=[IO.File]::ReadAllText($picker).Replace('if ($handle -ne', 'if ($handle -ne [IntPtr]::Zero) { Start-Sleep -Milliseconds 1600 }'+[Environment]::NewLine+'    if ($handle -ne')
 $body=$body.Replace('if ([PdfTestWindows]::Confirm($handle))', 'Start-Sleep -Milliseconds 900'+[Environment]::NewLine+'        [void][PdfTestWindows]::SetFilename($handle,$Filename)'+[Environment]::NewLine+'        Start-Sleep -Milliseconds 500'+[Environment]::NewLine+'        if ([PdfTestWindows]::Confirm($handle))')
 [IO.File]::WriteAllText($picker,$body)
 $pi=New-Object Diagnostics.ProcessStartInfo
 $pi.FileName="C:\Program Files\nodejs\node.exe";$pi.WorkingDirectory=$root
 $pi.Arguments="tools\business.mjs";$pi.UseShellExecute=$false;$pi.CreateNoWindow=$true
 $pi.UserName="G05POC01S_N";$pi.Domain=$env:COMPUTERNAME;$pi.Password=$keys.N
 $pi.LoadUserProfile=$true
 $pi.RedirectStandardOutput=$true;$pi.RedirectStandardError=$true
 $pi.StandardOutputEncoding=[Text.Encoding]::UTF8
 $p=[Diagnostics.Process]::Start($pi)
 $read=$p.StandardError.ReadToEndAsync()
 while(($line=$p.StandardOutput.ReadLine()) -ne $null){Record "APP $line"}
 $p.WaitForExit()
 Record "APP exit=$($p.ExitCode)"
 if($p.ExitCode){Record ("APP stderr "+(($read.Result -split "`n" | Where-Object {$_ -match '^(Error|AssertionError|TypeError|ReferenceError|SyntaxError)'}) -replace '[a-zA-Z]:[\\/].*','[path]'))}
}

try{
 HostState 'before'
 New-SafeDir "$root\archive" $false
 New-SafeDir "$root\vault" $false
 New-Item tools,exchange -ItemType Directory | Out-Null
 Copy-Item "$src\Probe.exe" tools
 if((Get-FileHash tools\Probe.exe).Hash -ne '6A270C1DED524BEC729129672F4AF12AEA67A2A3B3D34074858733CB6660FB81'){throw 'probe hash'}
 Copy-Item tools\Probe.exe archive\demo.exe
 Copy-Item archive\demo.exe archive\second.exe
 Rename-Item archive\second.exe renamed.exe
 $ln=(New-Object -ComObject WScript.Shell).CreateShortcut("$root\tools\demo.lnk")
 $ln.TargetPath="$root\archive\demo.exe";$ln.Save()
 Copy-Item "$src\seed\*" vault -Recurse
 Copy-Item vault\active\sample.png exchange
 $files=@(Get-ChildItem vault -File -Recurse | ForEach-Object {$_.FullName.Substring($root.Length+7).Replace('\','/')})
 ($files+@('restored/db','fresh/test')) | Set-Content tools\list -Encoding ASCII
 Set-Acl vault (Get-Acl vault)
  $orig=Get-Acl vault
 Snapshot 'initial'
 foreach($k in 'N','O'){
  $name="G05POC01S_$k"
  if(Get-LocalUser -Name $name -ErrorAction SilentlyContinue){throw 'collision'}
  $bytes=New-Object byte[] 36
  [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
  $keys[$k]=ConvertTo-SecureString ([Convert]::ToBase64String($bytes)+'#7aB') -AsPlainText -Force
  $u=New-LocalUser -Name $name -Password $keys[$k] -AccountExpires (Get-Date).AddHours(3)
  $ids[$k]=$u.SID
  if($u.SID.Value -notin (Get-LocalGroupMember -SID $bu).SID.Value){Add-LocalGroupMember -SID $bu -Member $u}
  if($u.SID.Value -in (Get-LocalGroupMember -SID $ba).SID.Value){throw 'group'}
  Record "$k created standard"
  Invoke-Role $k baseline
 }
 $acl=Get-Acl vault
 $acl.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new($ids.N,'Modify','ContainerInherit,ObjectInherit','None','Allow'))
 Set-Acl vault $acl
 Invoke-Role N first
 Snapshot 'granted'
 Invoke-Role O first
 Record 'readyD'
 New-Item readyD -ItemType File | Out-Null
 for($i=0;$i -lt 12;$i++){Start-Sleep -Seconds 1}
 Invoke-Role N second
 Invoke-Role O second
 Invoke-Business
 $base="C:\Users\G05POC01S_N\AppData"
 $paths=@("$base\Local\G05Synthetic","$base\Local\G05Results","$base\Roaming\org.example.g05poc01.synthetic","$base\Roaming\org.example.g05poc01.synthetic.knowpaper-libraries")
 $members=@(foreach($path in $paths){
  if(Test-Path $path){Get-ChildItem -LiteralPath $path -File -Recurse | Where-Object {$_.Name -in 'study.sqlite3','root.json','profile.lock','g05-synthetic.exe' -or $_.Extension -eq '.knowbackup'}}
 })
 if($members.Count){
 foreach($m in $members){Record ("ART "+$m.FullName.Substring($base.Length+1)+" "+(Get-FileHash $m.FullName).Hash)}
 $members | ForEach-Object {$_.FullName.Substring($base.Length+1)} | Set-Content tools\appfiles -Encoding ASCII
 Invoke-Role O app
 }
 Snapshot 'end'
}catch{Record "ERROR $($_.InvocationInfo.ScriptLineNumber) $($_.Exception.GetType().Name) $($_.Exception.HResult) $($_.Exception.InnerException.NativeErrorCode)"}
finally{
 try{
 if($orig -and $acl){
 Set-Acl vault $orig
 Snapshot 'rollback'
 foreach($k in $ids.Keys){Invoke-Role $k baseline}
 }
 }catch{Record "ROLLBACK_ERROR $($_.InvocationInfo.ScriptLineNumber)"}
 foreach($k in $ids.Keys){
  $u=Get-LocalUser -SID $ids[$k]
  if($u.Name -eq "G05POC01S_$k"){
   Disable-LocalUser -SID $ids[$k]
   $profiles=@(Get-CimInstance Win32_UserProfile | Where-Object SID -eq $ids[$k].Value)
   Record "$k profiles=$($profiles.Count)"
   Remove-LocalUser -SID $ids[$k]
   Record "$k removed"
  }
 }
 HostState 'after'
 Record 'finished'
}
