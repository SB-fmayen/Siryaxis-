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

### Proyecto Firebase real

Siriaco informó que creó un proyecto con plan Blaze, autenticación por correo/contraseña, teléfono y Google habilitadas, y una cuota mostrada de 1 000 SMS diarios. El entorno, MFA administrativo y registro de aplicaciones web/Android/iOS siguen pendientes de revisión. La configuración técnica se verificará antes de conectar el proyecto real, incluida facturación, límites de abuso, IAM y autorización de aplicaciones. El desarrollo sigue utilizando el proyecto `demo-siryaxis` de Firebase Emulator.

### Interfaces conectadas T09

Con la API y Firebase Emulator en ejecución mediante los comandos anteriores, inicia la web en otra terminal con `pnpm --filter @siryaxis/web dev`. Abre `http://127.0.0.1:3000/`; las consultas de lectura usan el enlace de Next.js a la API local. El acceso web se realiza en `http://127.0.0.1:3001/piloto/`, con enlace de retorno. Ambos usan el mismo host de loopback y la sesión protegida de T06. El ingreso de una cuenta ficticia con segundo factor configurado solicita su código simulado.

En Android, ejecuta `flutter run` desde `apps/mobile` con el emulador Android iniciado. El APK de depuración consulta la API y el emulador de identidad mediante `10.0.2.2` (loopback del host). La política de red de depuración permite HTTP solo hacia esa dirección. El token de identidad se mantiene en la memoria de la aplicación durante la prueba. Las compilaciones sin depuración no utilizan este cliente local.

Web y Android comparten los endpoints de departamentos, municipios y categorías activas; los perfiles de T05 son ejemplos filtrados por códigos de municipio y categorías disponibles. La sección administrativa se muestra cuando el servidor confirma el permiso de catálogo y MFA; en T09 ofrece consulta del catálogo, cuya edición API corresponde a T08. El modo proveedor permite explorar el flujo preliminar y el alta de perfil se desarrolla en T10.

Para T10, aplica las migraciones con `pnpm --filter @siryaxis/api db:migrate`. Tras ingresar en cualquiera de las interfaces locales, abre el modo proveedor y **Gestionar mi perfil y portafolio**. En web, la edición usa el origen `http://127.0.0.1:3001/piloto/provider.html`. En Android, la aplicación de depuración usa el selector de archivos nativo. Usa solo imágenes ficticias. Los campos, límites y rutas se describen en [perfil de proveedor](product/PROVIDER.md).
