# Starts the dev server for the installed app, and stops it again once the
# app's window has been closed for a few seconds.
#
# Windows runs this (through app-server.vbs) when the "Starting…" page opens a
# repairledger: link. If the server is already running, for example because
# `npm run dev` was started by hand, it does nothing and never stops it.
param(
	[string]$ProjectDir = (Split-Path $PSScriptRoot -Parent),
	[int]$Port = 3000,
	# The database, and the web server's production build (app-start.mjs
	# rebuilds it when the code has changed). Each logs to .logs/<name>.log.
	# They're started separately because through `convex dev --start`,
	# Next.js gets a console window of its own.
	[hashtable]$Commands = @{
		convex = "npx convex dev"
		next   = "node scripts/app-start.mjs $Port"
	},
	# Installed Edge and Chrome apps title their window "<app name> - <page>",
	# or just "<app name>" when the page's title is the app name (the dashboard).
	[string]$WindowPattern = "^Repair Ledger( - |$)",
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
	// Titles of all visible windows, for the log.
	public static string[] Titles() {
		var titles = new System.Collections.Generic.List<string>();
		EnumWindows((window, data) => {
			if (!IsWindowVisible(window)) return true;
			var title = new StringBuilder(512);
			GetWindowText(window, title, 512);
			if (title.Length > 0) titles.Add(title.ToString());
			return true;
		}, IntPtr.Zero);
		return titles.ToArray();
	}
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

# Each program's output goes to its own log, for when something goes wrong.
$logDir = Join-Path $ProjectDir ".logs"
New-Item -ItemType Directory -Force $logDir | Out-Null
# What this script decides, kept apart from the server's own output.
$watchLog = Join-Path $logDir "app-window.log"
function Write-Watch([string]$message) {
	Add-Content -Path $watchLog -Value "$(Get-Date -Format "yyyy-MM-dd HH:mm:ss") $message"
}
$servers = foreach ($name in $Commands.Keys) {
	$log = Join-Path $logDir "$name.log"
	Start-Process cmd.exe -ArgumentList "/c $($Commands[$name]) > `"$log`" 2>&1" `
		-WorkingDirectory $ProjectDir -WindowStyle Hidden -PassThru
}
function Test-Running { -not ($servers | Where-Object HasExited) }

Write-Watch "started the server (processes $($servers.Id -join ", "))"

# Wait for the app's window to close. A short grace period covers reloads
# and closing one window while opening another.
$closedSince = $null
while (Test-Running) {
	Start-Sleep -Seconds 2
	if ([AppWindows]::AnyOpen($WindowPattern)) {
		$closedSince = $null
	} elseif ($null -eq $closedSince) {
		$closedSince = Get-Date
		$titles = [AppWindows]::Titles() | Where-Object { $_ -match "Repair" }
		Write-Watch "no app window; Repair windows: $($titles -join ' | ')"
	} elseif (((Get-Date) - $closedSince).TotalSeconds -ge $GraceSeconds) {
		break
	}
}

# Stop the server and everything it started (Next.js and Convex's local
# backend). Convex keeps its data in SQLite, which is safe to stop at any time.
if (Test-Running) {
	Write-Watch "app window closed; stopping the server"
} else {
	Write-Watch "part of the server stopped by itself; stopping the rest"
}
foreach ($server in $servers) {
	if (-not $server.HasExited) { taskkill.exe /PID $server.Id /T /F | Out-Null }
}
