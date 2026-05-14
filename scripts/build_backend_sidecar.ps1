param(
    [string]$TargetTriple = ""
)

$ErrorActionPreference = "Stop"

$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot "..")
$BackendDir = Join-Path $RepoRoot "apps\backend"
$TauriDir = Join-Path $RepoRoot "apps\desktop\src-tauri"
$SidecarName = "research-pet-backend"

# -- Resolve project virtualenv Python --------------------------
# Must use the project .venv Python, not a global py/python.
# The global Python may have a different (or missing) PyMuPDF/fitz
# installation, producing a sidecar EXE that fails parser readiness.
$VenvPython = Join-Path $RepoRoot ".venv\Scripts\python.exe"
if (-not (Test-Path $VenvPython)) {
    throw "Project venv Python not found: $VenvPython"
}

Write-Host "- Build Python -------------------------------------------"
Write-Host "  $VenvPython"

$PythonVersion = & $VenvPython -c "import sys; print(sys.version)"
Write-Host "  $PythonVersion"
Write-Host ""

# -- Preflight: verify fitz / pymupdf are importable -----------
# fitz is a thin re-export wrapper (fitz/__init__.py does
# `from pymupdf import *`).  The real C extensions (_mupdf.pyd,
# _extra.pyd) and DLL (mupdfcpp64.dll) live in the pymupdf
# package.  If this preflight fails the build must abort.

# Create build root early so we can write the preflight script there
$BuildRoot = Join-Path $BackendDir "tmp\pyinstaller\sidecar-build"
New-Item -ItemType Directory -Force -Path $BuildRoot | Out-Null

$BuildRunId = "{0}-{1}" -f (Get-Date -Format "yyyyMMdd-HHmmss"), $PID
$BuildRunRoot = Join-Path $BuildRoot $BuildRunId
try {
    New-Item -ItemType Directory -Force -Path $BuildRunRoot | Out-Null
}
catch {
    Write-Host "  Build run directory creation failed; using shared build root."
    Write-Host "  $($_.Exception.Message)"
    $BuildRunRoot = $BuildRoot
}

Write-Host "- Parser preflight ---------------------------------------"

$PreflightScript = @'
import importlib.util
import os
import sys

print(f"Python executable: {sys.executable}")

fitz_spec = importlib.util.find_spec("fitz")
pymupdf_spec = importlib.util.find_spec("pymupdf")

print(f"fitz spec: {fitz_spec}")
print(f"pymupdf spec: {pymupdf_spec}")

if fitz_spec is None:
    raise SystemExit("PREFLIGHT FAIL: fitz module not found")

if pymupdf_spec is None:
    raise SystemExit("PREFLIGHT FAIL: pymupdf package not found")

import fitz
import pymupdf

print(f"fitz origin: {getattr(fitz, '__file__', None)}")
print(f"pymupdf origin: {getattr(pymupdf, '__file__', None)}")

version = (
    getattr(fitz, "VersionBind", None)
    or getattr(fitz, "VersionTuple", None)
    or getattr(pymupdf, "__version__", None)
)
print(f"pymupdf version: {version}")

pkg_dir = os.path.dirname(pymupdf.__file__)
print(f"pymupdf package dir: {pkg_dir}")

required_files = [
    "_mupdf.pyd",
    "_extra.pyd",
    "mupdfcpp64.dll",
]

for name in required_files:
    path = os.path.join(pkg_dir, name)
    if not os.path.exists(path):
        raise SystemExit(f"PREFLIGHT FAIL: missing {name} under {pkg_dir}")
    print(f"{name}: {os.path.getsize(path)} bytes")

print("PREFLIGHT PASS")
'@

