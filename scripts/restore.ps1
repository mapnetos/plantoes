# Restaura um backup gerado por scripts/backup.ps1.
param(
  [Parameter(Mandatory = $true, Position = 0)]
  [string]$File
)

$ErrorActionPreference = "Stop"
Set-Location (Split-Path -Parent $PSScriptRoot)

if (-not (Test-Path $File)) {
  throw "Arquivo não encontrado: $File"
}

Write-Host "ATENÇÃO: a restauração substitui os dados atuais do banco."
$answer = Read-Host 'Digite "restaurar" para continuar'
if ($answer -ne "restaurar") {
  Write-Host "Operação cancelada."
  exit 1
}

Write-Host "Restaurando $File..."
$command = 'docker compose exec -T db sh -c "pg_restore --clean --if-exists --no-owner --no-acl -U $POSTGRES_USER -d $POSTGRES_DB" < "' + $File + '"'
cmd /c $command

Write-Host "Restauração concluída. Reinicie a aplicação: docker compose restart app"
