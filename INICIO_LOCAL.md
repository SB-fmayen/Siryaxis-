# 02 — Siryaxis | Inicio local, instrucciones para Codex y estándares Git

> Copia de [Notion](https://app.notion.com/p/42ecd10c457781e284fdf3a0ad9eb722), tomada el 24/12/2026.

> 💻 Siryaxis — guía de incorporación para Siriaco y Codex. Estado: pendiente de validación local. No se ha instalado software, creado repositorio ni ejecutado código todavía. Leer [PRD y arquitectura](PRD.md) y [01 — Plan de desarrollo](PLAN_DESARROLLO.md). Nombre de producto Siryaxis, repositorio sugerido siryaxis. Membresía Q50/mes por proveedor, clientes gratis, sin comisión obligatoria.

## 1. Checklist de preflight (T02)

Codex debe inspeccionar el entorno real, registrar fecha, sistema operativo, versiones y resultado de cada comando sin mostrar secretos. No marcar una casilla por inferencia. Estado inicial: pendiente. Asumimos Windows 10/11 de 64 bits; verificar. Usar PowerShell nativo para Flutter/Android, Docker Desktop con WSL2 para contenedores Linux; evitar mezclar toolchains y rutas Windows/WSL en la misma instalación.

- [ ] CPU 64 bits, virtualización habilitada, memoria y disco suficientes; recomendación práctica 16 GB RAM (32 ideal para emulador y Docker), 50–80 GB libres, no son mínimos oficiales. Si escasea RAM usar Android físico.
- [ ] Windows actualizado; revisar edición, arquitectura y compatibilidad Docker; verificar `wsl --status` y `wsl -l -v`, si aplica. No cambiar BIOS ni habilitar componentes del sistema sin aprobación.
- [ ] VS Code instalado: `code --version`; extensiones oficiales Flutter/Dart, ESLint, Prettier y Codex si se desean. No instalar extensiones desconocidas.
- [ ] Git instalado: `git --version`; `git config user.name` y `git config user.email` (no publicar datos personales); credencial HTTPS o SSH mediante gestor seguro. No cambiar configuración global sin permiso.
- [ ] GitHub: sesión/autorización y cuenta propietaria confirmadas, repo privado siryaxis o repo existente identificado; `gh auth status` si CLI instalada. GitHub CLI opcional.
- [ ] Node.js 24 LTS: `node --version`; `npm --version`.
- [ ] pnpm: `pnpm --version`; fijar versión en packageManager y lockfile. Instalar desde fuente oficial solo si falta.
- [ ] Docker Desktop: `docker version`; `docker compose version`; `docker info` (sin volcar datos privados). Motor activo y licencia adecuada para el uso. Verificar virtualización/WSL2.
- [ ] Flutter estable: `flutter --version`; `dart --version`; `flutter doctor -v`. Fijar versión compatible documentada.
- [ ] Android Studio, Android SDK, SDK Platform Tools, JDK compatible con Flutter/Gradle y licencias aceptadas personalmente: `flutter doctor -v`; `adb version`. No aceptar licencias automáticamente por el usuario.
- [ ] Dispositivo Android o emulador: `flutter devices`; prueba de app de ejemplo. iOS no bloquea desarrollo Windows; requerirá macOS/Xcode o CI macOS en fase posterior.
- [ ] Puertos locales disponibles (propuesta web 3000, API 3001, DB 5432, emulador auth 9099; ajustar si ocupados). Solo bind a localhost salvo necesidad justificada; emulador Android accede host por 10.0.2.2 en configuración de dev; no desactivar TLS en producción.
- [ ] Internet para dependencias, disco de proyecto y permisos de escritura. Ruta sugerida D:/Proyectos/siryaxis o carpeta autorizada por usuario; evitar sincronización de node_modules y secretos con nube.
- [ ] Confirmar acceso a Notion desde Codex; si no existe, exportar PRD y plan a Markdown en docs/ con autorización y sin secretos. No afirmar acceso por tener URL.
- [ ] Verificar lista de compatibilidad de versiones con smoke tests y guardar reporte docs/LOCAL_SETUP.md: instalado, versión, evidencia, bloqueado, instrucción correctiva.

Comandos de inspección inicial (no instalan ni modifican):

```powershell
git --version
node --version
npm --version
pnpm --version
docker version
docker compose version
wsl --status
flutter --version
dart --version
flutter doctor -v
adb version
flutter devices
code --version
```

Ejecutar cada comando solo si existe; anotar errores de herramientas ausentes y continuar inspección. No imprimir tokens, variables de entorno completas, credenciales, rutas privadas innecesarias ni historial de shell.

Fuentes oficiales: [Node](https://nodejs.org/en/download), [Git](https://git-scm.com/downloads), [pnpm](https://pnpm.io/installation), [Docker Desktop Windows](https://docs.docker.com/desktop/setup/install/windows-install/), [Flutter](https://docs.flutter.dev/get-started/install), [Android Studio](https://developer.android.com/studio), [VS Code](https://code.visualstudio.com/).

## 2. Bootstrap local (T03–T04, después de preflight)

- [ ] Inspeccionar carpeta y git status; preservar trabajo existente. Si no hay repo, solicitar ubicación y confirmar repositorio remoto antes de crearlo; no duplicar.
- [ ] Crear monorepo siryaxis con apps/api (NestJS), apps/web (Next.js), apps/mobile (Flutter), packages/api-contract, infra, docs y .github/workflows. No agregar microservicios.
- [ ] Configurar pnpm workspace, TypeScript estricto, ESLint, Prettier, Dart analysis_options, lockfiles, scripts de arranque y pruebas.
- [ ] Crear .gitignore, .env.example sin valores reales, .editorconfig, README.md, AGENTS.md, docs/PLANS.md, docs/PROGRESS.md, CHANGELOG.md y docs/adr/0001-stack.md.
- [ ] Docker Compose para PostgreSQL 17/PostGIS compatible; credenciales de desarrollo únicas, volumen local, healthcheck, no exposición pública. TypeORM con synchronize=false, migraciones revisadas; seed sintético idempotente.
- [ ] Configurar Firebase Auth Emulator para pruebas locales si compatible; credenciales ficticias; adaptar almacenamiento local y pasarela mock explícita solo dev/test. Prohibir cualquier pago real o creación de infraestructura facturable.
- [ ] API /api/v1, /health/live, /health/ready, OpenAPI en dev; validar conexión DB y consulta PostGIS.
- [ ] Web y app consumen API con configuración local; pantalla simple Siryaxis con health check, sin UI completa todavía.
- [ ] CI en PR: lint, typecheck, tests, build, análisis dependencias y secrets. Android smoke test; reservar build iOS para host compatible. Usar permisos mínimos del workflow.
- [ ] Ejecutar desde clon limpio: instalar dependencias reproducibles, `docker compose up -d`, migrar, seed, arrancar API/web/mobile. Documentar comandos exactos una vez comprobados; no inventar scripts ni declarar éxito sin ejecución.
- [ ] Confirmar criterios: API saludable, PostgreSQL/PostGIS operativo, web responde, app Android abre y conecta, pruebas pasan, README permite reproducir, commit remoto verificable si acceso habilitado.

No contratar Google Cloud, Recurrente, cuentas de tiendas ni servicios pagados durante bootstrap. No utilizar credenciales PRD, datos de clientes o documentos reales. Aprobar costo y términos antes de activar cualquier cuenta.

## 3. AGENTS.md — instrucciones permanentes (crear en raíz)

Codex debe crear y mantener un AGENTS.md breve que apunte a documentos específicos, evitando duplicar el PRD. El siguiente texto es el contenido inicial:

```markdown
# Siryaxis — AGENTS.md

## Objetivo
Marketplace guatemalteco de servicios por municipio. Clientes gratis;
proveedores Q50/mes, verificación y membresía independientes.
Stack: NestJS/Node 24 LTS, PostgreSQL/PostGIS/TypeORM,
Next.js/TypeScript/Tailwind, Flutter/Dart, Firebase Auth.
Leer docs/PLANS.md y docs/PROGRESS.md; consultar solo la sección
relevante de los requisitos y ADR antes de editar.

## Reglas
- Trabajar una tarea identificada (Txx) por vez; respetar dependencias.
- Revisar git status y código existente; no sobreescribir cambios ajenos.
- Aplicar SOLID y separación de responsabilidades cuando aporten valor;
  KISS, DRY, YAGNI, modularidad, tipado estricto y cambios pequeños.
- Seguridad por defecto: autorización server-side por rol y recurso,
  DTO validados, mínimos permisos, no secretos ni PII en logs;
  prevenir IDOR, inyecciones, abuso, fraude y pagos duplicados.
- No usar datos reales en dev. No instalar paquetes arbitrarios,
  aprovisionar nube, gastar dinero, publicar a producción,
  ejecutar migraciones destructivas ni desactivar controles sin permiso.
- Mantener lockfiles, revisar licencias y seguridad de dependencias.
- Probar casos positivos/negativos y regresiones; correr lint,
  typecheck y tests apropiados. No ocultar fallos ni inventar evidencia.
- Actualizar docs/PROGRESS.md, documentación afectada, OpenAPI y ADR
  si cambia arquitectura; actualizar CHANGELOG.md cuando corresponda.
- Actualizar Notion con evidencia si está conectado; si no, indicar pendiente.
- Hacer commit atómico con formato CODEX | tipo(ámbito): descripción [Txx].
  Subir rama al remoto autorizado tras revisar el diff y las pruebas.
  Nunca force-push, reescribir historial ni fusionar main sin aprobación.
- Si una decisión implica seguridad crítica, dinero, datos, arquitectura
  o una operación irreversible, detenerse y pedir revisión humana.
- Respuesta final breve: archivos, pruebas, commit/PR, estado y siguiente tarea.
```

No copiar grandes documentos en AGENTS.md; enlazar docs/product/PRD.md, docs/PLANS.md y ADR. Crear instrucciones locales por subdirectorio solo cuando sean necesarias y no contradigan reglas raíz. Referencia [OpenAI sobre AGENTS.md y planes](https://developers.openai.com/cookbook/examples/codex/iterating-development-workflows-with-codex).

## 4. Buenas prácticas obligatorias y seguridad

- Arquitectura modular; evitar duplicación y complejidad innecesaria; API como fuente de verdad. Diseñar contratos primero cuando varios clientes consumen el módulo. Interfaces accesibles y estados de error seguros.
- Usar OWASP ASVS, MASVS y API Security como referencia. Autorización por objeto, mínimo privilegio, autenticación segura, cifrado, rate limiting, secretos fuera de Git, archivos privados, datos sintéticos.
- Migraciones transaccionales cuando proceda; nunca synchronize=true en producción. Probar reversión o estrategia de recuperación. Restricciones de integridad y concurrencia para contratación/membresía.
- Cobros y fraude: validar servidor/pasarela, idempotencia, conciliación, no activar por captura; no exponer DPI ni domicilio; moderación, reportes y revisión humana.
- Tests unitarios para dominio, integración con DB, E2E para flujo y pruebas negativas; revisar dependencias, código generado, SAST y secret scanning. No aceptar vulnerabilidad alta/crítica como resuelta sin evidencia.
- No enviar secretos ni datos personales a herramientas de IA, Notion o GitHub; redactar capturas y logs. No habilitar permisos amplios innecesarios. Revisar cambios generados como código humano.
- Definition of Done: requisitos y criterios satisfechos, pruebas registradas, documentación sincronizada, commit revisado, push o bloqueo explícito, revisión humana para cambios críticos. Mantener historial y trazabilidad; no prometer cumplimiento legal por tener checklist.

## 5. Git y atribución de agentes

Convención obligatoria para cada cambio lógico verificable, no cada edición de archivo:

`CODEX | tipo(ámbito): descripción breve [Txx]`

Tipos: feat, fix, docs, test, refactor, chore, ci, security, perf, build. Para trabajo humano usar `SIRIACO | ...`; otros agentes usan su nombre real. Si hubo colaboración, describirla en cuerpo del commit sin falsificar autoría. No modificar git user.name/email ni simular una identidad de bot: prefijo identifica el agente; Git conserva autor real.

```txt
CODEX | chore(init): inicializar monorepo Siryaxis [T03]
CODEX | feat(auth): validar tokens y permisos [T06]
CODEX | security(billing): validar eventos de pago idempotentes [T13]
CODEX | docs(setup): registrar resultados del preflight [T02]
SIRIACO | docs(product): actualizar alcance de membresía [T01]
```

Flujo por tarea: revisar git status y rama → crear rama feat/Txx-descripcion desde base actualizada sin pisar cambios → implementar → revisar diff → ejecutar pruebas → actualizar documentación → stage explícito de archivos propios → commit → push de rama al remoto autorizado → abrir PR si procede → CI y revisión → merge por dueño/autorización. main protegida; no push directo a main una vez establecida protección. Primer commit bootstrap puede requerir rama inicial aprobada. No crear commits vacíos ni subir archivos .env, claves, DPI, DB, builds o node_modules. Si pruebas fallan, reparar o reportar bloqueo; no presentar tarea completada. Si falta acceso a GitHub, dejar cambios locales y reportar qué falta; no decir que se subieron.

Ejemplo una vez creado el repo y rama autorizada:

```bash
git status --short
git diff
git add README.md AGENTS.md docs/LOCAL_SETUP.md
git diff --cached
git commit -m "CODEX | docs(setup): documentar preflight local [T02]"
git push -u origin HEAD
git log -1 --oneline
```

Adaptar lista de archivos y rama al cambio real. Registrar hash, branch, enlace PR/commit y resultado CI en Notion y docs/PROGRESS.md.

## 6. Documentación y bitácora

Notion = requisitos, planificación, decisiones y avance de negocio. Git = código y documentación técnica versionada con cada cambio. README = instalación/arranque; AGENTS.md = reglas de agentes; docs/LOCAL_SETUP.md = versiones y comandos; docs/PLANS.md = tareas/dependencias; docs/PROGRESS.md = estado; docs/adr/ = decisiones y alternativas; OpenAPI = API; CHANGELOG.md = cambios relevantes; docs/runbooks = operaciones. Mantener docs/product/PRD.md como copia controlada o resumen con enlace y revisión de Notion, no crear contradicciones.

Plantilla por tarea: ID / fecha / agente / objetivo / archivos y decisiones / pruebas (comando y resultado) / riesgos / rama y hash / enlace PR / estado (pendiente, en curso, bloqueado, validado) / próximo paso. Hash se puede registrar en Notion después del push; en repo enlazar tarea/PR o commit previo sin bucle de commits para autorreferencia. Si Codex no puede escribir Notion, actualizar docs/PROGRESS.md y entregar resumen para sincronizar.

## 7. Uso eficiente de Codex y tokens

Modelo por defecto recomendado: GPT-6.2 Sol, razonamiento Medium, velocidad Standard. GPT-6 Luna Low para cambios pequeños y documentación repetitiva cuando esté disponible; GPT-6.2 Astra Medium/High para arquitectura crítica, seguridad, concurrencia y errores difíciles, solo cuando el modelo habitual no baste. No usar máximo razonamiento ni modo Fast de forma permanente. Disponibilidad y consumo dependen de cuenta y tarea; no existe cantidad fija de tokens por mensaje. Revisar Settings → Usage y Usage & billing/Analytics. [Selección oficial](https://developers.openai.com/api/docs/guides/model-selection), [Límites](https://help.openai.com/en/articles/20001625-understanding-chatgpt-and-codex-usage-limits).

Una tarea por sesión, citar Txx y archivos concretos; usar contexto de repo y AGENTS.md en vez de pegar todo Notion repetidamente. Leer secciones pertinentes, usar búsquedas acotadas, evitar logs enormes y respuestas verbosas. Aprovechar tests y herramientas deterministas en lugar de repetir análisis. Iniciar hilo nuevo en cambios de módulo con resumen en docs/PROGRESS.md. Preferir un solo agente principal; subagentes solo si subtareas independientes justifican costo. No recortar pruebas de seguridad ni revisión para ahorrar tokens.

## 8. Prompt de inicio para Codex

```txt
Proyecto Siryaxis. Lee estas páginas de Notion si tienes acceso:
https://app.notion.com/p/42ecd10c457781469edfd8c99ad56291
https://app.notion.com/p/42ecd10c457781e08521d43f0ad31623
Lee también la guía 02 dentro del proyecto.
Primera tarea: T02, auditoría del entorno local. Inspecciona SO,
Git, Node 24 LTS, pnpm, Docker/WSL, Flutter/Dart, Android SDK/JDK,
VS Code, dispositivo y acceso GitHub. Solo lectura al inicio.
Indica instalado, faltante, versión, evidencia y bloqueos.
No instales, crees recursos pagados ni modifiques nada sin permiso.
Si no puedes acceder a Notion, pide exportación Markdown.
Cuando apruebe el bootstrap T03–T04, crea AGENTS.md y aplica
las reglas de seguridad, documentación, pruebas, Git y commits CODEX.
Trabaja una tarea a la vez, con respuesta concisa y evidencia.
```

Primer resultado esperado: informe verificable de requisitos locales, lista de instalaciones necesarias y propuesta de siguiente tarea. No iniciar módulos de negocio antes de validar el entorno. Ningún requisito de este checklist se marca completo hasta verificar en la computadora o repo real.

## 9. Selección de agente por tarea — obligatorio antes de comenzar

Las 27 tareas T01–T27 y las 10 subtareas legales, antifraude, seguridad y negocio del [01 — Plan de desarrollo](PLAN_DESARROLLO.md) ya indican individualmente el modelo, esfuerzo de razonamiento y velocidad inicial. Estas asignaciones son recomendaciones de Siryaxis, basadas en [la guía oficial de selección de modelos](https://developers.openai.com/api/docs/guides/model-selection), no requisitos técnicos del software.

| Modelo | Nivel | Cuándo elegir |
| --- | --- | --- |
| GPT-6 Luna | Low | Preflight de solo lectura, pequeños cambios y documentación rutinaria |
| GPT-6.2 Sol | Medium | Desarrollo normal, interfaces, CRUD, catálogos, pruebas y documentación funcional |
| GPT-6.2 Sol | High | Integraciones, migraciones, reglas complejas y depuración |
| GPT-6.2 Astra | Medium | Diseño complejo y decisiones de expansión |
| GPT-6.2 Astra | High | Autenticación, datos sensibles, pagos, concurrencia, revisión de seguridad y despliegues críticos |

Usar Standard cuando la interfaz ofrezca esa opción. No usar Fast, Extra High o Max por defecto. Disponibilidad y límites dependen del cliente, plan y cuenta. Si el modelo indicado no aparece, escoger Sol Medium para tareas normales y el modelo de mayor capacidad disponible con razonamiento High para las críticas, sin omitir revisión humana. Una auditoría con IA no sustituye asesoría legal/contable ni pruebas reales.

### Protocolo de cambio de modelo

1. Al terminar una tarea, actualizar docs/PROGRESS.md y Notion con ID, modelo y nivel efectivamente usados, evidencia, estado, commit/PR, bloqueos y siguiente tarea. No inventar uso de tokens; registrar consumo real solo si la interfaz lo expone.
2. Antes de iniciar la siguiente tarea, informar a Siriaco: ID, objetivo, modelo recomendado, razonamiento, velocidad y razón breve. Ejemplo: «Siguiente: T02 — auditoría local. Cambia a GPT-6 Luna / Low / Standard. Solo inspección».
3. Si el usuario debe cambiar manualmente el modelo, esperar su selección antes de empezar la nueva tarea; no afirmar haber cambiado el modelo ni iniciar subagentes sin autorización. Si el modelo actual coincide y hay autorización para continuar, no forzar un cambio innecesario.
4. Leer solo AGENTS.md, la tarea, dependencias, archivos afectados y último resumen. Mantener una tarea por sesión y usar un hilo nuevo cuando cambie el modelo o el contexto sea muy extenso, con handoff breve; no copiar todo el PRD cada vez.
5. Escalar Luna → Sol Medium → Sol High → Astra High si hay bloqueos, regresiones, incertidumbre crítica o más de un intento razonable fallido. No repetir intentos costosos sin hipótesis. Para cambios de seguridad, dinero, privacidad o concurrencia respetar el modelo fuerte previsto y revisión humana aunque un agente ligero pueda producir código.
6. Al concluir el bootstrap, incorporar este protocolo al AGENTS.md y copiar las asignaciones por ID a docs/PLANS.md. Registrar el modelo en docs/PROGRESS.md; conservar prefijo CODEX en commits independientemente del modelo.

### Primera tarea recomendada

T02 — GPT-6 Luna / Low / Standard. Auditar herramientas locales sin instalar. Si aparecen problemas de compatibilidad de Docker, Flutter o Android, cambiar a GPT-6.2 Sol / Medium y diagnosticar únicamente el bloqueo. T03 — GPT-6.2 Sol / Medium / Standard, después de verificar T02 y recibir autorización de bootstrap.

Revisado el 6 de diciembre de 2026. Esta política no implica que se hayan ejecutado agentes ni tareas.

## 10. T02 — auditoría parcial, entorno conectado (20/12/2026)

Estado: pendiente de validación en la computadora del usuario. La sesión de Codex ejecutó comandos en un contenedor Debian 13 x86_64, sin acceso al Windows del usuario. No instalar ni modificar herramientas a partir de este resultado.

| Verificación | Resultado en contenedor |
| --- | --- |
| Git | 2.56.1 disponible |
| Node | 24.24.0 disponible |
| npm / pnpm | 11.21.3 / 11.25.0 disponibles |
| Docker / WSL | No disponibles en PATH |
| Flutter / Dart / adb / code | No disponibles en PATH |
| GitHub CLI | Instalado, sin sesión autenticada |
| Repositorio | Carpeta actual fuera de un repositorio Git |
| Puertos 3000, 3001, 5432, 9099 | Sin listener detectado en el contenedor |

Estas observaciones no describen la computadora Windows. Para completar T02, abrir Codex local en la carpeta de Siryaxis y ejecutar los comandos de la sección 1 en PowerShell. Registrar versiones y bloqueos. No se hicieron instalaciones, commits ni pushes. Siguiente tarea tras verificar el equipo: T03, GPT-6.2 Sol / Medium si está disponible.

## 11. T02 — versiones confirmadas por Siriaco en Windows

| Herramienta | Versión reportada |
| --- | --- |
| VS Code | 1.149.0 x64 |
| Dart | 3.14.0 stable windows_x64 |
| Flutter | 3.50.0 stable |
| Docker CLI | 29.9.2 |
| pnpm | 11.21.0 |
| npm | 11.16.0 |
| Node.js | 24.18.0 |
| Git | 2.55.0.windows.3 |

Fuente: salida de PowerShell compartida por el usuario. Pendiente comprobar compatibilidad real, motor Docker/Compose, Android SDK, dispositivo, recursos y acceso GitHub. No actualizar Flutter automáticamente. Próximo paso ejecutar `flutter doctor -v`, `docker compose version` y `docker info` en Windows. T02 continúa en curso.

## 12. T02 — diagnóstico Flutter en Windows

Fuente: salida `flutter doctor -v` compartida por Siriaco.

- Flutter 3.50.0 stable y Dart 3.14.0 reconocidos. Windows 11 y Chrome detectados.
- Android SDK detectado en versión reportada 36.0.0, plataforma android-37.0 y build-tools 36.0.0. JDK 21 Microsoft configurado. Licencias Android pendientes.
- Solo aparecen Windows, Chrome y Edge como dispositivos. Android físico/emulador pendiente.
- Visual Studio C++ incompleto para compilación Windows desktop. Fuera del alcance móvil/web inicial, no bloquea Android ni web.

Siguiente paso: revisar y aceptar personalmente las licencias aplicables mediante `flutter doctor --android-licenses` y repetir `flutter doctor -v`. Luego validar `docker compose version`, `docker info` y `flutter devices`. T02 sigue en curso; no se han realizado instalaciones ni cambios en Windows.

## 13. T02 — licencias Android confirmadas

Siriaco compartió `flutter doctor -v` actualizado. Android toolchain correcto y todas las licencias aceptadas. Flutter 3.50.0, Dart 3.14.0 y JDK 21 detectados. Visual Studio C++ sigue pendiente para Windows desktop, fuera del MVP. No hay dispositivo Android conectado en la salida. Pendiente validar Docker Compose/motor y dispositivo Android. T02 continúa en curso.

## 14. T02 — Docker en Windows

Siriaco compartió `docker compose version` y `docker info`. Docker CLI 29.9.2 y Compose v5.6.1 disponibles. Contexto desktop-linux detectado. El servidor no respondió porque no se encontró la canalización dockerDesktopLinuxEngine. Motor pendiente de comprobar. Abrir Docker Desktop, esperar a que inicie y repetir `docker info`. Si funciona, continuar con `flutter devices`. No se instalaron ni modificaron herramientas desde esta sesión. T02 sigue en curso.

## 15. T02 — motor Docker confirmado

Siriaco ejecutó `docker desktop start` y `docker ps` en Windows. Docker Desktop inició y `docker ps` devolvió correctamente la cabecera de la tabla sin contenedores activos. Motor accesible y Compose v5.6.1 disponible. No se crearon contenedores ni se probaron servicios del proyecto. Siguiente comprobación en Windows: `flutter devices`; identificar Android físico o emulador. T02 continúa en curso.

## 16. T02 — dispositivos Flutter

`flutter devices` detectó Windows, Chrome y Edge. No se detectó Android conectado. Android SDK y licencias ya confirmados. Siguiente paso `flutter emulators` para identificar emuladores disponibles. Si no hay ninguno, se puede usar un Android físico o configurar un emulador. T02 sigue en curso.

## 17. T02 — emuladores Android disponibles

`flutter emulators` reportó Medium_Phone_API_37.0 y Siryaxis_Preflight_API37. Se recomienda iniciar el segundo y comprobar su aparición en `flutter devices`. La disponibilidad está confirmada, el arranque y ejecución de una app siguen pendientes. T02 continúa en curso.

## 18. T02 — Android detectado

Siriaco inició Siryaxis_Preflight_API37 con `flutter emulators --launch`. `flutter devices` detectó emulator-5554, Android 17 (API 37), junto a Windows, Chrome y Edge. Arranque y detección confirmados. Aún no se ha compilado ni ejecutado una app en el emulador. Pendientes de T02: comprobar recursos del equipo, ubicación del repositorio y acceso a GitHub. No se realizaron instalaciones ni commits.

## 19. T02 — memoria del equipo

Win32_ComputerSystem reportó 25 421 832 192 bytes de RAM física, aproximadamente 23,7 GiB (25,4 GB decimales). Pendiente comprobar espacio libre, procesador y acceso GitHub. T02 continúa en curso.

## 20. T02 — auditoría Windows, actualización 20/12/2026

Auditoría de solo lectura. Repositorio local Siryaxis en rama DEV, árbol limpio, remoto origin configurado. `git ls-remote origin HEAD` devolvió `c92d32b43fb1e9177332b45154d6c0d5e7849dab`, igual al commit local: lectura de GitHub confirmada; permiso de escritura sin comprobar.

`[System.IO.DriveInfo]` reportó 152.5 GiB libres de 475.6 GiB en C:. `Get-CimInstance Win32_Processor` reportó Intel Core i5-12450H, 8 núcleos y 12 procesadores lógicos. `wsl --status` indicó versión predeterminada 2; `wsl -l -v` mostró docker-desktop en versión 2, detenido al consultar. El indicador `VirtualizationFirmwareEnabled` devolvió False; queda por aclarar frente a la evidencia anterior del motor Docker funcionando. No se detectaron listeners en puertos 3000, 3001, 5432 y 9099. `Test-NetConnection` falló dentro del sandbox; `git ls-remote` funcionó fuera de él.

Herramientas, licencias Android, motor Docker, emulador Android y RAM: evidencia previa de Siriaco en secciones 11–19. La prueba de APK de Siryaxis aparece en `docs/PROGRESS.md` como parte de T03; no se repitió ahora. Pendientes: estado de actualización Windows, extensiones VS Code, licencia Docker aplicable y permiso de escritura GitHub. Visual Studio C++ queda fuera del alcance Android/web. No se modificaron archivos, no hubo commits, instalaciones ni despliegues.

Estado T02: auditoría principal completada con pendientes explícitos. Próximo paso: reconciliar el T03 ya presente en el repositorio. Modelo recomendado GPT-6.2 Sol / Medium / Standard.

## Fase de prototipo local desde T09

Decisión de Siriaco: desarrollo exclusivamente en ambiente local de prueba con datos sintéticos y Firebase Emulator. La validación en Git utiliza DEV y QA y comprueba el mismo SHA en ambas ramas. Mantener main (PRD) congelada y aplazar conexiones a recursos Firebase reales, despliegues y operaciones productivas hasta autorización expresa. Esta instrucción sustituye temporalmente la promoción automática a main descrita en el flujo anterior.
