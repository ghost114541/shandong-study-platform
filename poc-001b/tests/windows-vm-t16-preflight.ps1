# Read-only T16 admission check for a pristine, offline Schema 9 fixture.
# Inputs must be independently recorded by the host controller before guest boot.
# Never pass values read back from the guest as the expected identifiers.
param([Guid]$ExpectedVm, [Guid]$ExpectedImage, [string]$ExpectedSerial)
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
if ($env:OS -ne 'Windows_NT' -or (Get-CimInstance Win32_ComputerSystem).Model -ne 'VirtualBox') { throw 'VirtualBox guest required' }
if ($ExpectedVm -ne '6b7b803e-3425-4677-89d6-b29f1f2aee3e' -or [Guid](Get-CimInstance Win32_ComputerSystemProduct).UUID -ne $ExpectedVm) { throw 'Unexpected VM' }
if ($ExpectedImage -ne '44542227-ba50-4135-bd22-5f00c4f6984b' -or [string]::IsNullOrWhiteSpace($ExpectedSerial)) { throw 'Missing host image binding' }
if ((Get-NetAdapter -Physical | Where-Object Status -eq Up) -or (Get-SmbMapping)) { throw 'Not isolated' }
$d = @(Get-Disk | Where-Object { $_.Size -eq 2GB -and $_.FriendlyName -eq 'VBOX HARDDISK' })
if ($d.Count -ne 1 -or $d[0].IsBoot -or $d[0].IsSystem -or $d[0].SerialNumber.Trim() -ne $ExpectedSerial.Trim()) { throw 'Wrong fault disk' }
if ((Get-Partition -DriveLetter K).DiskNumber -ne $d[0].Number -or (Get-Volume -DriveLetter K).FileSystemLabel -ne 'KPVMFAULT') { throw 'Wrong volume' }
function Assert-TestPath([string]$Path) {
    if ($Path -notmatch '^K:\\T16\\' -or [IO.Path]::GetFullPath($Path) -ne $Path) { throw 'Outside fixture' }
    while ($Path) {
        if ((Get-Item -LiteralPath $Path -Force).Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Redirected path' }
        $Path = Split-Path -Parent $Path
    }
}
if ($env:APPDATA -ne 'K:\T16\Roaming' -or [Environment]::GetFolderPath('ApplicationData') -ne $env:APPDATA) { throw 'Profile not isolated' }
$profileRoot = 'K:\T16\Roaming\org.shandong-study.score-b-test-f0c12026'
$pointer = "$profileRoot\data-protection\root.json"
$db = 'K:\T16\synthetic9\study.sqlite3'
Assert-TestPath $pointer
Assert-TestPath $db
if ((Get-Content -Raw -LiteralPath $pointer | ConvertFrom-Json).active -ne 'K:\T16\synthetic9') { throw 'Wrong active root' }
if ((Get-FileHash -LiteralPath $db).Hash -ne 'cc71125ab06ac7778aee53bb7e0e982778b031d66f7bc3e23b1eff0101e41c88' -or (Test-Path "$db-wal") -or (Test-Path "$db-journal")) { throw 'Not the pristine synthetic database' }
[pscustomobject]@{ FreeBytes=(Get-Volume -DriveLetter K).SizeRemaining; PointerSHA256=(Get-FileHash -LiteralPath $pointer).Hash; AdmissionOnly=$true }
