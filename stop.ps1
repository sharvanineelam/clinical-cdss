# =============================================================================
# Clinical CDSS - Stop Development Servers (PowerShell)
# =============================================================================
Write-Host "Stopping any running FastAPI backend (port 8000) or Vite (port 5173)..." -ForegroundColor Yellow

$ports = @(8000, 5173)
foreach ($port in $ports) {
    $conns = Get-NetTCPConnection -LocalPort $port -ErrorAction SilentlyContinue
    if ($conns) {
        foreach ($conn in $conns) {
            $pidToStop = $conn.OwningProcess
            if ($pidToStop -and $pidToStop -gt 0) {
                try {
                    Stop-Process -Id $pidToStop -Force -ErrorAction SilentlyContinue
                    Write-Host "  ✓ Terminated process $pidToStop listening on port $port" -ForegroundColor Green
                } catch {
                    Write-Host "  ! Could not terminate process $pidToStop" -ForegroundColor Red
                }
            }
        }
    } else {
        Write-Host "  - Port $port is already free." -ForegroundColor Gray
    }
}

Write-Host "CDSS servers stopped." -ForegroundColor Cyan
