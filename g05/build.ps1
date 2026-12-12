$ErrorActionPreference='Stop'
$base='2f568a4a08d332f071129cf4072cbda56467208a'
$dir=Join-Path (Split-Path (Get-Location).Path) 'g05-build'
New-Item $dir -ItemType Directory | Out-Null
git archive --format=tar -o "$dir/src.tar" $base poc-001b poc-001
tar -xf "$dir/src.tar" -C $dir
Set-Location "$dir/poc-001b"
foreach($file in 'src-tauri/tauri.conf.json','src-tauri/src/preview_lifecycle.rs'){
 $path=(Resolve-Path $file).Path
 $src=[IO.File]::ReadAllText($path).Replace('org.shandong-study.knowpaper-preview','org.example.g05poc01.synthetic').Replace('"mainBinaryName": "knowpaper-preview"','"mainBinaryName": "g05-synthetic"')
 [IO.File]::WriteAllText($path,$src)
}
npm.cmd ci --no-audit --no-fund --prefer-offline
if($LASTEXITCODE){throw 'npm'}
$env:CARGO_BUILD_JOBS='2'
$env:CARGO_PROFILE_RELEASE_OPT_LEVEL='0'
Import-Module "C:\Program Files\Microsoft Visual Studio\18\Community\Common7\Tools\Microsoft.VisualStudio.DevShell.dll"
Enter-VsDevShell -VsInstallPath "C:\Program Files\Microsoft Visual Studio\18\Community" -SkipAutomaticLocation -DevCmdArguments "-arch=x64 -host_arch=x64"
$sdk=$env:G05_SDK
$inc="$sdk\microsoft.windows.sdk.cpp\c\Include\10.0.26100.0"
$libs="$sdk\microsoft.windows.sdk.cpp.x64\c"
$env:LIB="$libs\um\x64;$libs\ucrt\x64;$env:LIB"
$env:INCLUDE="$inc\um;$inc\ucrt;$inc\shared;$inc\winrt;$env:INCLUDE"
$env:Path="$sdk\microsoft.windows.sdk.cpp\c\bin\10.0.26100.0\x64;$env:Path"
npm.cmd run tauri -- build --no-bundle -- --locked
if($LASTEXITCODE){throw 'build'}
