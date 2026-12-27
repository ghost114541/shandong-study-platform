$ErrorActionPreference='Stop'
$id='org.shandong-study.score-b-test-d1b1aa31'
$lab=(Resolve-Path ../../d1probe).Path
foreach($p in @($env:APPDATA,$env:LOCALAPPDATA)){if(Test-Path "$p/$id"){throw 'existing'}}
@{identifier=$id;build=@{beforeBuildCommand=''}}|ConvertTo-Json|Set-Content "$lab/config.json"
$f=(Resolve-Path src-tauri/src/main.rs).Path
$orig=[IO.File]::ReadAllBytes($f)
$src=[Text.Encoding]::UTF8.GetString($orig)
$probe=@"
            let p = app.path().app_data_dir().unwrap();
            assert_eq!(p, PathBuf::from(std::env::var_os("APPDATA").unwrap()).join("$id"));
            let trace = |step: &str| {
                eprintln!("{} roaming={} local={} control={} lock={} db={}",step,p.try_exists().unwrap(),app.path().app_local_data_dir().unwrap().try_exists().unwrap(),p.join("data-protection").try_exists().unwrap(),p.join("data-protection/profile.lock").try_exists().unwrap(),p.join("study.sqlite3").try_exists().unwrap());
                if p.is_dir() { for entry in p.read_dir().unwrap(){eprintln!("{:?}",entry.unwrap().file_name());} }
            };
            trace("setup");
"@
try {
$src=$src.Replace('    let _preview_guard', "    assert_eq!(context.config().identifier, `"$id`");`n    #[cfg(windows)]`n    let _preview_guard").Replace('            let mut pack_warning',"$probe`n            let mut pack_warning").Replace('let result = root.open_database','trace("locked"); let result = root.open_database').Replace('app.manage(DatabaseStartup(status));','trace("opened"); eprintln!("status={:?}",status); app.manage(DatabaseStartup(status)); app.handle().exit(0);')
[IO.File]::WriteAllText($f,$src)
Get-FileHash $f
npm run tauri build -- --debug --no-bundle --config "$lab/config.json" *> "$lab/build.log"
if($LASTEXITCODE){Get-Content "$lab/build.log" -Tail 18;throw 'build'}
Copy-Item src-tauri/target/debug/knowpaper-preview.exe "$lab/probe.exe" -ErrorAction Stop
Get-FileHash "$lab/probe.exe"
& "$lab/probe.exe" *> "$lab/trace.log"
$LASTEXITCODE
Get-Content "$lab/trace.log"
} finally {[IO.File]::WriteAllBytes($f,$orig)}
