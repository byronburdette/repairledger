# Registers the repairledger: link type for the current Windows user, so the
# app's "Starting…" page can start the local server. No admin rights needed.
#
#   powershell -ExecutionPolicy Bypass -File scripts\register-launcher.ps1
#   powershell -ExecutionPolicy Bypass -File scripts\register-launcher.ps1 -Remove
#
# Run it again after moving the project folder. Remove it before hosting the
# app online, where there's no local server to start.
param([switch]$Remove)
$ErrorActionPreference = "Stop"
$key = "HKCU:\Software\Classes\repairledger"

if ($Remove) {
	Remove-Item -Path $key -Recurse -ErrorAction SilentlyContinue
	Write-Output "Removed the repairledger: link type."
	exit
}

$vbs = Join-Path $PSScriptRoot "app-server.vbs"
New-Item -Path "$key\shell\open\command" -Force | Out-Null
Set-ItemProperty -Path $key -Name "(default)" -Value "URL:Repair Ledger server"
Set-ItemProperty -Path $key -Name "URL Protocol" -Value ""
# The link's address is never passed to the script, so a link can only ever
# start the server.
Set-ItemProperty -Path "$key\shell\open\command" -Name "(default)" `
	-Value "wscript.exe `"$vbs`""
Write-Output "Registered repairledger: to run $vbs"
