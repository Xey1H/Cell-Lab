param([int]$ApiPort = 8011, [int]$WebPort = 5173)
$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$pythonExe = Join-Path $projectRoot '.venv\Scripts\python.exe'
if (-not (Test-Path -LiteralPath $pythonExe)) { throw '请先在项目根目录使用 Python 3.11+ 创建 .venv（py -3.11 -m venv .venv、py -3 -m venv .venv 或 python -m venv .venv），再执行 .\.venv\Scripts\python.exe -m pip install -r requirements.txt。' }
& $pythonExe -c 'import sys; sys.exit(sys.version_info < (3, 11))'
if ($LASTEXITCODE -ne 0) { throw '现有 .venv 无法运行 Python 3.11+。请移走旧虚拟环境，用可用的 Python 3.11+ 重新创建并安装依赖。' }
if (-not (Get-Command npm.cmd -ErrorAction SilentlyContinue)) { throw '开发模式需要 Node.js 24 和 npm。已构建前端时，可运行 .\.venv\Scripts\python.exe -m uvicorn backend.web:app --host 127.0.0.1 --port 8011。' }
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
    New-Item -ItemType Directory -Force -Path (Join-Path $projectRoot 'data') | Out-Null
    $apiProcess = Start-Process -FilePath $pythonExe -ArgumentList @('-m','uvicorn','backend.main:app','--host','127.0.0.1','--port',"$ApiPort") -WorkingDirectory $projectRoot -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $projectRoot 'data\server.log') -RedirectStandardError (Join-Path $projectRoot 'data\server-error.log')
    Write-Host "CellCycleLab: http://127.0.0.1:$WebPort  (Ctrl+C 停止)"
    & npm.cmd --prefix frontend run dev -- --port $WebPort --strictPort
    if ($LASTEXITCODE -ne 0) { throw "Vite exited with code $LASTEXITCODE." }
} finally {
    if ($apiProcess -and -not $apiProcess.HasExited) { Stop-Process -Id $apiProcess.Id -ErrorAction SilentlyContinue }
    Pop-Location
}
