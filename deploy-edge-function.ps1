# Script para desplegar Edge Function en Windows PowerShell

Write-Host "🚀 Instalador de Edge Function - FarmaStock" -ForegroundColor Green
Write-Host ""

# Verificar si Supabase CLI está instalado
Write-Host "Verificando Supabase CLI..." -ForegroundColor Yellow
$supabase = Get-Command supabase -ErrorAction SilentlyContinue

if (-not $supabase) {
    Write-Host "❌ Supabase CLI no está instalado" -ForegroundColor Red
    Write-Host "Instalando Supabase CLI..." -ForegroundColor Yellow
    npm install -g supabase
    
    if ($LASTEXITCODE -ne 0) {
        Write-Host "❌ Error al instalar Supabase CLI" -ForegroundColor Red
        Write-Host "Por favor, instala manualmente: npm install -g supabase" -ForegroundColor Yellow
        exit 1
    }
}

Write-Host "✓ Supabase CLI está instalado" -ForegroundColor Green
Write-Host ""

# Verificar sesión de Supabase
Write-Host "Verificando sesión de Supabase..." -ForegroundColor Yellow
$loggedIn = supabase projects list 2>$null

if (-not $loggedIn) {
    Write-Host "⚠️  No estás autenticado en Supabase" -ForegroundColor Yellow
    Write-Host "Iniciando sesión..." -ForegroundColor Yellow
    supabase login
    
    if ($LASTEXITCODE -ne 0) {
        Write-Host "❌ Error al iniciar sesión" -ForegroundColor Red
        exit 1
    }
}

Write-Host "✓ Sesión activa en Supabase" -ForegroundColor Green
Write-Host ""

# Listar proyectos
Write-Host "Proyectos disponibles:" -ForegroundColor Yellow
supabase projects list

Write-Host ""
Write-Host "Ingresa tu Project ID:" -ForegroundColor Yellow
$projectId = Read-Host "Project ID"

if (-not $projectId) {
    Write-Host "❌ Project ID es requerido" -ForegroundColor Red
    exit 1
}

# Vincular proyecto
Write-Host ""
Write-Host "Vinculando proyecto..." -ForegroundColor Yellow
supabase link --project-id $projectId

if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Error al vincular proyecto" -ForegroundColor Red
    exit 1
}

Write-Host "✓ Proyecto vinculado correctamente" -ForegroundColor Green
Write-Host ""

# Desplegar Edge Function
Write-Host "Desplegando Edge Function 'create-vendor'..." -ForegroundColor Yellow
supabase functions deploy create-vendor

if ($LASTEXITCODE -eq 0) {
    Write-Host ""
    Write-Host "✅ ¡Edge Function desplegada correctamente!" -ForegroundColor Green
    Write-Host ""
    Write-Host "Tu Edge Function está lista en:" -ForegroundColor Green
    Write-Host "https://$projectId.supabase.co/functions/v1/create-vendor" -ForegroundColor Cyan
    Write-Host ""
    Write-Host "Próximos pasos:" -ForegroundColor Yellow
    Write-Host "1. Abre admin-panel.html en tu navegador" -ForegroundColor White
    Write-Host "2. Intenta crear un vendedor" -ForegroundColor White
    Write-Host "3. Si hay errores, ejecuta: supabase functions logs create-vendor" -ForegroundColor White
} else {
    Write-Host "❌ Error al desplegar Edge Function" -ForegroundColor Red
    Write-Host "Intenta ejecutar manualmente: supabase functions deploy create-vendor" -ForegroundColor Yellow
    exit 1
}
