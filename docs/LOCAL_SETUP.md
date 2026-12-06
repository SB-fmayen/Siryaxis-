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
