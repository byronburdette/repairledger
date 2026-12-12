' Runs app-server.ps1 without a console window flashing up. Windows calls
' this for repairledger: links (see register-launcher.ps1).
Set shell = CreateObject("WScript.Shell")
folder = CreateObject("Scripting.FileSystemObject").GetParentFolderName(WScript.ScriptFullName)
shell.Run "powershell.exe -NoProfile -ExecutionPolicy Bypass -File """ & folder & "\app-server.ps1""", 0, False
