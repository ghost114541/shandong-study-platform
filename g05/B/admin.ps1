param([string]$root='C:\G05POC01B')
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
 $pi.UserName="G05POC01_$k";$pi.Domain=$env:COMPUTERNAME;$pi.Password=$keys[$k]
 $pi.RedirectStandardOutput=$true
 $p=[Diagnostics.Process]::Start($pi)
 $out=$p.StandardOutput.ReadToEnd()
 $p.WaitForExit()
 Record "$phase $k exit=$($p.ExitCode)"
 Record $out.Trim()
 if($p.ExitCode){throw 'probe'}
}
try{
 HostState 'before'
 New-SafeDir "$root\archive" $false
 New-SafeDir "$root\vault" $false
 New-Item tools,exchange -ItemType Directory | Out-Null
 Copy-Item "$src\Probe.exe" tools
 if((Get-FileHash tools\Probe.exe).Hash -ne 'F150411F47585BF0F05DCFE66B6FCF447F45CB448F0D1778712D1FB9312632CB'){throw 'probe hash'}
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
  $name="G05POC01_$k"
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
 for($i=0;$i -lt 25;$i++){Start-Sleep -Seconds 1}
 Invoke-Role N second
 Invoke-Role O second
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
  if($u.Name -eq "G05POC01_$k"){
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
