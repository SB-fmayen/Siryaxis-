# Entorno local

| Herramienta | Versión observada |
| --- | --- |
| Git | 2.55.0 |
| Node / npm / pnpm | 24.18.0 / 11.16.0 / 11.21.0 |
| VS Code | 1.147.0 |
| Docker Engine / Compose | 29.9.2 / 5.6.1 |
| Flutter / Dart | 3.50.0 / 3.14.0 |
| Android platform-tools / emulador | 37.0.3 / 37.3.10 |
| JDK | Microsoft OpenJDK 21.0.13.1 |

PowerShell del usuario confirmó Docker Desktop activo con WSL 2. La sesión aislada tuvo acceso restringido al daemon. El preflight instaló y ejecutó una muestra Flutter en un emulador con Android 17. El último `flutter doctor -v` no concluyó en la sesión aislada. Quedaron licencias de SDK para otros destinos y el ajuste de firewall de ADB sin verificar. Abre una terminal nueva si aún no reconoce el PATH del usuario. La verificación de iOS requiere macOS y Xcode.

## Piloto de identidad T06

Con PostgreSQL iniciado y el archivo local `.env` creado según el README, ejecuta desde la raíz:

```powershell
pnpm --filter @siryaxis/api db:migrate
$env:NODE_ENV = 'development'
npm.cmd exec --yes --package=firebase-tools@16.0.1 -- firebase emulators:exec --only auth --project demo-siryaxis --log-verbosity QUIET 'node --env-file=.env apps/api/dist/main.js'
```

Abre `http://127.0.0.1:3001/piloto/`. El formulario admite correos ficticios con dominio `example.invalid`. La casilla registra la aceptación de demo-v1. Si el alta se interrumpe después de crear la identidad, marca la casilla y usa **Iniciar sesión** para completar el registro. **Cerrar sesión en todos mis dispositivos** revoca el acceso web y móvil. Un nuevo ingreso durante el mismo segundo del cierre puede requerir reintentar en el segundo siguiente.

El emulador escucha en el puerto 9099 y pierde sus identidades al salir. PostgreSQL conserva la aceptación y el estado de la cuenta. Las pruebas crean y retiran sus propias filas sintéticas. El correo de recuperación y el SMS se simulan en memoria. Para reproducir la integración:

```powershell
$env:NODE_ENV = 'test'
npm.cmd exec --yes --package=firebase-tools@16.0.1 -- firebase emulators:exec --only auth --project demo-siryaxis --log-verbosity QUIET 'node --env-file=.env --test apps/api/test/auth.pilot.mjs'
```
