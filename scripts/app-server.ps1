# Starts the dev server for the installed app, and stops it again once the
# app's window has been closed for a few seconds.
#
# Windows runs this (through app-server.vbs) when the "Starting…" page opens a
# repairledger: link. If the server is already running, for example because
# `npm run dev` was started by hand, it does nothing and never stops it.
param(
	[string]$ProjectDir = (Split-Path $PSScriptRoot -Parent),
	[int]$Port = 3000,
	[string]$Command = "npm run dev",
	# Installed Edge and Chrome apps title their window "<app name> - <page>".
	[string]$WindowPattern = "^Repair Ledger - ",
	[int]$GraceSeconds = 10
)
$ErrorActionPreference = "Stop"

# Only one copy at a time, in case the link is opened twice.
$mutex = New-Object System.Threading.Mutex($false, "Local\RepairLedgerAppServer$Port")
if (-not $mutex.WaitOne(0)) { exit }

function Test-ServerUp {
	[bool](Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue)
}
if (Test-ServerUp) { exit }

Add-Type @"
using System;
using System.Text;
using System.Text.RegularExpressions;
using System.Runtime.InteropServices;
public static class AppWindows {
	delegate bool EnumProc(IntPtr window, IntPtr data);
	[DllImport("user32.dll")] static extern bool EnumWindows(EnumProc callback, IntPtr data);
	[DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr window);
	[DllImport("user32.dll", CharSet = CharSet.Unicode)]
	static extern int GetWindowText(IntPtr window, StringBuilder text, int max);
	// True if a visible window's title matches the pattern.
	public static bool AnyOpen(string pattern) {
		var found = false;
		var regex = new Regex(pattern);
		EnumWindows((window, data) => {
			if (!IsWindowVisible(window)) return true;
			var title = new StringBuilder(512);
			GetWindowText(window, title, 512);
			if (regex.IsMatch(title.ToString())) { found = true; return false; }
			return true;
		}, IntPtr.Zero);
		return found;
	}
}
"@

# The server's output goes to a log, for when something goes wrong.
$logDir = Join-Path $ProjectDir ".logs"
New-Item -ItemType Directory -Force $logDir | Out-Null
$log = Join-Path $logDir "app-server.log"
$server = Start-Process cmd.exe -ArgumentList "/c $Command > `"$log`" 2>&1" `
	-WorkingDirectory $ProjectDir -WindowStyle Hidden -PassThru

# Wait for the app's window to close. A short grace period covers reloads
# and closing one window while opening another.
$closedSince = $null
while (-not $server.HasExited) {
	Start-Sleep -Seconds 2
	if ([AppWindows]::AnyOpen($WindowPattern)) {
		$closedSince = $null
	} elseif ($null -eq $closedSince) {
		$closedSince = Get-Date
	} elseif (((Get-Date) - $closedSince).TotalSeconds -ge $GraceSeconds) {
		break
	}
}

# Stop the server and everything it started (Next.js and Convex's local
# backend). Convex keeps its data in SQLite, which is safe to stop at any time.
if (-not $server.HasExited) {
	taskkill.exe /PID $server.Id /T /F | Out-Null
}
