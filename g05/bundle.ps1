$ErrorActionPreference='Stop'
Set-Location "$PSScriptRoot\..\..\g05-build\poc-001b"
$guard=(Resolve-Path src-tauri/windows/preview-guards.nsh).Path
[IO.File]::WriteAllText($guard,[IO.File]::ReadAllText($guard).Replace('org.shandong-study.knowpaper-preview','org.example.g05poc01.synthetic'))
$ins=(Resolve-Path src-tauri/windows/preview-installer.nsi).Path
[IO.File]::WriteAllText($ins,[IO.File]::ReadAllText($ins).Replace('KnowPaper Preview','G05Synthetic').Replace('knowpaper-preview.next','g05-synthetic.next'))
foreach($v in '0.2.1','0.2.2'){
 $config=@{productName='G05Synthetic';version=$v;bundle=@{publisher='G05POC01';windows=@{webviewInstallMode=@{type='skip'}}}}
 $config | ConvertTo-Json -Depth 6 | Set-Content g05.json -Encoding utf8
 ./node_modules/.bin/tauri.cmd bundle -b nsis -c g05.json
 if($LASTEXITCODE){throw 'bundle'}
 Copy-Item "src-tauri/target/release/bundle/nsis/*$v*.exe" "../install$v.exe"
}