$PreflightFile = Join-Path $BuildRunRoot "parser_preflight.py"
try {
    Set-Content -LiteralPath $PreflightFile -Value $PreflightScript -Encoding UTF8
    $PreviousErrorActionPreference = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    try {
        $PreflightResult = & $VenvPython $PreflightFile 2>&1
        $PreflightExitCode = $LASTEXITCODE
    }
    finally {
        $ErrorActionPreference = $PreviousErrorActionPreference
    }
}
catch {
    Write-Host "  File preflight script write failed; falling back to python -c."
    Write-Host "  $($_.Exception.Message)"
    $PreflightBytes = [System.Text.Encoding]::UTF8.GetBytes($PreflightScript)
    $PreflightEncoded = [Convert]::ToBase64String($PreflightBytes)
    $PreflightCommand = "import base64; exec(base64.b64decode('$PreflightEncoded').decode('utf-8'))"
    $PreviousErrorActionPreference = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    try {
        $PreflightResult = & $VenvPython -c $PreflightCommand 2>&1
        $PreflightExitCode = $LASTEXITCODE
    }
    finally {
        $ErrorActionPreference = $PreviousErrorActionPreference
    }
}

$PreflightResult | ForEach-Object {
    Write-Host "  $_"
}

if ($PreflightExitCode -ne 0) {
    throw "Parser preflight failed with exit code $PreflightExitCode. PyMuPDF/fitz is not importable in the project venv. Install with: $VenvPython -m pip install PyMuPDF"
}
Write-Host ""

if (-not $TargetTriple) {
    $HostLine = & rustc -vV | Select-String -Pattern "^host:"
    if (-not $HostLine) {
        throw "Could not determine Rust host target triple from rustc -vV."
    }
    $TargetTriple = ($HostLine.Line -replace "^host:\s*", "").Trim()
}

$DistDir = Join-Path $BuildRunRoot "dist"
$WorkDir = Join-Path $BuildRunRoot "work"
$SpecDir = Join-Path $BuildRunRoot "spec"
$EntryPoint = Join-Path $BackendDir "research_pet\sidecar.py"

foreach ($Path in @($DistDir, $WorkDir, $SpecDir)) {
    try {
        New-Item -ItemType Directory -Force -Path $Path | Out-Null
    }
    catch {
        if (-not (Test-Path -LiteralPath $Path -PathType Container)) {
            throw
        }
    }
}

if (-not (Test-Path $EntryPoint)) {
    throw "Backend sidecar entrypoint not found: $EntryPoint"
}

