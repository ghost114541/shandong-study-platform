$ErrorActionPreference='Stop'
$os=Get-CimInstance Win32_OperatingSystem
$vol=Get-CimInstance Win32_LogicalDisk -Filter "DeviceID='C:'"
$me=[Security.Principal.WindowsIdentity]::GetCurrent()
$admins=(Get-LocalGroupMember -SID S-1-5-32-544).SID.Value
$users=Get-LocalUser
$wv=Get-ChildItem 'HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients' | ForEach-Object {Get-ItemProperty $_.PSPath} | Where-Object name -Match WebView
[ordered]@{
 os=$os.Caption; build=$os.BuildNumber; arch=$env:PROCESSOR_ARCHITECTURE
 freeMiB=[int]($os.FreePhysicalMemory/1024); freeGiB=[int]($vol.FreeSpace/1GB); fs=$vol.FileSystem
 DAdminMember=$me.User.Value -in $admins
 elevated=[Security.Principal.WindowsPrincipal]::new($me).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
 otherEnabledAdmins=@($users|Where-Object {$_.Enabled -and $_.SID.Value -in $admins -and $_.SID.Value -ne $me.User.Value}).Count
 conflicts=@($users|Where-Object Name -in 'G05POC01_N','G05POC01_O').Count
 exists=Test-Path 'C:\G05POC01'
 parentReparse=[bool]((Get-Item C:\).Attributes -band 1024)
 parentRules=@((Get-Acl C:\).Access | ForEach-Object {"$($_.AccessControlType) $($_.FileSystemRights) $($_.InheritanceFlags) $($_.PropagationFlags)"})
 WebView2=$wv.pv
} | ConvertTo-Json
