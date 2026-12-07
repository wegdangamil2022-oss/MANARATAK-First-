# MANARATAK Direct Production Deploy Script (No GitHub Required)
# Usage:
#   powershell -ExecutionPolicy Bypass -File scripts/deploy-production.ps1 -Target all
#   powershell -ExecutionPolicy Bypass -File scripts/deploy-production.ps1 -Target web
#   powershell -ExecutionPolicy Bypass -File scripts/deploy-production.ps1 -Target admin
#   powershell -ExecutionPolicy Bypass -File scripts/deploy-production.ps1 -Target api

param(
  [ValidateSet('all', 'api', 'web', 'admin')]
  [string]$Target = 'all'
)

$ErrorActionPreference = 'Stop'

$nodeDir = Join-Path $env:LOCALAPPDATA 'Programs\nodejs'
$npmGlobal = Join-Path $env:APPDATA 'npm'
$env:Path = "$npmGlobal;$nodeDir;$env:Path"

$CLOUDFLARE_ACCOUNT_ID = '40b59cae13b05516fca60b53b2ca5ead'
$RAILWAY_PROJECT_ID = 'f32c46fb-fbb1-4272-a2c4-b19b19032453'
$RAILWAY_ENV_ID = 'f91271b5-3451-4eef-bd16-9bc3d329718e'
$RAILWAY_API_SERVICE_ID = 'c8a5bf0c-a1f6-4a08-a89d-2c535808db7b'

if ($Target -eq 'all' -or $Target -eq 'api') {
  Write-Host '==> Deploying API to Railway (https://api.manarataked.com)...' -ForegroundColor Cyan
  railway.cmd up --detach --project $RAILWAY_PROJECT_ID --environment $RAILWAY_ENV_ID --service $RAILWAY_API_SERVICE_ID
}

if ($Target -eq 'all' -or $Target -eq 'web') {
  Write-Host '==> Building and deploying Public Web to Cloudflare Pages (https://manarataked.com)...' -ForegroundColor Cyan
  $env:NODE_ENV = 'production'
  $env:VITE_API_URL = 'https://api.manarataked.com/api/v1'
  $env:VITE_PUBLIC_WEB_URL = 'https://manarataked.com'
  $env:VITE_ADMIN_URL = 'https://admin.manarataked.com'
  $env:VITE_PUBLIC_TEMPLATE_DATA_MODE = 'api'
  $env:VITE_LOCAL_ADMIN_READ_ONLY = 'false'
  npm.cmd run build -w @manaratak/web
  $env:CLOUDFLARE_ACCOUNT_ID = $CLOUDFLARE_ACCOUNT_ID
  wrangler.cmd pages deploy apps\web\dist --project-name=manaratak-web --branch=main --commit-dirty=true
}

if ($Target -eq 'all' -or $Target -eq 'admin') {
  Write-Host '==> Building and deploying Admin Panel to Cloudflare Pages (https://admin.manarataked.com)...' -ForegroundColor Cyan
  $env:NODE_ENV = 'production'
  $env:VITE_API_BASE_URL = 'https://api.manarataked.com/api/v1'
  $env:VITE_PUBLIC_WEB_URL = 'https://manarataked.com'
  $env:VITE_ADMIN_URL = 'https://admin.manarataked.com'
  $env:VITE_LOCAL_ADMIN_READ_ONLY = 'false'
  npm.cmd run build -w @manaratak/admin

  $stageDir = Join-Path $env:TEMP 'manaratak-pages-admin-stage'
  if (Test-Path $stageDir) { Remove-Item -Recurse -Force $stageDir }
  New-Item -ItemType Directory -Force -Path "$stageDir\admin" | Out-Null
  Copy-Item -Recurse -Force 'apps\admin\dist\*' "$stageDir\admin\"
  # Place index.html at root so Cloudflare Pages native SPA fallback serves HTTP 200 for /admin/login, /admin/dashboard, etc.
  Copy-Item -Force 'apps\admin\dist\index.html' "$stageDir\index.html"
  Copy-Item -Recurse -Force 'apps\admin\dist\brand' "$stageDir\brand"
  Copy-Item -Recurse -Force 'apps\admin\dist\fonts' "$stageDir\fonts"
  if (Test-Path 'apps\admin\dist\assets\certificate') {
    New-Item -ItemType Directory -Force -Path "$stageDir\assets" | Out-Null
    Copy-Item -Recurse -Force 'apps\admin\dist\assets\certificate' "$stageDir\assets\certificate"
  }
  Copy-Item -Force 'apps\admin\dist\_headers' "$stageDir\_headers"
  [System.IO.File]::WriteAllText("$stageDir\_redirects", "/ /admin/ 301`n", [System.Text.UTF8Encoding]::new($false))

  $env:CLOUDFLARE_ACCOUNT_ID = $CLOUDFLARE_ACCOUNT_ID
  wrangler.cmd pages deploy $stageDir --project-name=manaratak-admin --branch=main --commit-dirty=true
  Remove-Item -Recurse -Force $stageDir
}

Write-Host '==> Production deploy completed!' -ForegroundColor Green