Push-Location $BackendDir
try {
    $oldPythonPath = $env:PYTHONPATH
    $env:PYTHONPATH = if ($oldPythonPath) { "$BackendDir;$oldPythonPath" } else { $BackendDir }

    # -- PyInstaller dependency collection ----------------------
    # fitz is a thin re-export wrapper (fitz/__init__.py does
    # `from pymupdf import *`).  The C extensions (_mupdf.pyd,
    # _extra.pyd) and the mupdfcpp64.dll live in the pymupdf
    # package.  PyInstaller static analysis cannot detect the lazy
    # `import fitz` in document_service.py.
    #
    # Strategy:
    #   --collect-all pymupdf   captures the pymupdf package, its
    #                           C extensions, and the DLL.
    #   --hidden-import fitz    ensures the fitz wrapper package
    #                           is included (PyInstaller may skip
    #                           it because the import is lazy).
    #
    # Do NOT use --collect-all fitz — fitz is a thin wrapper and
    # in some environments fitz may not be a package at all.
    Write-Host "- PyInstaller build -------------------------------------"
    Write-Host "  entry: $EntryPoint"
    Write-Host "  dist:  $DistDir"

    $PyInstallerArgs = @(
        "--noconfirm",
        "--clean",
        "--onefile",
        "--name", $SidecarName,
        "--paths", $BackendDir,
        "--collect-submodules", "research_pet",
        "--collect-all", "pymupdf",
        "--hidden-import", "fitz",
        "--hidden-import", "pymupdf",
        "--distpath", $DistDir,
        "--workpath", $WorkDir,
        "--specpath", $SpecDir,
        $EntryPoint
    )

    Write-Host "- PyInstaller argv --------------------------------------"
    for ($i = 0; $i -lt $PyInstallerArgs.Count; $i++) {
        Write-Host ("  [{0}] {1}" -f $i, $PyInstallerArgs[$i])
    }

    for ($i = 0; $i -lt $PyInstallerArgs.Count; $i++) {
        $Arg = $PyInstallerArgs[$i]
        if ($null -eq $Arg) {
            throw "Invalid PyInstaller argument at index ${i}: null"
        }

        $ArgText = [string]$Arg
        if ($ArgText.Trim().Length -eq 0) {
            throw "Invalid PyInstaller argument at index ${i}: empty or whitespace-only"
        }
    }

    if ($PyInstallerArgs -contains "-") {
        throw "Invalid PyInstaller argument: standalone '-' detected"
    }

    $EntryPointArgs = @($PyInstallerArgs | Where-Object { $_ -eq $EntryPoint })
    if ($EntryPointArgs.Count -ne 1) {
        throw "Invalid PyInstaller arguments: entrypoint must appear exactly once, found $($EntryPointArgs.Count): $EntryPoint"
    }

    if ($PyInstallerArgs[$PyInstallerArgs.Count - 1] -ne $EntryPoint) {
        throw "Invalid PyInstaller arguments: entrypoint must be the final script argument: $EntryPoint"
    }

    $PreviousErrorActionPreference = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    try {
        $PyInstallerOutput = & $VenvPython -m PyInstaller @PyInstallerArgs 2>&1
        $PyInstallerExitCode = $LASTEXITCODE
    }
    finally {
        $ErrorActionPreference = $PreviousErrorActionPreference
    }

    $PyInstallerOutput | ForEach-Object {
        Write-Host "$_"
    }

    $PyInstallerOutputText = ($PyInstallerOutput | ForEach-Object { "$_" }) -join "`n"

    $ShouldRetryPyInstaller = (
        $PyInstallerExitCode -ne 0 -and (
            $PyInstallerOutputText -match "remove_all_resources" -or
            $PyInstallerOutputText -match "EndUpdateResourceW" -or
            ($PyInstallerOutputText -match "PermissionError" -and $PyInstallerOutputText -match "research-pet-backend\.spec")
        )
    )

    if ($ShouldRetryPyInstaller) {
        Write-Host ""
        Write-Host "- PyInstaller Windows resource retry ---------------------"
        Write-Host "  PyInstaller failed while writing build artifacts or editing Windows EXE resources."
        Write-Host "  Retrying in a fresh directory with sidecar resource edits disabled."

        $RetryRoot = Join-Path $BuildRunRoot "resource-retry"
        $RetryDistDir = Join-Path $RetryRoot "dist"
        $RetryWorkDir = Join-Path $RetryRoot "work"
        $RetrySpecDir = Join-Path $RetryRoot "spec"

        foreach ($Path in @($RetryDistDir, $RetryWorkDir, $RetrySpecDir)) {
            try {
                New-Item -ItemType Directory -Force -Path $Path | Out-Null
            }
            catch {
                if (-not (Test-Path -LiteralPath $Path -PathType Container)) {
                    throw
                }
            }
        }

        $PyInstallerRetryArgs = @($PyInstallerArgs)
        $DistIndex = [Array]::IndexOf($PyInstallerRetryArgs, "--distpath")
        $WorkIndex = [Array]::IndexOf($PyInstallerRetryArgs, "--workpath")
        $SpecIndex = [Array]::IndexOf($PyInstallerRetryArgs, "--specpath")

        if ($DistIndex -lt 0 -or $WorkIndex -lt 0 -or $SpecIndex -lt 0) {
            throw "Invalid PyInstaller retry arguments: dist/work/spec path switches are required"
        }

        $PyInstallerRetryArgs[$DistIndex + 1] = $RetryDistDir
        $PyInstallerRetryArgs[$WorkIndex + 1] = $RetryWorkDir
        $PyInstallerRetryArgs[$SpecIndex + 1] = $RetrySpecDir

        $DistDir = $RetryDistDir
        $WorkDir = $RetryWorkDir
        $SpecDir = $RetrySpecDir
        $PyInstallerArgs = $PyInstallerRetryArgs

        Write-Host "- PyInstaller retry argv --------------------------------"
        for ($i = 0; $i -lt $PyInstallerArgs.Count; $i++) {
            Write-Host ("  [{0}] {1}" -f $i, $PyInstallerArgs[$i])
        }

        $PyInstallerDriver = @'
import sys
from PyInstaller.utils.win32 import icon, versioninfo, winmanifest, winresource

winresource.remove_all_resources = lambda *args, **kwargs: None
icon.CopyIcons = lambda *args, **kwargs: None
versioninfo.write_version_info_to_executable = lambda *args, **kwargs: None
winmanifest.write_manifest_to_executable = lambda *args, **kwargs: None

from PyInstaller.__main__ import run

sys.argv = ["PyInstaller", *sys.argv[1:]]
run()
'@

        $PyInstallerDriverBytes = [System.Text.Encoding]::UTF8.GetBytes($PyInstallerDriver)
        $PyInstallerDriverEncoded = [Convert]::ToBase64String($PyInstallerDriverBytes)
        $PyInstallerDriverCommand = "import base64; exec(base64.b64decode('$PyInstallerDriverEncoded').decode('utf-8'))"

        $PreviousErrorActionPreference = $ErrorActionPreference
        $ErrorActionPreference = "Continue"
        try {
            $PyInstallerOutput = & $VenvPython -c $PyInstallerDriverCommand @PyInstallerArgs 2>&1
            $PyInstallerExitCode = $LASTEXITCODE
        }
        finally {
            $ErrorActionPreference = $PreviousErrorActionPreference
        }

        $PyInstallerOutput | ForEach-Object {
            Write-Host "$_"
        }
    }

    if ($PyInstallerExitCode -ne 0) {
        throw "PyInstaller failed with exit code $PyInstallerExitCode. Install packaging dependencies with: $VenvPython -m pip install -r requirements-dev.txt"
    }
}
finally {
    $env:PYTHONPATH = $oldPythonPath
    Pop-Location
}

