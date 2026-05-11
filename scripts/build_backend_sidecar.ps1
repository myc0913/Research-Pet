param(
    [string]$TargetTriple = ""
)

$ErrorActionPreference = "Stop"

$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot "..")
$BackendDir = Join-Path $RepoRoot "apps\backend"
$TauriDir = Join-Path $RepoRoot "apps\desktop\src-tauri"
$SidecarName = "research-pet-backend"

if (-not $TargetTriple) {
    $HostLine = & rustc -vV | Select-String -Pattern "^host:"
    if (-not $HostLine) {
        throw "Could not determine Rust host target triple from rustc -vV."
    }
    $TargetTriple = ($HostLine.Line -replace "^host:\s*", "").Trim()
}

$BuildRoot = Join-Path $BackendDir "tmp\pyinstaller\sidecar-build"
$DistDir = Join-Path $BuildRoot "dist"
$WorkDir = Join-Path $BuildRoot "work"
$SpecDir = Join-Path $BuildRoot "spec"
$EntryPoint = Join-Path $BackendDir "research_pet\sidecar.py"

New-Item -ItemType Directory -Force -Path $BuildRoot | Out-Null
foreach ($Path in @($DistDir, $WorkDir, $SpecDir)) {
    New-Item -ItemType Directory -Force -Path $Path | Out-Null
}

if (-not (Test-Path $EntryPoint)) {
    throw "Backend sidecar entrypoint not found: $EntryPoint"
}

Push-Location $BackendDir
try {
    $oldPythonPath = $env:PYTHONPATH
    $env:PYTHONPATH = if ($oldPythonPath) { "$BackendDir;$oldPythonPath" } else { $BackendDir }

    py -3.11 -m PyInstaller `
        --noconfirm `
        --clean `
        --onefile `
        --name $SidecarName `
        --paths $BackendDir `
        --collect-submodules research_pet `
        --distpath $DistDir `
        --workpath $WorkDir `
        --specpath $SpecDir `
        $EntryPoint

    if ($LASTEXITCODE -ne 0) {
        throw "PyInstaller failed with exit code $LASTEXITCODE. Install packaging dependencies with: py -3.11 -m pip install -r requirements-dev.txt"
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

Write-Host "Built backend sidecar:"
Write-Host "  externalBin source: $ExternalBinExe"
Write-Host "  direct release smoke copy: $DirectReleaseExe"
