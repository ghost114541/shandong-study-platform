param([Parameter(Mandatory)][string]$OutDir,[Parameter(Mandatory)][string]$Sdk,
      [string]$Vc='C:\Program Files\Microsoft Visual Studio\18\Community\VC\Tools\MSVC\14.51.36231')
$ErrorActionPreference='Stop'
$PSNativeCommandUseErrorActionPreference=$true
Set-Location "$PSScriptRoot/.."
$env:KNOWPAPER_TEST_PWSH='1'
$env:CARGO_NET_OFFLINE='true'
$env:PYTHONUTF8='1'
$w='10.0.26100.0'
$env:PATH="$Vc\bin\Hostx64\x64;$Sdk\bin\$w\x64;$env:PATH"
$env:LIB="$Vc\lib\x64;$Sdk\ucrt\x64;$Sdk\um\x64"
$env:INCLUDE="$Vc\include;$Sdk\Include\$w\ucrt;$Sdk\Include\$w\shared;$Sdk\Include\$w\um;$Sdk\Include\$w\winrt"
$seed='src-tauri/target/c1-b-c1c72f04/seed.knowbackup'
$empty='src-tauri/target/c1-c-c1c72f04/empty.knowbackup'
$lesson='src-tauri/target/b2-seed-b21b9ec26/seed.knowbackup'
if((Get-FileHash $seed).Hash -ne '4951d926fa2dbd10a49c20264553a5b8a6e54bda95502da83ff7c270ab44c627' -or
   (Get-FileHash $empty).Hash -ne 'bcce4f2f32943c0cb9a73a99dac3675f2ebf98d6c3362ecf29994cbf3e3a9024' -or
   (Get-FileHash $lesson).Hash -ne '7df5e95641071fff8d56781047f158dcc137e183526179ad68b5bfd8b75917d8'){throw 'unexpected seed'}
$d=(New-Item -ItemType Directory -Path $OutDir).FullName
$id='org.shandong-study.score-b-test-'+[guid]::NewGuid().ToString('N').Substring(0,8)
@{identifier=$id;build=@{beforeBuildCommand=''}} | ConvertTo-Json | Set-Content "$d/config.json"
$exe='src-tauri/target/debug/knowpaper-preview.exe'
& {
  git rev-parse HEAD
  node -v
  cargo -V
  python -V
  npm.cmd run build
  npm.cmd run tauri build -- --debug --no-bundle --config "$d/config.json"
  (Get-FileHash $exe).Hash
  cargo test --manifest-path src-tauri/Cargo.toml --offline --lib db::context::expiry_boundary -- --exact
  node tests/c1-model.mjs
} *> "$d/build.log"
$hash=(Get-FileHash $exe).Hash
function Invoke-DailyStage($stage,$arguments){
  node --disable-warning=ExperimentalWarning tests/b2.mjs $exe $id "$d/$stage" @arguments *> "$d/$stage.log"
  if((Get-FileHash $exe).Hash -ne $hash){throw 'EXE changed'}
  "exit=$LASTEXITCODE" | Add-Content "$d/$stage.log"
}
Invoke-DailyStage lesson @($lesson,'--d','--fresh-d')
Invoke-DailyStage author @($seed,'--c1','--c1c-prepare','--d')
Invoke-DailyStage life @("$d/author",'--c1','--c1c',$empty,'--c2','--d')
python -X utf8 tests/c1b-check.py "$d/life" --c2 *> "$d/pdf.log"
Invoke-DailyStage search @($empty,'--c1','--c1c1',"$d/life",'--c2','--d')
Invoke-DailyStage daily @("$d/life/round.knowbackup",'--c1','--daily','--d')
"Final SHA256 $hash" | Add-Content "$d/build.log"