$BuiltExe = Join-Path $DistDir "$SidecarName.exe"
if (-not (Test-Path $BuiltExe)) {
    throw "PyInstaller did not produce expected executable: $BuiltExe"
}

$TauriBinariesDir = Join-Path $TauriDir "binaries"
New-Item -ItemType Directory -Force -Path $TauriBinariesDir | Out-Null

$ExternalBinExe = Join-Path $TauriBinariesDir "$SidecarName-$TargetTriple.exe"
Copy-Item -LiteralPath $BuiltExe -Destination $ExternalBinExe -Force

$ReleaseBinariesDir = Join-Path $TauriDir "target\release\binaries"
New-Item -ItemType Directory -Force -Path $ReleaseBinariesDir | Out-Null

$DirectReleaseExe = Join-Path $ReleaseBinariesDir "$SidecarName.exe"
Copy-Item -LiteralPath $BuiltExe -Destination $DirectReleaseExe -Force

Write-Host ""
Write-Host "- Build complete -----------------------------------------"
Write-Host "  externalBin source: $ExternalBinExe"
Write-Host "  direct release copy: $DirectReleaseExe"
Write-Host ""
Write-Host "- Post-build smoke (run manually) -------------------------"
Write-Host "  1. $BuiltExe --parent-pid 0"
Write-Host "  2. Invoke-RestMethod http://127.0.0.1:18080/api/health/live"
Write-Host "  3. Invoke-RestMethod http://127.0.0.1:18080/api/health/ready | ConvertTo-Json -Depth 8"
Write-Host "  4. Verify parser.ok is true"
