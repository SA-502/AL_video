# Render a Lemo film on THIS Windows laptop with its graphics card (RTX 4070), instead of GitHub.
# First run: installs what it needs into %USERPROFILE%\lemo-opuscar (library, headless browser, Python packages, ffmpeg 7):
#   about 300 MB of downloads, once. Later runs download nothing.
#
# Run (PowerShell, inside the AL_video folder):
#   powershell -ExecutionPolicy Bypass -File lemo\render-local.ps1
#   powershell -ExecutionPolicy Bypass -File lemo\render-local.ps1 -Film sun-roof -Video lemo-sun-roof -Take nasser-v4 -Output lemo-sun-roof-laptop
# Needs: git (Git for Windows, for git and sh), Node 20+, Python 3.11+. The voice must already be in public\voiceover\<Video>\<Take>\ (git pull).
# Result: renders\<Output>.mp4 (+ .ar.srt). Push it and run "Publish videos" to put it on the Videos page.
param(
  [string]$Film = "sun-roof",
  [string]$Video = "lemo-sun-roof",
  [string]$Take = "nasser-v4",
  [string]$Output = "lemo-sun-roof-laptop",
  [string]$Quality = "",          # "" = full quality (GPU). e.g. "noao&ssaa=1.5" for a faster preview
  [int]$Workers = 3
)
$ErrorActionPreference = "Stop"
$Sha  = "439b98af08b04400f8fd8a8dd19cd773c0c96532"   # same pinned library version as the GitHub workflow
$Repo = Split-Path -Parent $PSScriptRoot
$Lib  = Join-Path $env:USERPROFILE "lemo-opuscar"     # short path without Arabic letters or OneDrive
$FilmDir = Join-Path $Repo "lemo\$Film"
$Size = "1080x1920"
$t0 = Get-Date
function Step($m) { Write-Host "`n== $m" -ForegroundColor Cyan }
function Run { param([scriptblock]$b) & $b; if ($LASTEXITCODE -ne 0) { throw "failed (exit $LASTEXITCODE): $b" } }
$fwd = { param($p) ($p -replace '\\', '/') }

Step "1/7 checking tools"
foreach ($c in "git", "node") { if (-not (Get-Command $c -ErrorAction SilentlyContinue)) { throw "$c is not installed" } }
$Sh = @("$env:ProgramFiles\Git\bin\sh.exe", "${env:ProgramFiles(x86)}\Git\bin\sh.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $Sh) { throw "sh.exe from Git for Windows not found" }
$PyExe = if (Get-Command py -ErrorAction SilentlyContinue) { "py" } elseif (Get-Command python -ErrorAction SilentlyContinue) { "python" } else { throw "Python 3.11+ is not installed" }
$PyPre = if ($PyExe -eq "py") { @("-3") } else { @() }
if (-not (Test-Path (Join-Path $FilmDir "index.html"))) { throw "film not found: $FilmDir" }
if (-not (Test-Path (Join-Path $Repo "public\voiceover\$Video\$Take"))) { throw "voice not found: public\voiceover\$Video\$Take (git pull first)" }

Step "2/7 Lemo-Opuscar library ($Lib)"
if (-not (Test-Path "$Lib\.git")) { Run { git init -q $Lib } }
$have = ""; try { $have = (git -C $Lib rev-parse HEAD 2>$null) } catch { $have = "" }
if ($have -ne $Sha) { Run { git -C $Lib fetch -q --depth 1 https://github.com/lemomo-ai/lemo-opuscar.git $Sha }; Run { git -C $Lib checkout -q FETCH_HEAD } }
Push-Location $Lib
try {
  if (-not (Test-Path "node_modules\.lemo-$Sha")) {
    Run { npm ci --no-audit --no-fund --loglevel=error }
    Run { node node_modules/playwright-core/cli.js install chromium-headless-shell }
    New-Item -ItemType File "node_modules\.lemo-$Sha" -Force | Out-Null
  }

  Step "3/7 Python packages"
  $Py = Join-Path $Lib ".venv\Scripts\python.exe"
  if (-not (Test-Path $Py)) { Run { & $PyExe @PyPre -m venv .venv } }
  if (-not (Test-Path ".venv\.lemo-ok")) { Run { & $Py -m pip install -q -r requirements.txt }; New-Item -ItemType File ".venv\.lemo-ok" | Out-Null }

  Step "4/7 ffmpeg 7+"
  $ff = Get-Command ffmpeg -ErrorAction SilentlyContinue
  $ok = $false
  if ($ff) { $v = (& ffmpeg -version | Select-Object -First 1); if ($v -match 'version n?(\d+)\.') { $ok = [int]$matches[1] -ge 7 } elseif ($v -match 'version N-') { $ok = $true } }
  if (-not $ok) {
    $fdir = Join-Path $Lib "ffmpeg"
    if (-not (Test-Path "$fdir\bin\ffmpeg.exe")) {
      Write-Host "downloading ffmpeg (static, ~90 MB)..."
      $zip = Join-Path $env:TEMP "ffmpeg-lemo.zip"
      Invoke-WebRequest "https://github.com/BtbN/FFmpeg-Builds/releases/download/latest/ffmpeg-master-latest-win64-gpl.zip" -OutFile $zip
      Expand-Archive $zip -DestinationPath $env:TEMP\ffmpeg-lemo -Force
      $src = Get-ChildItem "$env:TEMP\ffmpeg-lemo" -Directory | Select-Object -First 1
      Move-Item $src.FullName $fdir -Force; Remove-Item $zip
    }
    $env:PATH = "$fdir\bin;$env:PATH"
  }
  Write-Host (& ffmpeg -version | Select-Object -First 1)

  Step "5/7 voice, timing, events, subtitles, sound (no music)"
  $env:LIB = $Lib; $env:PYTHONUTF8 = "1"
  Run { & $Py (Join-Path $FilmDir "prep_voice.py") $Repo $Video $Take }
  Run { node core/render/events.mjs $FilmDir --size $Size }
  New-Item -ItemType Directory (Join-Path $FilmDir "out") -Force | Out-Null
  Run { node (Join-Path $Repo "lemo\tools\dump-subs.mjs") $FilmDir (Join-Path $FilmDir "out\subtitles_ar.srt") --size $Size }
  Run { & $Py (Join-Path $FilmDir "mix.py") $Lib }

  Step "6/7 picture on the graphics card ($Workers browsers)"
  $vid = Join-Path $FilmDir "out\video.mp4"
  $args6 = @("core/render/video.mjs", $FilmDir, "--fps", "24", "--workers", "$Workers", "--size", $Size, "--out", $vid)
  if ($Quality) { $args6 += @("--q", $Quality) }
  Run { node @args6 }

  Step "7/7 joining picture + sound (-14 LUFS)"
  New-Item -ItemType Directory (Join-Path $Repo "renders") -Force | Out-Null
  $out = Join-Path $Repo "renders\$Output.mp4"
  Run { & $Sh (& $fwd "$Lib/core/render/mux.sh") (& $fwd $vid) (& $fwd (Join-Path $FilmDir "out\mix.wav")) (& $fwd $out) 24 1 }
  Copy-Item (Join-Path $FilmDir "out\subtitles_ar.srt") (Join-Path $Repo "renders\$Output.ar.srt") -Force
}
finally { Pop-Location }

$min = [math]::Round(((Get-Date) - $t0).TotalMinutes, 1)
Write-Host "`nDone in $min min: $out" -ForegroundColor Green
Start-Process explorer.exe "/select,`"$out`""
