param(
    [switch]$Dev,
    [switch]$SkipInstall
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$python = $null

foreach ($candidate in @("python", "python3", "py")) {
    $command = Get-Command $candidate -ErrorAction SilentlyContinue
    if ($command) {
        $python = $command.Source
        break
    }
}

if (-not $python) {
    throw "Python 3.15 was not found. Install Python and retry."
}

Push-Location (Join-Path $root "backend")
try {
    if (-not $SkipInstall) {
        & $python -m pip install -r requirements.txt
    }
} finally {
    Pop-Location
}

if ($Dev) {
    $backendProcess = Start-Process -FilePath $python `
        -ArgumentList @("-m", "uvicorn", "app.main:app", "--reload", "--host", "127.0.0.1", "--port", "8000") `
        -WorkingDirectory (Join-Path $root "backend") -WindowStyle Hidden -PassThru
    try {
        Push-Location (Join-Path $root "frontend")
        if (-not $SkipInstall -and -not (Test-Path "node_modules")) {
            npm install
        }
        npm run dev
    } finally {
        Pop-Location
        Stop-Process -Id $backendProcess.Id -ErrorAction SilentlyContinue
    }
} else {
    Push-Location (Join-Path $root "frontend")
    try {
        if (-not (Test-Path "dist\index.html")) {
            if (-not $SkipInstall -and -not (Test-Path "node_modules")) {
                npm install
            }
            npm run build
        }
    } finally {
        Pop-Location
    }

    Push-Location (Join-Path $root "backend")
    try {
        & $python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
    } finally {
        Pop-Location
    }
}