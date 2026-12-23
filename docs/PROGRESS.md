# Progreso

## T03 — Inicialización local

- Fecha: 2026-12-06. Agente: Codex, GPT-6.2 Sol.
- Entregable: API NestJS, web Next.js y app Flutter con base Android e iOS. Se incluyen lockfiles, scripts, documentación y GitHub Actions.
- Decisión de Siriaco: mantener público el remoto autorizado y sincronizar DEV, QA y main (PRD). La primera publicación crea las tres referencias sobre el mismo commit. Para cambios posteriores se promueve el mismo SHA tras verificar el cambio en DEV.
- La app Android pasó análisis, prueba de widget y compilación del APK de depuración. La compilación de iOS requiere macOS y Xcode.
- El historial remoto y la ejecución de CI sirven como evidencia de publicación y promoción.
- Próxima tarea técnica: T04, después de verificar T03.

Validación local de API y web: instalación con lockfile congelado, formato, ESLint, TypeScript, dos pruebas Jest/Supertest y compilaciones correctas. La auditoría pnpm informó una vulnerabilidad baja y cinco moderadas. El umbral de CI bloquea vulnerabilidades altas y críticas.

La prueba de arranque instaló el APK de Siryaxis en Android 17 y ADB confirmó que MainActivity abrió. Gitleaks escaneó el commit inicial y no encontró secretos.

### Validación de cierre — 2026-12-20

