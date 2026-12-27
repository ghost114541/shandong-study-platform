param([Parameter(Mandatory)]$Lab,[Parameter(Mandatory)]$Id,[Parameter(Mandatory)]$Expected)
$ErrorActionPreference='Stop'
$PSNativeCommandUseErrorActionPreference=$true
if($Id -cnotmatch '^org\.shandong-study\.score-b-test-[0-9a-f]{8}$'){throw 'isolation'}
$Lab=(Resolve-Path -LiteralPath $Lab).Path
$exe=Join-Path $Lab 'old.exe'
if((Get-FileHash $exe).Hash -ne $Expected){throw 'source hash'}
$profile=Join-Path $env:APPDATA $Id
$marker=Join-Path $Lab "$Id.b2-test"
foreach($p in @($profile,"$profile.knowpaper-libraries",$marker,"$env:LOCALAPPDATA/$Id")){if(Test-Path -LiteralPath $p){throw 'already used'}}
[IO.File]::WriteAllText($marker,$Id)
$env:D1_READER_ID=$Id
function Invoke-D1Fixture([string]$Phase){
    $env:D1_READER_PHASE=$Phase
    cargo test --offline --manifest-path src-tauri/Cargo.toml --bin shandong-poc-001b library_root::startup::tests::reader_fixture -- --exact --ignored --nocapture
}
function Get-D1Evidence {
    $items=Get-ChildItem -LiteralPath $profile -Recurse -Force -File
    $set=foreach($f in $items){$f.FullName.Substring($profile.Length)+' '+(Get-FileHash -LiteralPath $f.FullName).Hash}
    $set -join "`n"
}
foreach($phase in @('before-building','building','ready','published','complete')){
    if(Test-Path -LiteralPath $profile){throw 'reuse'}
    Invoke-D1Fixture $phase
    $before=Get-D1Evidence
    node --disable-warning=ExperimentalWarning tests/b2.mjs $exe $Id "$Lab/old-$phase" $Lab --d --d1b1 $phase
    if($phase -eq 'before-building'){Invoke-D1Fixture 'existing9'}
    else{
        if((Get-D1Evidence) -cne $before){throw 'old reader changed files'}
        Write-Output "unchanged $phase"
        Write-Output $before
    }
    $src=Get-Item -LiteralPath $profile -Force
    $newName="$Id.retained-$phase"
    if($src.FullName -cne $profile -or $src.LinkType -or $src.Parent.FullName -cne $env:APPDATA -or
       (Test-Path -LiteralPath (Join-Path $env:APPDATA $newName))){throw 'unexpected retention path'}
    Rename-Item -LiteralPath $profile -NewName $newName
}
