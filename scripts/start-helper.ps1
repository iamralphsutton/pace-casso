# Starts the Pacecasso helper (the worker behind pacecasso.com/draw) on this PC.
# Launched by the "Pacecasso Helper" icon on the desktop. Keep the window open
# while you use the site; close it to stop the helper.
#
# Only one helper may run at a time (two would race for the same uploads), so
# this closes the old one first: clicking the icon is a restart (Dec 29). It used
# to say "already running" and leave the old version going.

$Host.UI.RawUI.WindowTitle = "Pacecasso Helper"
$repo = Split-Path -Parent $PSScriptRoot
Set-Location $repo

function Find-OldHelper {
  # the old window first, then the helper itself
  @(Get-CimInstance Win32_Process -Filter "Name = 'powershell.exe'" |
    Where-Object { $_.ProcessId -ne $PID -and $_.CommandLine -match '-File\s+"?[^"]*start-helper\.ps1' })
  @(Get-CimInstance Win32_Process -Filter "Name = 'node.exe'" |
    Where-Object { $_.CommandLine -match 'perceptual[\\/]worker\.ts' })
}

$old = @(Find-OldHelper)
if ($old.Count -gt 0) {
  Write-Host ""
  Write-Host "  Closing the old helper first..." -ForegroundColor Yellow
  $old | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
  Start-Sleep -Seconds 2
  if (@(Find-OldHelper).Count -gt 0) {
    Write-Host "  The old helper would not close. Restart the PC, then click the icon again." -ForegroundColor Red
    [void][Console]::ReadLine()
    exit 1
  }
}

Write-Host ""
Write-Host "  Pacecasso helper is starting." -ForegroundColor Green
Write-Host "  Leave this window open while you use pacecasso.com."
Write-Host "  Close this window to stop the helper."
Write-Host ""

$env:SITE = "https://www.pacecasso.com"
npx tsx scripts/perceptual/worker.ts

Write-Host ""
Write-Host "  The helper stopped. Press Enter to close this window." -ForegroundColor Red
[void][Console]::ReadLine()
