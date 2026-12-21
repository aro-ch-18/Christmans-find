# North Pole installer for Windows.
# What it does, in order:
#   1. asks your name
#   2. downloads NorthPole-win.zip from the project's GitHub release and checks its SHA-256
#   3. unpacks it to %LOCALAPPDATA%\Programs\NorthPole (your own folder, no admin rights)
#   4. saves your name and the office room key in %USERPROFILE%\.northpole\config.json
#   5. starts the app (a snowflake appears in the system tray)
# To remove it: tray snowflake -> "Uninstall North Pole...". It also removes itself after 26 December.

& {
  $ErrorActionPreference = 'Stop'
  $ProgressPreference = 'SilentlyContinue'
  $Repo = 'aro-ch-18/Christmans-find'
  $Base = "https://github.com/$Repo/releases/latest/download"
  $Room = $env:NP_ROOM

  if ($Room -notmatch '^[A-Za-z0-9_-]{43}$') {
    Write-Host 'Missing or bad room key. Copy the command from your office link again.' -ForegroundColor Red
    return
  }

  $CfgDir = Join-Path $HOME '.northpole'
  $Cfg = Join-Path $CfgDir 'config.json'
  $Dir = Join-Path $env:LOCALAPPDATA 'Programs\NorthPole'

  $Default = $env:USERNAME
  $Name = Read-Host "Your name [$Default]"
  if (-not $Name) { $Name = $Default }
  $Name = ($Name -replace '[\x00-\x1f"\\<>]', '').Trim()
  if ($Name.Length -gt 40) { $Name = $Name.Substring(0, 40) }

  # Keep the same desk id on reinstall, so your place in the route stays.
  $Desk = $null
  if (Test-Path $Cfg) { try { $Desk = (Get-Content $Cfg -Raw | ConvertFrom-Json).desk } catch {} }
  if ($Desk -notmatch '^[A-Za-z0-9-]{1,40}$') { $Desk = 'win-' + -join ((1..12) | ForEach-Object { '0123456789abcdef'[(Get-Random -Maximum 16)] }) }

  $Tmp = Join-Path ([IO.Path]::GetTempPath()) ('northpole-' + [guid]::NewGuid())
  New-Item -ItemType Directory -Path $Tmp | Out-Null
  try {
    Write-Host 'Downloading North Pole...'
    $Zip = Join-Path $Tmp 'NorthPole-win.zip'
    $Sums = Join-Path $Tmp 'SHA256SUMS'
    Invoke-WebRequest -UseBasicParsing -Uri "$Base/NorthPole-win.zip" -OutFile $Zip
    Invoke-WebRequest -UseBasicParsing -Uri "$Base/SHA256SUMS" -OutFile $Sums
    $Line = Get-Content $Sums | Where-Object { $_ -match ' NorthPole-win\.zip$' } | Select-Object -First 1
    $Expected = if ($Line) { $Line.Split(' ')[0].ToLower() } else { '' }
    $Actual = (Get-FileHash $Zip -Algorithm SHA256).Hash.ToLower()
    if (-not $Expected -or $Expected -ne $Actual) { Write-Host 'Download check failed. Nothing was installed.' -ForegroundColor Red; return }

    Get-Process -Name NorthPole -ErrorAction SilentlyContinue | Stop-Process -Force
    Start-Sleep -Milliseconds 500
    $Unpacked = Join-Path $Tmp 'unpacked'
    Expand-Archive -Path $Zip -DestinationPath $Unpacked
    $Exe = Get-ChildItem $Unpacked -Recurse -Filter 'NorthPole.exe' | Select-Object -First 1
    if (-not $Exe) { Write-Host 'The download looks wrong. Nothing was installed.' -ForegroundColor Red; return }
    if (Test-Path $Dir) { Remove-Item $Dir -Recurse -Force }
    New-Item -ItemType Directory -Path (Split-Path $Dir) -Force | Out-Null
    Move-Item $Exe.Directory.FullName $Dir

    New-Item -ItemType Directory -Path $CfgDir -Force | Out-Null
    $Json = [ordered]@{ room = $Room; name = $Name; desk = $Desk; mode = 'overlay' } | ConvertTo-Json
    [IO.File]::WriteAllText($Cfg, $Json)  # UTF-8 without BOM

    Start-Process (Join-Path $Dir 'NorthPole.exe')
    Write-Host ''
    Write-Host "Done, $Name! Look for the snowflake in your system tray. Santa will visit your screen soon." -ForegroundColor Green
  } finally {
    Remove-Item $Tmp -Recurse -Force -ErrorAction SilentlyContinue
    Remove-Item Env:\NP_ROOM -ErrorAction SilentlyContinue
  }
}
