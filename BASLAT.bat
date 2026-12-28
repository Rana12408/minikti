@echo off
chcp 65001 >nul
title Minikti
cd /d "%~dp0"
if not exist package.json goto notextracted
where node >nul 2>nul
if errorlevel 1 goto nonode
if exist node_modules\.minikti-hazir goto start
echo.
echo  Minikti ilk kez hazırlanıyor. Birkaç dakika sürebilir, pencereyi kapatma.
echo.
call npm install
if errorlevel 1 goto failed
echo ok> node_modules\.minikti-hazir
:start
echo.
echo  Birazdan bir karekod çıkacak. iPhone'un Kamera uygulamasıyla okut.
echo  Denerken bu pencereyi kapatma.
echo.
call npm start
pause
exit /b
:notextracted
echo.
echo  Önce zip dosyasına sağ tıklayıp "Tümünü ayıkla" de, sonra çıkan klasördeki BASLAT dosyasını aç.
pause
exit /b
:nonode
echo.
echo  Node.js bulunamadı. nodejs.org adresinden LTS sürümünü kur, sonra bu dosyayı yeniden aç.
pause
exit /b
:failed
echo.
echo  Kurulum tamamlanamadı. Bu pencerenin ekran görüntüsünü Claude'a gönder.
pause
exit /b
