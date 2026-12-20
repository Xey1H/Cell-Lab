param([int]$ApiPort = 8011, [int]$WebPort = 5173)
$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$pythonExe = Join-Path $projectRoot '.venv\Scripts\python.exe'
if (-not (Test-Path -LiteralPath $pythonExe)) { throw '请先执行 py -3.11 -m venv .venv，并安装 requirements.txt。' }
if (Test-Path (Join-Path $projectRoot 'artifacts/pretrained.zip')) {
    & $pythonExe (Join-Path $projectRoot 'scripts/weights.py')
    if ($LASTEXITCODE -ne 0) { throw 'Invalid model archive' }
}
if ($ApiPort -eq $WebPort) { throw 'ApiPort and WebPort must be different.' }
foreach ($port in @($ApiPort, $WebPort)) {
    if (Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue) { throw "端口 $port 已被占用；请关闭已有服务或指定其他端口。" }
}
$env:CELLCYCLE_API_PORT = "$ApiPort"
Push-Location $projectRoot
$apiProcess = $null
try {
    $apiProcess = Start-Process -FilePath $pythonExe -ArgumentList @('-m','uvicorn','backend.main:app','--host','127.0.0.1','--port',"$ApiPort") -WorkingDirectory $projectRoot -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $projectRoot 'data\server.log') -RedirectStandardError (Join-Path $projectRoot 'data\server-error.log')
    Write-Host "CellCycleLab: http://127.0.0.1:$WebPort  (Ctrl+C 停止)"
    & npm.cmd --prefix frontend run dev -- --port $WebPort --strictPort
} finally {
    if ($apiProcess -and -not $apiProcess.HasExited) { Stop-Process -Id $apiProcess.Id -ErrorAction SilentlyContinue }
    Pop-Location
}
