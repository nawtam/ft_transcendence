@echo off
rem Lance le projet sous Windows, sans make : double-cliquer sur ce fichier.
chcp 65001 >nul
cd /d "%~dp0"

docker info >nul 2>&1
if errorlevel 1 (
  echo Docker ne répond pas. Ouvrez Docker Desktop, attendez qu'il soit prêt, puis relancez ce fichier.
  pause
  exit /b 1
)

if exist .env goto lancer
docker run --rm -v "%cd%:/projet" docker.io/library/node:24.24.0-alpine sh /projet/script/env.sh
if errorlevel 1 goto erreur

:lancer
rem Sans Internet, Docker ne peut pas vérifier les images : on relance celles déjà construites.
docker compose build
if errorlevel 1 echo Construction impossible : pas d'Internet, ou erreur ci-dessus. Lancement de la dernière version construite.
docker compose up -d --wait
if errorlevel 1 goto erreur

set PORT=2026
for /f "tokens=2 delims==" %%p in ('findstr /b "SITE_PORT=" .env') do set PORT=%%p
echo.
echo Le site est prêt : https://localhost:%PORT%
echo Le navigateur signale un certificat inconnu : c'est normal en local, continuez.
start "" "https://localhost:%PORT%"
pause
exit /b 0

:erreur
echo.
echo Le lancement a échoué :
docker compose logs --no-log-prefix --tail 4 setup
echo.
echo Pour tout voir : docker compose logs
pause
exit /b 1
