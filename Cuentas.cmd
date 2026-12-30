@echo off
cd /d "%~dp0"
powershell.exe -NoProfile -Command "$OutputEncoding=[Text.UTF8Encoding]::new($false); $m=Read-Host '1 Administrador / 2 Perfil anterior / 3 Capitan con alias'; $a=''; if($m -eq '3'){$a=Read-Host 'Alias anterior'}; $e=Read-Host 'Correo'; $p=Read-Host 'Contrasena (12 a 128 caracteres)' -AsSecureString; $q=Read-Host 'Repetir contrasena' -AsSecureString; $v=[Net.NetworkCredential]::new('',$p).Password; if($v -cne [Net.NetworkCredential]::new('',$q).Password){throw 'Las claves no coinciden'}; @{mode=$m;alias=$a;email=$e;password=$v} | ConvertTo-Json -Compress | node auth.mjs"
pause
