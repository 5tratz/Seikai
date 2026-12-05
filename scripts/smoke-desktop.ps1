# Launches the built desktop binary, verifies it created its local database and
# captures the window. Intended for agents/CI that cannot look at a screen.
#
#   pwsh -File scripts/smoke-desktop.ps1
#
# Writes .artifacts/m1-shell.png and prints runtime facts. Always stops the app.

param(
    [string]$ExePath = "$PSScriptRoot\..\apps\desktop\src-tauri\target\debug\seikai.exe",
    [string]$ShotPath = "$PSScriptRoot\..\.artifacts\m1-shell.png",
    [int]$WaitSeconds = 10
)

$ErrorActionPreference = "Stop"
$exe = (Resolve-Path -LiteralPath $ExePath).Path
$appData = Join-Path $env:APPDATA "app.seikai.companion"

if (Test-Path $appData) {
    Remove-Item -LiteralPath $appData -Recurse -Force
}

Write-Output "launching $exe"
$proc = Start-Process -FilePath $exe -PassThru
try {
    Start-Sleep -Seconds $WaitSeconds

    Write-Output "process alive: $(-not $proc.HasExited)"
    if ($proc.HasExited) {
        Write-Output "exit code: $($proc.ExitCode)"
        return
    }

    $db = Join-Path $appData "seikai.db"
    Write-Output "database created: $(Test-Path $db)"
    if (Test-Path $db) {
        Write-Output "database size: $((Get-Item $db).Length) bytes"
    }
    Get-ChildItem -LiteralPath $appData -ErrorAction SilentlyContinue |
        Select-Object Name, Length |
        Format-Table -AutoSize |
        Out-String |
        Write-Output

    Add-Type -AssemblyName System.Drawing
    Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public static class Win {
    [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
    [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hWnd, out RECT lpRect);
    [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left, Top, Right, Bottom; }
}
"@

    $handle = (Get-Process -Id $proc.Id).MainWindowHandle
    Write-Output "window handle: $handle"
    if ($handle -eq 0) {
        Write-Output "no window appeared"
        return
    }

    [Win]::SetForegroundWindow($handle) | Out-Null
    Start-Sleep -Milliseconds 900

    $rect = New-Object Win+RECT
    [Win]::GetWindowRect($handle, [ref]$rect) | Out-Null
    $width = $rect.Right - $rect.Left
    $height = $rect.Bottom - $rect.Top
    Write-Output "window rect: $($rect.Left),$($rect.Top) ${width}x${height}"

    if ($width -le 0 -or $height -le 0) {
        Write-Output "window has no measurable size"
        return
    }

    New-Item -ItemType Directory -Force -Path (Split-Path -Parent $ShotPath) | Out-Null
    $bitmap = New-Object System.Drawing.Bitmap $width, $height
    $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
    try {
        $graphics.CopyFromScreen($rect.Left, $rect.Top, 0, 0, $bitmap.Size)
        $bitmap.Save($ShotPath, [System.Drawing.Imaging.ImageFormat]::Png)
        Write-Output "screenshot: $ShotPath"
    }
    finally {
        $graphics.Dispose()
        $bitmap.Dispose()
    }
}
finally {
    if (-not $proc.HasExited) {
        Stop-Process -Id $proc.Id -Force
        Write-Output "stopped pid $($proc.Id)"
    }
}
