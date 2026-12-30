# AegisDFIR - parser tool bootstrap
# Downloads the Eric Zimmerman parsers (RECmd, JLECmd, MFTECmd) and Hindsight
# into tools\EZTools and tools\Hindsight so AegisDFIR can execute them locally.
#
# Usage:  powershell -NoProfile -ExecutionPolicy Bypass -File tools\install-tools.ps1
$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$ezToolsRoot = Join-Path $root 'EZTools'
New-Item -ItemType Directory -Force -Path $ezToolsRoot | Out-Null

$zimmerman = @(
  @{ Name = 'RECmd';   Url = 'https://download.ericzimmermanstools.com/RECmd.zip' },
  @{ Name = 'JLECmd';  Url = 'https://download.ericzimmermanstools.com/JLECmd.zip' },
  @{ Name = 'MFTECmd'; Url = 'https://download.ericzimmermanstools.com/MFTECmd.zip' }
)

foreach ($tool in $zimmerman) {
  $destination = Join-Path $ezToolsRoot $tool.Name
  $exe = Join-Path $destination ($tool.Name + '.exe')
  if (Test-Path $exe) {
    Write-Host "[skip] $($tool.Name) already present -> $exe"
    continue
  }
  $zip = Join-Path $ezToolsRoot ($tool.Name + '.zip')
  Write-Host "[get ] $($tool.Name)"
  Invoke-WebRequest -Uri $tool.Url -OutFile $zip -UseBasicParsing
  if (Test-Path $destination) { Remove-Item $destination -Recurse -Force }
  Expand-Archive -Path $zip -DestinationPath $destination -Force
  Remove-Item $zip -Force
  Write-Host "[ ok ] $exe"
}

$hindsightRoot = Join-Path $root 'Hindsight'
New-Item -ItemType Directory -Force -Path $hindsightRoot | Out-Null
$hindsightExe = Join-Path $hindsightRoot 'hindsight.exe'
if (-not (Test-Path $hindsightExe)) {
  Write-Host "[get ] Hindsight"
  Invoke-WebRequest -Uri 'https://github.com/RyanDFIR/hindsight/releases/download/v2026.11/hindsight.exe' -OutFile $hindsightExe -UseBasicParsing
  Write-Host "[ ok ] $hindsightExe"
} else {
  Write-Host "[skip] Hindsight already present -> $hindsightExe"
}

Write-Host ''
Write-Host 'Installed:'
Get-ChildItem -Path $ezToolsRoot -Recurse -Filter *.exe | ForEach-Object { '  {0}  ({1:N0} bytes)' -f $_.FullName, $_.Length }
if (Test-Path $hindsightExe) { '  {0}  ({1:N0} bytes)' -f $hindsightExe, (Get-Item $hindsightExe).Length }
