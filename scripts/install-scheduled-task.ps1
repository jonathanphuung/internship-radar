param(
  [ValidateRange(5, 1440)]
  [int]$Minutes = 30
)

$projectDirectory = Split-Path -Parent $PSScriptRoot
$nodePath = (Get-Command node -ErrorAction Stop).Source
$notifyScript = Join-Path $projectDirectory "src\notify.js"
$taskName = "Internship Radar Discord Notifications"
$argument = "`"$notifyScript`""
$action = New-ScheduledTaskAction -Execute $nodePath -Argument $argument -WorkingDirectory $projectDirectory
$trigger = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) `
  -RepetitionInterval (New-TimeSpan -Minutes $Minutes)
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -ExecutionTimeLimit (New-TimeSpan -Minutes 5)

Register-ScheduledTask -TaskName $taskName -Action $action -Trigger $trigger -Settings $settings `
  -Description "Checks public career boards and sends new SWE internships to Discord." -Force

Write-Host "Installed '$taskName' to run every $Minutes minutes."
Write-Host "The task reads DISCORD_WEBHOOK_URL from the account environment."
