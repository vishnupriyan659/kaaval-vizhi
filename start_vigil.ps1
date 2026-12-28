# VIGIL One-Click Local Launch Script (Windows PowerShell)
# Starts Python FastAPI AI Service (:8001), Node.js Backend & Controlled Test Sites (:4000 & :4050), and Vite Frontend (:5173)

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Write-Host "Starting PROJECT VIGIL (Tamil Nadu Police Hackathon 2026-2027, PS2)..." -ForegroundColor Cyan

Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$root\ai-service'; python -m uvicorn app.main:app --host 127.0.0.1 --port 8001"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$root\backend'; node src/server.js"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$root\frontend'; npm.cmd run dev"

Write-Host ""
Write-Host "Services launching in dedicated windows:" -ForegroundColor Green
Write-Host "  - Frontend UI (Citizen & Police Portals): http://localhost:5173"
Write-Host "  - Backend REST + Socket.IO API:           http://127.0.0.1:4000/api/health"
Write-Host "  - Controlled Cyber Patrol Test Sites:     http://127.0.0.1:4050/sites/finvest-vip"
Write-Host "  - Python FastAPI Agentic AI Service:      http://127.0.0.1:8001/health"