- Agente: Codex, GPT-6.2 Sol (Medium recomendado). El árbol de trabajo estaba limpio en DEV.
- [CI #2](https://github.com/SB-fmayen/Siryaxis-/actions/runs/47709314907), ejecución manual para `c92d32b43fb1e9177332b45154d6c0d5e7849dab`: los tres trabajos finalizaron correctamente. La ejecución #1 fue cancelada.
- JavaScript: instalación con lockfile congelado, formato, lint, tipado, pruebas, compilaciones API/web y `pnpm audit --audit-level high` correctos.
- Android: `flutter pub get --enforce-lockfile`, formato, análisis, pruebas y `flutter build apk --debug --no-pub` correctos. iOS requiere macOS/Xcode.
- Secretos: escaneo del historial completo con Gitleaks correcto.
- `git ls-remote origin refs/heads/DEV refs/heads/QA refs/heads/main` confirmó las tres ramas remotas en el mismo SHA validado.
- Licencias: inspección de metadatos `package.json` en `node_modules/.pnpm` con Node, 730 paquetes/versiones instalados con licencia declarada. Destaca `@img/sharp-win32-x64@0.35.6` (Apache-2.0 AND LGPL-3.0-or-later); revisar obligaciones de redistribución antes de publicar artefactos. El inventario local no constituye revisión jurídica ni cubre todo el grafo Flutter. `pnpm licenses list` no estuvo disponible en el PATH de esta sesión.
- T03 cumple los criterios de compilación, CI y escaneo de secretos. Los avisos de severidad baja y moderada registrados previamente siguen sujetos a seguimiento. Siguiente: T04 (GPT-6.2 Sol / High / Standard).

## T04 — Persistencia local y contrato API

- Fecha: 2026-12-20. Agente: Codex, GPT-6.2 Sol (High recomendado). Desarrollo en DEV sobre `2693021`. Decisión y límites en [ADR 0002](adr/0002-postgresql-postgis-typeorm.md).
- Docker Compose con PostgreSQL 17.12 y PostGIS 3.7.0 (imagen fijada por digest), volumen persistente y puerto 5432 en localhost. `node scripts/init-local-db.mjs` generó dos credenciales sintéticas independientes en `.env` ignorado por Git. Se usa una cuenta de aplicación sin DDL y otra propietaria para migrar.
- TypeORM 1.1.4, pg 8.23.1 y NestJS Swagger 12.1.3 fijados en el lockfile. `pnpm install --frozen-lockfile` correcto; los scripts de instalación de `@scarf/scarf` permanecen denegados. Las tres dependencias directas declaran MIT. `pnpm licenses list --json` revisado: 14 categorías de licencia, incluida la obligación de redistribución LGPL de sharp registrada en T03.
- `docker compose config --quiet` y `docker compose up -d --wait db` correctos en un volumen vacío. `pnpm --filter @siryaxis/api test:db`: tres pruebas aprobadas (migración inicial y reejecución, consulta espacial positiva/negativa, DDL rechazado, transacción revertida). `pnpm --filter @siryaxis/api db:migrate` confirmó que no quedan migraciones pendientes. No hay datos de negocio ni datos personales.
- `pnpm --filter @siryaxis/api test`: siete pruebas aprobadas, incluidas rutas existentes, readiness sin conexión/reintento, configuración inválida, contrato OpenAPI y Swagger ausente en producción. `pnpm --filter @siryaxis/api openapi:generate` generó el contrato versionado.
- Prueba HTTP sobre la API compilada: liveness 200, readiness 200, OpenAPI 200; después de `docker compose stop db`, liveness 200 y readiness 503; tras `docker compose up -d --wait db`, readiness 200 sin reiniciar la API. Se conservó el volumen y se cerró el proceso de API de la prueba.
- `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` y `pnpm audit --audit-level high` correctos. La auditoría reportó 1 aviso bajo y 5 moderados; se mantienen los umbrales. Los cambios finales de readiness y Swagger volvieron a pasar formato, lint y las siete pruebas API y tres de integración.
- Revisión del diff y escaneo de archivos preparados con `gitleaks git --staged --redact`: sin secretos detectados. Se amplió CI para iniciar una base efímera y ejecutar las pruebas de integración. Queda validar el commit en DEV y promover el mismo SHA a QA y main. T05 será la siguiente tarea si se confirma CI (GPT-6.2 Sol / Medium / Standard).

## T05 — Prototipo y diseño de interfaces

- Fecha: 2026-12-20. Agente: Codex, GPT-6.2 Sol (Medium recomendado). Base DEV `eae3c2a`, CI #6 de T04 aprobada. Diseño, alcance, uso y procedencia de imagen en [docs/ui/PROTOTYPE.md](ui/PROTOTYPE.md).
- Web responsive y Flutter: selector municipal manual, categorías, búsqueda sin distinción de mayúsculas/acentos, listado por cobertura de perfiles ficticios elegibles, perfil, borrador en memoria, eliminación del borrador, modo proveedor con verificación y membresía Q50/mes independientes. Estados de carga, error con reintento y vacío seleccionables. Imagen de oficio sintética local optimizada; sin datos reales ni dependencias nuevas. Ambos lockfiles conservados.
- `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` y `pnpm audit --audit-level high`: correctos. Dos pruebas de directorio web y siete pruebas API existentes, auditoría con un aviso bajo y cinco moderados. Node advierte sobre la detección automática del módulo TypeScript del test web; no afecta el resultado.
- Chrome headless con perfil temporal y CDP: recorrido web verificado en 1366×900 y 390×844 sin desbordamiento horizontal; categoría vacía, limpieza, perfil, creación y retiro de borrador, modo proveedor, carga, error y reintento. Capturas revisadas visualmente. La herramienta de navegador integrada no pudo iniciar su helper.
- `flutter pub get --enforce-lockfile`, `dart format lib test`, `flutter analyze --no-pub`, `flutter test --no-pub` (dos pruebas, cobertura y recorrido con error/reintento) y `flutter build apk --debug --no-pub`: correctos. La prueba a 390×844 detectó un desbordamiento de la cabecera que se corrigió; regresión aprobada. APK instalado en `emulator-5554`, MainActivity iniciada y pantalla inspeccionada; la última revisión de los estados fue validada por prueba de widget y recompilación.
- Prototipo técnico local listo para revisión. T01 mantiene pendientes la validación comercial, marca y entrevistas; accesibilidad completa y pruebas con usuarios siguen en el plan. Autenticación, permisos reales y datos de negocio corresponden a tareas posteriores.
- Próximo paso: CI de DEV y promoción del SHA a QA/main. T06 requiere GPT-6.2 Astra / High / Standard.

## T02-S — Revisión previa a T06

- GPT-6.2 Astra. Al preparar T06 sobre `1c69e56` se identificó la dependencia explícita T02-S en el plan oficial. T02-S y T01 figuran pendientes.
- Se contrastaron plan, PRD, ADR, permisos SQL, endpoints y versiones del repositorio. El [documento de revisión](security/T02-S.md) recoge inventario, límites de confianza, matriz de permisos, STRIDE y opciones de sesión para el piloto. Los controles descritos son propuestas, no resultados de pruebas de autenticación.
- Estado: revisión humana pendiente antes de decidir los controles de T06. Cambio documental sin modificación del comportamiento de la API.
- Revisión posterior: Siriaco autorizó el piloto local con la política descrita en T02-S. La aprobación se limita a ese entorno.

## T06 — Piloto local de identidad y sesiones

21 de diciembre de 2026. Codex retomó el piloto sobre la decisión T02-S. Modelo recomendado por el plan: GPT-6.2 Astra / High / Standard. Alcance aprobado: Firebase Auth Emulator con el proyecto demo-siryaxis y PostgreSQL local. La guía de arranque está en [LOCAL_SETUP.md](LOCAL_SETUP.md).

- El servidor valida las credenciales mediante Firebase Admin 14.7.0 (Apache-2.0), con comprobaciones de proyecto, emisor, vigencia y revocación. El CLI de prueba usa firebase-tools 16.0.1 (MIT). El piloto exige loopback y un entorno de desarrollo o pruebas.
- Alta idempotente con rol cliente, versión de términos y hora de aceptación en PostgreSQL. Cookie web protegida de 24 horas y token de identidad para clientes móviles. El cierre global deja sin acceso a las sesiones anteriores. Se actualizaron la migración, OpenAPI 1.1 y CI.
- Pasaron instalación con lockfile congelado, generación del contrato, formato, lint, tipado y compilaciones. Pasaron ocho pruebas API, dos web, tres de PostgreSQL/PostGIS y el recorrido integrado con el emulador. Este último cubre verificación de correo, recuperación, teléfono +502 simulado, código incorrecto, alta concurrente, denegación de rol, expiración, origen de la solicitud, suspensión y revocación.
- Chrome local: alta, recarga de página conservando la cookie, cierre global y nuevo ingreso con la misma cuenta sintética. La prueba retiró su fila en PostgreSQL. `pnpm audit --audit-level high` terminó correctamente con un aviso bajo y cuatro moderados.
- T06-S conserva pendientes los límites de abuso OTP del proveedor y MFA administrativo. El [emulador oficial](https://firebase.google.com/docs/emulator-suite/connect_auth#rate_limiting_anti-abuse) no replica las cuotas de producción. El piloto solo admite clientes. La designación de responsables, entrega real de SMS, revisión de términos definitivos y uso de datos reales requieren sus decisiones correspondientes. T07 depende de T04 y recomienda GPT-6.2 Sol / Medium / Standard.

## T07 — Catálogo territorial

- 21–22 de diciembre de 2026. Codex, GPT-6.2 Sol (Medium recomendado), sobre DEV `0b7f059`. Consultado el diccionario original de datos abiertos del INE, versión 2023-10-05. [Fuente, atribución, licencia, extracción y SHA-256](geography/INE.md). Los 22 departamentos y 340 municipios se importaron del XLSX original mediante Python estándar (ZIP/XML). Se conservaron códigos de esta versión, incluidos 0135 de Amatitlán y 0136 de Villa Nueva; otras publicaciones usan códigos distintos.
- Migración transaccional con verificación del checksum del JSON, validación de duplicados y relaciones, claves primarias y externas, índice por departamento y acceso SELECT para la API. Endpoints públicos versionados, filtro de departamento opcional y contrato OpenAPI 1.2.0. Sin dependencias nuevas; ambos lockfiles conservados.
- Pasaron `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test` (nueve pruebas de API y dos web), `pnpm --filter @siryaxis/api test:db` (cinco), y `pnpm build`. Comprobados los 362 registros, ceros iniciales, repetición del seed, códigos inválidos, restricción de FK y unicidad, DDL y escritura de API rechazados, y 503 sin conexión. También pasó la regresión de T06 con Firebase Auth Emulator. `pnpm audit --audit-level high` pasó con un aviso bajo y cuatro moderados.
- T08 requiere un operador autorizado para editar el catálogo de servicios. Los privilegios siguen deshabilitados por la decisión de T02-S. Antes de habilitarlos corresponde revisar T06-S con Siriaco (GPT-6.2 Astra / High / Standard).

## T06-S — Segundo factor y permisos del piloto

Codex, GPT-6.2 Astra (High recomendado), sobre DEV `4cce7c7`. La suite de identidad existente en CI comprueba ahora el enrolamiento de un segundo factor SMS simulado para un usuario sintético con correo verificado. Tras el enrolamiento, la contraseña deja un desafío pendiente. Un código incorrecto recibe 400. Con el correcto, el SDK valida el mismo sujeto y el atributo de segundo factor tanto en el ID token como en la cookie web.

La prueba de integración también consulta los privilegios efectivos de PostgreSQL. La cuenta de API carece de INSERT y UPDATE sobre la columna de rol y de UPDATE sobre el estado de cuenta. Pasaron la compilación y el lint de API y las dos pruebas de `apps/api/test/auth.pilot.mjs` con PostgreSQL y Firebase Auth Emulator, incluida la regresión de suspensión y cierre global. Se utilizó el comando `firebase emulators:exec` de [la guía local](LOCAL_SETUP.md).

T06-S permanece abierta. El segundo factor probado acredita un ingreso al emulador; la autorización de un operador sobre una acción de catálogo requiere su propio control en el servidor. Queda designar al responsable de aprobar altas y bajas y revisar el permiso de edición antes de habilitarlo. La prueba del piloto no mide cuotas del proveedor ni entrega de SMS. El emulador no reproduce los límites de producción. [Documentación de Firebase](https://firebase.google.com/docs/emulator-suite/connect_auth#rate_limiting_anti-abuse).

Actualización de T06-S. Siriaco delegó la elección del rol responsable con el requisito de que fuera administrador. El **Administrador del proyecto Siryaxis** queda a cargo de aprobar altas y bajas de operadores del catálogo, según la [decisión de seguridad](security/T02-S.md#responsable-de-operadores-del-catálogo). La designación es documental. Siguen pendientes la validación del permiso de edición con MFA y los controles antiabuso del proveedor.

T06-S, implementación sobre DEV `7fc472c`, Codex GPT-6.2 Astra. Una migración aditiva incorpora un permiso de catálogo desactivado por defecto. La ruta de consulta de permiso en OpenAPI 1.3 utiliza el guard de NestJS previsto para las operaciones de T08. La prueba con Firebase Auth Emulator y PostgreSQL concedió y retiró el permiso únicamente a una cuenta sintética que se eliminó al terminar. Se verificaron 401 sin credencial, 403 sin segundo factor, sin permiso y tras suspensión o revocación del permiso, y 204 con MFA y permiso tanto por bearer como por cookie. PostgreSQL confirmó que la cuenta de API carece de privilegios para insertar o actualizar la columna de permiso.

Pasaron `openapi:generate`, lint, tipado, nueve pruebas de API, dos web, cinco de integración PostgreSQL y los dos recorridos de identidad del emulador. Pendiente externo de T06-S: validar controles antiabuso de OTP del proveedor en un entorno autorizado. Próxima tarea local T08, catálogo de servicios (GPT-6.2 Sol / Medium / Standard).

## T08 — Catálogo de servicios

- Codex, GPT-6.2 Sol (Medium recomendado), sobre DEV `51118d6`. Se implementaron categorías y subcategorías con UUID, slug, nombre, nivel de riesgo y activación, seed transaccional de cuatro categorías y trece subcategorías, consulta pública y CRUD administrativo. La eliminación lógica conserva referencias. Clasificación preliminar y API en [CATALOG.md](product/CATALOG.md). Electricidad y servicios de alto riesgo quedan inactivos hasta disponer de controles revisados.
- Las rutas administrativas aplican el guard de T06-S y las escrituras vuelven a verificar los permisos con bloqueo sobre la cuenta en la misma transacción que el cambio y el evento de auditoría. Los permisos SQL excluyen el borrado físico y la alteración de eventos. OpenAPI 1.4.0 generado. Sin dependencias nuevas.
- Pasaron formato, lint, tipado, pruebas API (9) y web (2), PostgreSQL (5), dos recorridos Firebase Auth Emulator, compilación API/web y auditoría de dependencias (1 aviso bajo, 4 moderados). Se comprobaron CRUD, duplicados, categoría inexistente, servicio ajeno a categoría, solicitud sin origen/cabecera CSRF, falta de MFA y permiso, suspensión, revocación, exclusión de categorías y subcategorías inactivas, ocho eventos para ocho escrituras exitosas y ausencia de privilegios SQL para alterar o borrar el registro de auditoría. Los datos sintéticos se retiraron al terminar.
- Siriaco informó del proyecto Firebase real con plan Blaze, correo/contraseña, teléfono y Google habilitados. La cuota indicada es 1 000 SMS diarios; faltan confirmar entorno, MFA y registro de apps. Por su instrucción, la integración y CI continúan con el emulador, y quedan pendientes costos y revisión de seguridad antes de conectar el proyecto real.

## T09 — Interfaz conectada en pruebas locales

- Codex, GPT-6.2 Sol (Medium recomendado), sobre DEV `136aade`. Siriaco indicó continuar el prototipo en local y pruebas. DEV/QA son las ramas autorizadas durante esta fase; main (PRD) permanece congelada. Se actualizó AGENTS.md y la guía de arranque local.
- Next.js consulta el catálogo y geografía a través de rutas GET locales de lectura con destinos fijos, sin caché para identidad y sin trasladar otras cookies. El acceso y cierre global web se realizan en la página piloto del mismo host. Android de depuración consulta la misma API por 10.0.2.2 y conserva el token de identidad solo en memoria. El acceso al catálogo administrativo se consulta en el servidor. El visitante, cliente y operador tienen los recorridos y la navegación base; perfiles, solicitudes definitivas y gestión administrativa de UI continúan en T10–T20.
- Pruebas JavaScript: formato, lint, tipado, nueve pruebas API y tres web, compilaciones aprobadas. Chrome local comprobó 22 departamentos, 340 municipios, tres categorías activas, selección de departamento/municipio, ingreso del cliente, borrador, cierre global e ingreso de operador con MFA y revocación. Se corrigió un desbordamiento en vista de 390 x 844 y se repitió la comprobación.
- Flutter: formato y `flutter analyze --no-pub` correctos; `flutter build apk --debug --no-pub` correcto. El emulador Android mostró el catálogo compartido y se verificaron alta, ingreso y cierre global con cuenta ficticia. `flutter test --no-pub` local fue bloqueado al intentar ejecutar flutter_tester.exe por la política de control de aplicaciones de Windows. La protección se mantuvo; las pruebas de widget deberán aprobarse en CI. Se conservan ambos lockfiles y el entorno Firebase real sigue sin conectarse.
- Android, segundo recorrido con un operador sintético: el inicio con MFA, la consulta de administración y la pérdida de acceso tras revocar el permiso pasaron por interacción con el APK instalado en el emulador. Se retiraron las cuentas de prueba de PostgreSQL al finalizar.

## T10 — Perfiles y portafolio local del proveedor

- Codex, GPT-6.2 Sol (High indicado por Siriaco), sobre DEV `dc96d51`. [Perfil de proveedor](product/PROVIDER.md) documenta el modelo, API y límites de esta tarea. Migración aditiva con perfil único por cuenta activa, relaciones FK con servicios y municipios, tarifa/traslado en centavos GTQ, modalidad y horarios semanales sin solapes. El perfil es borrador privado; la verificación y membresía permanecen pendientes de sus propias tareas. OpenAPI 1.5.0.
- El guard aplica las credenciales y CSRF de T06; las transacciones vuelven a comprobar la cuenta y bloquean su estado. El UID proviene de la identidad, el guardado conserva el UUID y el servidor valida catálogos, datos y duplicados. Portafolio de hasta seis imágenes privadas (2 MiB de entrada, 12 MP, 1024 px de salida, 1 MiB normalizado); URLs firmadas de cinco minutos vinculadas a la cuenta y revalidadas por el servidor.
- Reutilizado sharp 0.35.6 (Apache-2.0, binarios nativos con las obligaciones LGPL ya registradas) para reencodificar WebP y retirar metadatos. Añadido file_selector 1.1.0 para el selector nativo de Android; revisados archivos LICENSE de las dependencias directas y transitivas nuevas (familias BSD/Apache). Ambos lockfiles actualizados y comprobados con instalación congelada.
- Pasaron generación del contrato, formato, lint, tipado y compilación API/web; nueve pruebas API, tres web y cinco PostgreSQL. Pasaron los tres recorridos conjuntos de Firebase Auth Emulator, incluidos alta y revocación, dos propietarios distintos, cobertura fuera del municipio base, guardados simultáneos, rechazo de permisos y entradas (CSRF, municipios desconocidos, servicios inactivos, tarifa fraccional, solapes), identidad revocada, fotos falsas/grandes, deduplicación, límite de seis, firma alterada, vencimiento, acceso ajeno y eliminación propia. Auditoría pnpm: 1 aviso bajo y 4 moderados, umbral alto aprobado.
- Chrome a 390 × 844: edición, cobertura en Villa Nueva y Guastatoya desde Amatitlán, subida y regeneración de enlace de imagen, recarga, retirada y cierre global correctos. Flutter: `flutter pub get --enforce-lockfile`, formato, `flutter analyze --no-pub`, `flutter test --no-pub` (cuatro correctas, en esta sesión el probador local volvió a funcionar) y compilación del APK de depuración correctos.
- APK instalado en emulator-5554. Se probó el ingreso, guardado del borrador mediante el formulario, carga de una imagen sintética mediante el selector nativo de archivos desde Descargas y retirada. La API confirmó la persistencia de perfil, oferta y foto, y la posterior retirada. Las pruebas retiraron sus cuentas, perfiles, fotos y archivos de demostración. [ADR 0003](adr/0003-portafolio-local.md) documenta almacenamiento y firma locales y los controles pendientes antes de utilizar datos reales.
