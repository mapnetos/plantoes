# Gera um backup comprimido (formato custom do pg_dump) do banco de dados.
$ErrorActionPreference = "Stop"

Set-Location (Split-Path -Parent $PSScriptRoot)
New-Item -ItemType Directory -Force -Path "backups" | Out-Null

$stamp = Get-Date -Format "yyyyMMdd-HHmmss"
$file = Join-Path "backups" "plantoes-$stamp.dump"

Write-Host "Gerando backup em $file..."
$command = 'docker compose exec -T db sh -c "pg_dump -U $POSTGRES_USER -d $POSTGRES_DB -Fc" > "' + $file + '"'
cmd /c $command

if (-not (Test-Path $file) -or (Get-Item $file).Length -eq 0) {
  Remove-Item $file -ErrorAction SilentlyContinue
  throw "Falha: o backup ficou vazio."
}

$size = [math]::Round((Get-Item $file).Length / 1MB, 2)
Write-Host "Backup concluído: $file ($size MB)"

# Mantém os 14 backups mais recentes.
Get-ChildItem "backups\plantoes-*.dump" |
  Sort-Object LastWriteTime -Descending |
  Select-Object -Skip 14 |
  ForEach-Object {
    Write-Host "Removendo backup antigo: $($_.FullName)"
    Remove-Item $_.FullName -Force
  }
