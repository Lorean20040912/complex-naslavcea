# Pornește demo-ul automat de fiecare dată când intrați în Windows (fără fereastră; jurnal în data-demo\demo.log).
#   Activare:    powershell -ExecutionPolicy Bypass -File E:\programare\site\deploy\autostart.ps1
#   Dezactivare: powershell -ExecutionPolicy Bypass -File E:\programare\site\deploy\autostart.ps1 -Remove
param([switch]$Remove)
$name = "Demo La Beciul din Stanca"
if ($Remove) {
  Unregister-ScheduledTask -TaskName $name -Confirm:$false -ErrorAction SilentlyContinue
  Write-Host "Pornirea automata a fost oprita."
  return
}
$script = Join-Path $PSScriptRoot "demo.ps1"
$user = "$env:USERDOMAIN\$env:USERNAME"
$action = New-ScheduledTaskAction -Execute "powershell.exe" -Argument "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$script`" -Log"
$trigger = New-ScheduledTaskTrigger -AtLogOn -User $user
$trigger.Delay = "PT30S"   # let the network come up first
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit ([TimeSpan]::Zero) `
  -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1) -MultipleInstances IgnoreNew
$principal = New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive -RunLevel Limited
Register-ScheduledTask -TaskName $name -Action $action -Trigger $trigger -Settings $settings -Principal $principal -Force | Out-Null
Write-Host "Gata: demo-ul porneste singur la fiecare intrare in Windows. Linkul: E:\programare\site\data-demo\LINK-DEMO.txt"
