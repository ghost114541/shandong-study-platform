param([int]$AppPid)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
for($i=0;$i -lt 24;$i++){
 $ids=@($AppPid)
 $set=Get-CimInstance Win32_Process -Filter "Name='msedgewebview2.exe'"
 for($j=0;$j -lt 3;$j++){$ids+=@($set|Where-Object {$_.ParentProcessId -in $ids -and $_.ProcessId -notin $ids}|ForEach-Object ProcessId)}
 foreach($id in $ids){
 $filter=[System.Windows.Automation.PropertyCondition]::new([System.Windows.Automation.AutomationElement]::ProcessIdProperty,[int]$id)
 $windows=[System.Windows.Automation.AutomationElement]::RootElement.FindAll([System.Windows.Automation.TreeScope]::Children,$filter)
 foreach($win in $windows){
 if($win.Current.Name -in 'Print','打印'){
  $pattern=$win.GetCurrentPattern([System.Windows.Automation.WindowPattern]::Pattern)
  $pattern.Close()
  Start-Sleep -Seconds 1
  try { if($win.Current.Name -in 'Print','打印'){exit 1} } catch {exit 0}
  exit 0
 }
 }
 }
 Start-Sleep -Milliseconds 400
}
exit 1
