@echo off
chcp 65001 >nul
title Proje Studyosu
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js bulunamadi. https://nodejs.org adresinden LTS surumunu kurup bu dosyayi tekrar calistir.
  pause
  exit /b 1
)
where git >nul 2>nul
if errorlevel 1 (
  echo Git bulunamadi. https://git-scm.com adresinden kurup bu dosyayi tekrar calistir.
  pause
  exit /b 1
)

echo [1/3] Drawnix hazirlaniyor (ilk seferde birkac dakika surebilir)...
call node scripts\drawnix-hazirla.mjs
if errorlevel 1 goto hata

echo.
echo [2/3] Uygulama derleniyor...
cd app
call npm ci --ignore-scripts --no-audit --no-fund
if errorlevel 1 goto hata
call npm run build
if errorlevel 1 goto hata

echo.
echo [3/3] Uygulama aciliyor: http://127.0.0.1:4310
echo Kapatmak icin bu pencereyi kapat.
start "" http://127.0.0.1:4310
call npm run preview
pause
exit /b 0

:hata
echo.
echo Bir adim basarisiz oldu. Bu penceredeki son satirlarin ekran goruntusunu Claude'a gonder.
pause
exit /b 1
