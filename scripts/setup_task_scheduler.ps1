# 毎日の自動実行を登録します。以前の AADD-DailyRun があれば置き換えます。
# 1日3回起動しますが、その日のアプリが公開済みなら何もせずに終わります。
# 2回目以降は、利用枠の上限や通信の失敗で止まったときの再挑戦です。
param(
    [datetime]$StartDate = (Get-Date).Date,
    [string[]]$Times = @('05:00', '11:00', '17:00')
)
$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$python = Join-Path $root 'venv\Scripts\pythonw.exe'
if (-not (Test-Path $python)) { throw "$python がありません。READMEの手順で venv を作ってください。" }

$task = @{
    TaskName    = 'AADD-DailyRun'
    Description = 'AADD: 今日のアプリを作り、検査して公開する'
    Action      = New-ScheduledTaskAction -Execute $python -Argument 'src\main.py' -WorkingDirectory $root
    Trigger     = $Times | ForEach-Object { New-ScheduledTaskTrigger -Daily -At ($StartDate.Date + [timespan]$_) }
    Settings    = New-ScheduledTaskSettingsSet -StartWhenAvailable -RunOnlyIfNetworkAvailable `
        -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -MultipleInstances IgnoreNew -WakeToRun `
        -ExecutionTimeLimit (New-TimeSpan -Hours 5)
    User        = "$env:USERDOMAIN\$env:USERNAME"
    RunLevel    = 'Limited'
    Force       = $true
}
try { Register-ScheduledTask @task | Out-Null }
catch { throw "登録できませんでした。以前のタスクが管理者権限で作られている場合は、管理者として開いたPowerShellで実行してください。`n$_" }

$info = Get-ScheduledTask -TaskName 'AADD-DailyRun' | Get-ScheduledTaskInfo
Write-Host "登録しました。次の実行: $($info.NextRunTime)"
