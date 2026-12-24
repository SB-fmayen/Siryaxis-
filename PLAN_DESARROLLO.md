# 01 — Plan de desarrollo, stack tecnológico y checklist de implementación

> Copia de [Notion](https://app.notion.com/p/42ecd10c457781e08521d43f0ad31623), tomada el 24/12/2026.

> 🛠️ Guía ejecutable Siryaxis v1.2. Estado: planificado; ninguna tarea de programación se declara terminada. Fuente: [PRD y arquitectura](PRD.md). Modelo confirmado: Q50/mes por proveedor activo, clientes gratis, sin comisión obligatoria.

## 1. Auditoría y decisiones

El PRD cubre producto, geografía, contratación y seguridad. Faltaba concretar repositorio, arquitectura de código, permisos, membresías, contratos de API, dependencias, pruebas y despliegue. Este plan amplía esas áreas y tiene precedencia en el orden de implementación. No sustituye entrevistas, validación fiscal/legal ni prueba técnica del stack.

MVP: web pública, panel admin, app única Flutter con modos cliente y proveedor; registro, verificación, membresía, directorio, solicitud, cotización, contratación, comunicación básica, reseña y soporte. Fuera de MVP: custodia de pagos de trabajos, comisiones, IA, multiempresa avanzada, idiomas adicionales, microservicios y mapas de seguimiento en tiempo real. El cobro de membresías sí es P0, distinto del pago por el trabajo.

Priorizar Android; iOS después de validar el flujo en Android y disponer de macOS/Xcode o CI macOS. Desarrollar una sección vertical funcional antes de completar todas las pantallas. Web y admin comparten Next.js al inicio, con rutas y permisos separados.

## 2. Stack tecnológico seleccionado — decisión v1.1

| Capa | Elección | Motivo |
| --- | --- | --- |
| Backend | Node.js 24 LTS + NestJS + TypeScript | Módulos, DTO, validación, OpenAPI |
| Persistencia | PostgreSQL + PostGIS | Integridad, búsqueda geográfica |
| Acceso a datos | TypeORM + migraciones SQL revisadas | Transacciones y tipos espaciales; validar en spike |
| Web/admin | Next.js App Router + TypeScript + Tailwind CSS | SEO y UI responsive |
| Mobile | Flutter estable + Dart | Android/iOS desde una base |
| Estado mobile | Riverpod + go_router + Dio | Estado, navegación, HTTP |
| Arquitectura mobile | Features + vistas/viewmodels + repositorios | Separación de lógica y UI |
| Auth | Firebase Authentication | Identidad gestionada; validar SMS +502 y costo |
| Push | FCM y APNs | Notificaciones por dispositivo |
| Archivos | Google Cloud Storage privado + URL firmada | Acceso temporal y almacenamiento privado |
| Contrato | OpenAPI + clientes generados | Consistencia entre Dart y TypeScript |
| Pruebas | Jest/Supertest, Playwright, flutter_test | Backend, web y mobile |
| Infra local | Docker Compose + pnpm + Git | Entorno reproducible |
| CI/CD | GitHub Actions | Calidad y despliegue controlado |
| Monitoreo | Cloud Logging, Sentry y alertas | Diagnóstico sin datos sensibles |
| Pagos membresía | Recurrente web; Google Play Billing y StoreKit cuando aplique | Conciliación y portabilidad |

No fijar versiones numéricas sin comprobar compatibilidad. En tarea T02 fijar Node LTS, versiones estables de Nest/Next/Flutter, PostgreSQL/PostGIS y dependencias en lockfiles, registrar matriz probada. No usar paquetes sin mantenimiento sin revisión. TypeORM es propuesta, no prueba de compatibilidad realizada. No Redis hasta justificarlo; outbox transaccional y worker inicial con PostgreSQL.

Referencias oficiales revisadas: [Flutter arquitectura](https://docs.flutter.dev/app-architecture/guide), [NestJS OpenAPI](https://docs.nestjs.com/openapi/introduction), [NestJS pruebas](https://docs.nestjs.com/fundamentals/testing), [Next.js producción](https://nextjs.org/docs/app/guides/production-checklist).

## 3. Arquitectura y repositorio

Monolito modular. Web y app consumen la misma API `/api/v1`; ninguna accede directamente a la base de datos. El servidor decide permisos, precios, verificación, elegibilidad y estados. Admin no es un superusuario de base de datos.

```txt
siryaxis/
  apps/
    api/src/modules/
      auth/ users/ geography/ catalog/
      providers/ verification/ subscriptions/
      search/ requests/ quotes/ bookings/
      messaging/ reviews/ support/
      notifications/ audit/
    web/app/
      (public)/ (customer)/ (provider)/ admin/
    mobile/lib/
      core/ features/ shared/
  packages/
    api-contract/
    web-client/
  infra/
    compose.yaml
    migrations/
    deployment/
  docs/
    adr/ api/ runbooks/
  .github/workflows/
  .env.example
  README.md
```

Monorepo Git, pnpm para apps TypeScript; Flutter con pub y lockfile propio. No intentar importar TypeScript desde Dart. Generar cliente Dart desde OpenAPI o mantener cliente probado por contrato. Backend: controllers → services → repositorios; límites entre módulos, DTO separados de entidades. Estrategia Git: main protegida, ramas feat/Txx, pull requests, CI obligatorio, commits pequeños. Dev, staging y prod aislados con credenciales diferentes.

Secuencia: app/web → HTTPS API → módulos de negocio → PostgreSQL/PostGIS, object storage, outbox → worker → push/correo. Integraciones de membresía reciben webhooks firmados o verifican recibos en servidor. Jobs reintentables, eventos únicos, auditoría.

## 4. Contratos y reglas de dominio

### Roles

| Acción | Visitante | Cliente | Proveedor | Operador | Admin |
| --- | --- | --- | --- | --- | --- |
| Directorio público | Sí | Sí | Sí | Sí | Sí |
| Crear solicitud | No | Propia | Solo modo cliente | No | No |
| Cotizar | No | No | Verificado y activo, cobertura válida | No | No |
| Aceptar cotización | No | Dueño | No | No | No |
| Ver dirección | No | Dueño | Solo asignado | Solo caso autorizado | Solo acceso justificado |
| Verificar proveedor | No | No | Solicitar | Permiso específico | Permiso específico |
| Gestionar membresía | No | No | Propia | Conciliar con permiso | Configurar con permiso |
| Moderar y auditar | No | No | No | Alcance asignado | Permiso específico |

Un usuario puede tener rol cliente y perfil proveedor. Separar autorización de recurso y rol, no confiar en la navegación del cliente. MFA obligatorio para operadores privilegiados; auditoría de accesos a evidencia. Estados de usuario activo/suspendido/eliminación pendiente.

### Membresía Q50

Modelo: Plan, Subscription, SubscriptionInvoice, BillingEvent, Entitlement. Precio en centavos 5000 GTQ, período mensual calendario, fechas UTC, visualización Guatemala. Guardar precio histórico, inicio/fin, origen, id externo, estado y cancelación al fin del período.

Estados: pendiente → activa → vencida/cancelada; renovación activa extiende vigencia; reembolso/revocación genera ajuste auditado. No reactivar por captura de pantalla ni respuesta del cliente; usar confirmación conciliada o evento verificado. Prueba promocional opcional con fin explícito.

Elegible para directorio y nuevas ofertas = cuenta activa AND verificación aprobada AND derecho vigente AND cobertura/servicio habilitados. Verificación y pago son independientes. Vencimiento bloquea nuevas ofertas y visibilidad; trabajos existentes, historial, soporte y renovación siguen accesibles. Avisos sugeridos 7 y 1 día antes del vencimiento, con preferencias. Si una oferta pendiente vence por membresía, impedir aceptarla y mostrar motivo; no cancelar contratación ya confirmada. Renovación automática solo con consentimiento, canal permitido y cancelación sencilla.

Distinguir cobro por funcionalidades digitales de pago por electricidad/plomería realizados fuera de la app. Revisar reglas de Apple/Google antes de diseñar checkout; la membresía puede requerir facturación de tienda, incluso si los trabajos son físicos. No asumir que redirigir a web o cobrar por transferencia dentro de la app esté permitido. Determinar canal, precio final, impuestos, conciliación, costos y disponibilidad GT antes de publicar. [Apple App Review](https://developer.apple.com/app-store/review/guidelines/) y [Google Play Payments](https://support.google.com/googleplay/android-developer/answer/9858738?hl=en).

### Solicitudes y contratación

Request: draft, published, quoting, assigned, cancelled, expired. Quote: submitted, accepted, rejected, expired, withdrawn. Booking: scheduled, in_progress, awaiting_confirmation, completed, cancelled, disputed. Cada transición tiene actor, fecha, razón y validación. Aceptación transaccional con bloqueo de solicitud y restricción única de Booking(requestId); cerrar otras ofertas. Cotización conserva total, rubros, condiciones, vigencia y versión. Cambios posteriores requieren acuerdo trazable. PIN de llegada de un solo uso y con intentos limitados.

### Tablas adicionales

UserRole, RolePermission, DeviceToken, ConsentRecord, ProviderProfile, ProviderService, Coverage, Verification, VerificationEvidence, Department, Municipality, Category, Service, Plan, Subscription, SubscriptionInvoice, BillingEvent, Entitlement, Request, RequestAttachment, Quote, QuoteItem, Booking, BookingTransition, ChangeOrder, PrivateAddress, Conversation, Message, Review, Report, Ticket, Notification, OutboxEvent, AuditEvent.

PK UUID, FK, unique, check constraints, createdAt/updatedAt; borrado lógico solo donde tenga sentido; eliminación/anonimización según política. Códigos oficiales como texto para conservar ceros; índice unique por código territorial, GiST para geometría, índices para cobertura/categoría, estados y fechas. Evitar N+1 y consultas sin paginación.

## 5. Orden de desarrollo — backlog ejecutable

Cada casilla es una tarea pendiente. No pasar al siguiente hito si no se cumplen sus pruebas críticas. Tareas de interfaz y API pueden avanzar juntas una vez acordado el contrato.

### Hito A — preparación y decisiones

- [ ] T01 — GPT-6.2 Sol · Medium | Standard — Validar alcance, piloto, categorías y 15 entrevistas por grupo. Entregable: requisitos P0 y prototipo de recorrido, decisiones de marca y permisos. Aceptación: recorrido cliente/proveedor/admin aprobado; incertidumbres documentadas.
- [ ] T02 — GPT-6 Luna · Low | Standard — Instalar VS Code, Git, Node LTS, pnpm, Docker, Flutter SDK, Android Studio/JDK y emulador. Ejecutar `git --version`, `node --version`, `pnpm --version`, `docker version`, `flutter doctor -v`. Entregable: README y versiones fijadas. Aceptación: herramientas operativas, emulador Android ejecuta app de ejemplo. iOS no bloquea Android.
- [x] T03 — GPT-6.2 Sol · Medium | Standard — Crear repo privado y estructura; inicializar NestJS, Next.js y Flutter, lint, format, .gitignore, .env.example, CI. Depende T02. Aceptación: tres aplicaciones compilan y CI pasa; no secretos en Git.
- [x] T04 — GPT-6.2 Sol · High | Standard — Docker Compose con PostgreSQL/PostGIS, migraciones, conexión API, /health/live y /health/ready, Swagger. Depende T03. Aceptación: arranque limpio, prueba espacial y transacción funcionan, migración reproducible. Registrar ADR sobre TypeORM y extensiones.
- [x] T05 — GPT-6.2 Sol · Medium | Standard — Prototipo UI y diseño: componentes, colores, estados vacíos/carga/error, navegación y accesibilidad. Depende T01; paralelo T02–T04. Aceptación: recorrido móvil/web validado sin usar datos sensibles.

### Hito B — identidad y catálogo

- [x] T06 — GPT-6.2 Astra · High | Standard — Auth: evaluar proveedor, teléfono/email y recuperación; backend valida tokens (issuer, audience, exp), roles, sesión, registro y aceptación de términos. Depende T04. Aceptación: login/logout, expiración, usuarios suspendidos bloqueados, endpoints privados devuelven 401/403.
- [x] T07 — GPT-6.2 Sol · Medium | Standard — Geografía: importar catálogo oficial de departamentos y municipios con fuente, versión y checksum; seed idempotente. Depende T04. Aceptación: códigos conservan ceros, ningún municipio huérfano, duplicados rechazados; GET /departments y /municipalities funcionan.
- [x] T08 — GPT-6.2 Sol · Medium | Standard — Catálogo: CRUD admin categorías/subcategorías, nivel de riesgo, activación; seed electricidad, plomería, limpieza y reparación. Depende T06/T07. Aceptación: solo operador autorizado edita, datos inactivos no se ofrecen.
- [x] T09 — GPT-6.2 Sol · Medium | Standard — UI base cliente/proveedor/admin: login, selector municipal, navegación por rol, pantalla catálogo. Depende T05–T08. Aceptación: mismo catálogo en web y Android; GPS opcional; errores manejados.

### Hito C — proveedores y monetización

- [x] T10 — GPT-6.2 Sol · High | Standard — Perfil, portafolio, cobertura múltiple, tarifas, horarios; carga de imágenes con tamaño/tipo limitados y URLs firmadas. Depende T06–T09. Aceptación: proveedor edita solo su perfil y puede cubrir municipios distintos del propio.
- [ ] T11 — GPT-6.2 Astra · High | Standard — Verificación: carga privada, bandeja admin, aprobación/rechazo motivado, revocación y expiración. Depende T10. Aceptación: documentos no públicos, acceso auditado, proveedor rechazado no aparece.
- [ ] T12 — GPT-6.2 Sol · High | Standard — Membresía: plan Q50, fechas, estados, vigencia, elegibilidad, cancelación y notificaciones de vencimiento. Depende T10/T11. Aceptación: pruebas de límite temporal, renovación, doble evento, proveedor vencido no aparece, trabajos previos conservados. Usar simulador de pagos solo en dev/staging.
- [ ] T13 — GPT-6.2 Astra · High | Standard — Validar canal de cobro real: proveedor comercial y políticas tiendas; implementar adaptador sandbox, webhook/recibo verificado, conciliación, reembolso, factura/comprobante según asesoría. Depende T12; decisión comercial puede comenzar en T01. Aceptación: pago válido activa una vez, falso/repetido no, monto/moneda correctos, cancelación y reembolso probados. Bloqueante para lanzamiento pagado.
- [ ] T14 — GPT-6.2 Sol · Medium | Standard — Búsqueda pública: filtros municipio/categoría, elegibilidad, paginación y perfil; SEO local, índice y sitemap. Depende T07–T12. Aceptación: resultados por cobertura, no residencia; vencidos ocultos; consultas sin resultados honestas.

### Hito D — recorrido principal

- [ ] T15 — GPT-6.2 Sol · High | Standard — Solicitudes: descripción, fotos, horario, municipio, dirección privada, publicación/cancelación; matching por categoría y cobertura. Depende T14. Aceptación: un tercero no ve solicitud privada ni dirección, solo elegibles reciben oportunidades.
- [ ] T16 — GPT-6.2 Sol · High | Standard — Cotizaciones: desglose, vigencia, moneda GTQ, retirada, comparación. Depende T15. Aceptación: no cotiza proveedor vencido ni ajeno a cobertura; total consistente; oferta expirada no aceptable.
- [ ] T17 — GPT-6.2 Astra · High | Standard — Contratación: aceptación atómica, cierre de otras ofertas, agenda, transiciones, PIN y cambios de precio. Depende T16. Aceptación: prueba concurrente de dos aceptaciones da exactamente una contratación; cada cambio auditado.
- [ ] T18 — GPT-6.2 Sol · High | Standard — Comunicación: conversación de contratación, notificaciones y reportes/bloqueo; outbox con reintentos. Depende T15–T17. Aceptación: solo participantes autorizados leen mensajes, no duplicados al reintentar; bloqueo no impide soporte.
- [ ] T19 — GPT-6.2 Sol · Medium | Standard — Reseñas, historial, tickets/disputas, moderación. Depende T17/T18. Aceptación: solo trabajos completados admiten reseñas únicas; soporte puede resolver con trazabilidad.

### Hito E — calidad y lanzamiento

- [ ] T20 — GPT-6.2 Sol · Medium | Standard — Completar pantallas mobile/web, agenda, estados de membresía y renovaciones, administración operativa. Depende T09–T19. Aceptación: E2E cliente y proveedor en Android y web, panel permite operar sin SQL manual.
- [ ] T21 — GPT-6.2 Astra · High | Standard — Seguridad y privacidad: revisión de amenazas, IDOR, rate limits, XSS/CSRF donde aplique, secretos, archivos, borrado de cuenta, auditoría. Depende T06–T20; controles desde el inicio. Aceptación: no vulnerabilidades críticas/altas abiertas; prueba de aislamiento y eliminación.
- [ ] T22 — GPT-6.2 Sol · High | Standard — Pruebas de carga, red lenta, accesibilidad, observabilidad, backup/restore. Depende T20. Aceptación: objetivo p95 500 ms para búsqueda bajo carga piloto documentada; simulacro RPO/RTO conforme al PRD; alertas verificadas.
- [ ] T23 — GPT-6.2 Astra · High | Standard — Staging/prod: configurar dominios, TLS, DNS, DB gestionada, storage, secretos, CI/CD, migraciones y rollback. Depende T21/T22; preparar staging desde T04. Aceptación: despliegue reproducible, rollback ensayado, datos de prueba aislados.
- [ ] T24 — GPT-6.2 Sol · Medium | Standard — Publicación Android/iOS: ficha, privacidad, eliminación, permisos, cuentas de revisión, firma, pruebas internas, políticas de cobro. Depende T13/T20–T23. Aceptación: aprobación de tienda correspondiente antes del lanzamiento; no afirmar que aprobarán.
- [ ] T25 — GPT-6.2 Sol · Medium | Standard — Piloto: captar proveedores, validar identidad, soporte, medir conversión y satisfacción. Depende T23 y T24 para distribución en tiendas. Aceptación: sin incidentes críticos abiertos; objetivos del PRD revisados con datos.

### Hito F — después del MVP

- [ ] T26 — GPT-6.2 Sol · Medium | Standard — Evaluar expansión por municipio, optimización de SEO, favoritos, modo offline avanzado, empresas, idiomas y WhatsApp con consentimiento.
- [ ] T27 — GPT-6.2 Astra · Medium | Standard — Evaluar pagos de trabajos, comisión opcional, IA y nueva infraestructura solo si métricas justifican inversión.

Dependencia crítica: T02 → T03 → T04 → T06/T07 → T08/T09 → T10 → T11/T12 → T14 → T15 → T16 → T17 → T18/T19 → T20 → T21/T22 → T23 → T24/T25. T13 es rama obligatoria antes de cobro real. La validación del mercado y la captación pueden correr en paralelo.

## 6. API mínima versionada

| Endpoint | Permiso / comportamiento |
| --- | --- |
| `GET /api/v1/departments` | Público |
| `GET /api/v1/municipalities?departmentId=` | Público |
| `GET /api/v1/services` | Público |
| `GET /api/v1/me` | Autenticado |
| `PUT /api/v1/me/provider` | Propietario |
| `POST /api/v1/me/verifications` | Proveedor |
| `POST /api/v1/admin/verifications/:id/decision` | Operador autorizado |
| `GET /api/v1/providers?municipalityId=&serviceId=` | Público, elegibles |
| `GET /api/v1/me/subscription` | Proveedor |
| `POST /api/v1/subscriptions/checkout` | Proveedor, canal permitido |
| `POST /api/v1/billing/events/:channel` | Firma o verificación servidor |
| `POST /api/v1/requests` | Cliente |
| `POST /api/v1/requests/:id/quotes` | Proveedor elegible |
| `POST /api/v1/quotes/:id/accept` | Dueño de solicitud, idempotente |
| `POST /api/v1/bookings/:id/transitions` | Participante autorizado |
| `POST /api/v1/bookings/:id/messages` | Participante |
| `POST /api/v1/bookings/:id/reviews` | Participante habilitado |
| `POST /api/v1/reports` | Autenticado |

DTO validados, errores `{code,message,requestId}`, paginación con límite máximo, documentación de ejemplos y permisos, nunca IDs secretos como autorización. API no devuelve DPI ni coordenadas privadas en perfil público.

## 7. Criterios globales y matriz de pruebas

| Caso | Resultado esperado |
| --- | --- |
| Usuario sin sesión llama endpoint privado | 401 |
| Cliente intenta editar otro perfil | 403/404 según política |
| Proveedor no verificado pero pagado | No visible ni elegible |
| Verificado sin membresía | No visible ni nuevas ofertas |
| Pago repetido por webhook | Una extensión, una factura lógica |
| Vencimiento durante trabajo | Termina trabajo, no nuevas ofertas |
| Cotización caducada | No puede aceptarse |
| Doble aceptación concurrente | Una contratación |
| Dirección antes de contratar | No se revela |
| Reseña sin completar trabajo | Rechazada |
| Foto maliciosa o demasiado grande | Rechazada |
| Red caída durante solicitud | Reintento sin duplicar |
| Restaurar backup en staging | Verificado con evidencia |
| Moderador sin permiso a documentos | Acceso denegado y auditado |

Definition of Done por tarea: código revisado, migración probada si aplica, tests positivos y negativos pasan, OpenAPI actualizado, errores y logs adecuados, sin secretos, UI accesible si aplica, criterios demostrados en staging y evidencia enlazada en Notion. No marcar completado por generar código con IA.

## 8. Plan de ejecución personal

Si desarrolla una sola persona, limitar trabajo en curso a 1–2 tareas. Sprint 0: T01–T05; sprint 1: T06–T09; sprint 2: T10–T14; sprint 3: T15–T17; sprint 4: T18–T20; sprint 5: T21–T25. Son agrupaciones, no duraciones comprometidas. Estimar al cerrar T02 con disponibilidad real.

Primer objetivo demostrable: en entorno local, elegir un municipio, consultar catálogo y visualizar un proveedor de prueba que cumpla verificación y membresía simulada. Segundo: completar solicitud → cotización → contratación → reseña. Tercero: cobrar membresía real en canal permitido con conciliación.

Antes de empezar cada tarea: leer dependencias, definir prueba, abrir rama, implementar cambio pequeño, revisar diff y ejecutar CI. Registrar bloqueos, ADR y evidencia. Usar IA para asistir tareas acotadas, nunca entregar credenciales ni aceptar migraciones destructivas sin revisión.

## 9. Operación y costos

Separar presupuesto fijo de nube, dominio, almacenamiento, backups, observabilidad, cuentas de tiendas y soporte; variable de SMS, pagos, almacenamiento y verificación. Sin estimación de costo hasta cotizar proveedores. Punto de equilibrio = techo(costos fijos mensuales / contribución neta por membresía), donde contribución = Q50 menos impuestos incluidos, costos de cobro y costos variables atribuibles; si contribución no positiva no hay equilibrio por escala.

Métricas: MRR de membresías pagadas, renovaciones, churn, tasa de pago fallido, proveedores elegibles, solicitudes con cotización, tiempo de respuesta, servicios completados, reclamos y retención. No confundir registrados con suscriptores activos.

Runbooks: caída de API, base de datos, error de cobro, webhook duplicado, suspensión errónea, incidente de privacidad y restauración. Definir responsable y escalamiento antes de piloto.

## 10. Pendientes que bloquean decisiones finales

- [ ] Confirmar datos territoriales oficiales y categorías reguladas.
- [ ] Validar nombre comercial, dominio y competencia.
- [ ] Validar las elecciones ya definidas: Firebase Auth, Google Cloud y Recurrente; medir costos y compatibilidad en sandbox.
- [ ] Verificar reglas de membresía en tiendas y disponibilidad de cobro GT.
- [ ] Revisar facturación, impuestos, privacidad, términos y operación con asesoría local.
- [ ] Definir presupuesto, equipo y disponibilidad semanal.
- [ ] Fijar versiones exactas y validar compatibilidad en entorno local.

Estos puntos no impiden crear repositorio ni construir el prototipo. No se ha inspeccionado un repositorio existente ni ejecutado código, tests o despliegues. Stack seleccionado por decisión de diseño; puede modificarse con ADR si una prueba demuestra incompatibilidad o costo excesivo. Ampliación v1.1 a continuación.

## 11. Decisiones finales del stack e infraestructura

| Componente | Decisión |
| --- | --- |
| Runtime | Node.js 24 LTS, parche seguro vigente |
| API | NestJS + TypeScript + TypeORM + OpenAPI |
| Datos | PostgreSQL 17 + PostGIS; validar soporte en región elegida |
| Web/admin | Next.js App Router + Tailwind + TypeScript |
| Mobile | Flutter estable + Riverpod + go_router + Dio |
| Identidad | Firebase Auth, correo verificado y teléfono +502 para contratar/proveer; MFA administrativo mediante proveedor compatible |
| Producción | Google Cloud Run (API/web), Cloud SQL PostgreSQL, Cloud Storage, Secret Manager, Artifact Registry |
| Eventos | Outbox PostgreSQL + Cloud Tasks/Cloud Run worker; scheduler para conciliación |
| Seguridad | IAM mínimo privilegio, Workload Identity Federation para CI, Cloud Armor cuando exista balanceador compatible y riesgo lo justifique |
| Observabilidad | Cloud Logging/Monitoring + Sentry sin PII |
| Membresía | Recurrente para web, Google Play Billing / StoreKit 2 cuando obligatorio; adaptadores y entitlement único |
| Pruebas | Jest/Supertest, Playwright, flutter_test, k6, OWASP ZAP en staging |
| Desarrollo | GitHub privado, GitHub Actions, Docker Compose, pnpm, VS Code |

Google Cloud será el proveedor de infraestructura por coherencia con Firebase. Seleccionar región tras prueba de latencia desde Guatemala, residencia/transferencia de datos y costos. Cloud SQL puede generar costo fijo aunque Cloud Run escale a cero; cotizar antes de contratar. Limitar instancias, conexiones, CPU y almacenamiento; alertas de presupuesto no equivalen a un límite duro. Sin Kubernetes ni microservicios para MVP. Separar proyectos dev/staging/prod, buckets públicos de imágenes aprobadas y privados de evidencia, IAM por servicio, conexión segura a Cloud SQL, backups/PITR. No crear cuentas ni aprovisionar recursos hasta aprobación de gastos.

Node 24 elegido por madurez y soporte LTS. Fijar versiones de dependencias tras smoke test T02/T04 y revisar parches mensualmente. Fuentes: [Node releases](https://nodejs.org/en/about/previous-releases), [Cloud Run](https://docs.cloud.google.com/run/docs/overview/what-is-cloud-run), [NestJS](https://docs.nestjs.com/applications/architecture), [API Recurrente](https://docs.recurrente.com/).

## 12. Marco legal Guatemala — checklist de salida

> ⚖️ Documento de requisitos y borrador de políticas, no dictamen legal. Un abogado y contador guatemaltecos deben aprobar aplicabilidad, régimen tributario, contratos y tratamiento de datos antes del lanzamiento comercial. No es posible eliminar responsabilidad mediante una cláusula genérica.

### Marco y formalización

| Tema | Obligación a validar y control |
| --- | --- |
| Registro Mercantil / Código de Comercio Decreto 2-70 | Comparar sociedad de responsabilidad limitada, anónima, emprendimiento o comerciante individual según socios, responsabilidad, costos y límites; formalizar la opción con asesoría, patentes y cuenta empresarial separada |
| DIACO Decreto 6-2003 y reglamento | Precio final, identidad del comercio, publicidad veraz, derechos irrenunciables, reclamos, garantías y términos de adhesión; confirmar registro de contratos/libro de quejas y canal electrónico que procedan |
| Decreto 47-2008 | Reconocimiento de comunicaciones y contratación electrónica; conservar aceptación, versión de términos, fecha, actor, contenido y evidencia íntegra; validar requisitos por contrato |
| SAT IVA Decreto 27-92 e ISR Decreto 10-2012 | RTU/NIT, régimen aplicable, FEL, libros, declaraciones, retenciones, tratamiento de cobros de tiendas y pasarela; facturar membresías y distinguir factura del trabajo prestado por tercero |
| Privacidad | Constitución, normativa aplicable y derechos de usuarios; no asumir ausencia de obligaciones por falta de ley integral. Revisar transferencias internacionales, proveedores y manejo DPI |
| Decreto 26-2026 Ley Marco de Ciberseguridad | Según ficha del Congreso entra en vigor el 17 de diciembre de 2026. Revisar texto vigente, alcance y deberes aplicables, notificación y preservación de evidencias con abogado; no presumir que el marketplace es operador esencial |
| Propiedad intelectual | Buscar marca y dominio, revisar licencias de software, registrar marca cuando proceda; no usar marcas de terceros sin autorización |
| Trabajo y servicios regulados | Analizar relación real con proveedores independientes; no basta etiqueta contractual. Verificar acreditaciones, licencias y seguros por actividad/municipio. No habilitar categorías de alto riesgo sin controles |
| Pagos | No custodiar fondos de trabajos ni crear billetera; consultar obligaciones de intermediación financiera y prevención de lavado antes de implementar escrow o pagos a terceros |

Fuentes oficiales o institucionales: [Registro Mercantil](https://principal.registromercantil.gob.gt/inscripcion-de-empresa-mercantil/), [Congreso Decreto 6-2003](https://www.congreso.gob.gt/detalle_pdf/decretos/240), [DIACO quejas](https://diaco.gob.gt/tramite-de-queja), [Congreso Decreto 47-2008](https://www.congreso.gob.gt/detalle_pdf/decretos/13076), [RPSC](https://rpsc.gob.gt/leyes), [Congreso Decreto 26-2026](https://www.congreso.gob.gt/detalle_pdf/decretos/13714), [CEPAL IVA](https://plataformaurbana.cepal.org/es/instrumentos/financiamiento/impuesto-al-valor-agregado), [SAT verificador FEL](https://felpub.c.sat.gob.gt/verificador-web/publico/vistas/verificacionDte.jsf). Revalidar reformas y disposiciones FEL vigentes al publicar.

### Documentos que deben existir

- [ ] Términos generales cliente: alcance, edad mínima contractual propuesta 18, uso permitido, cotizaciones, contratación, cambios, responsabilidad según ley, reclamos, jurisdicción, cierre de cuenta.
- [ ] Acuerdo proveedor: identidad, credenciales, obligaciones tributarias propias, calidad y seguridad, presupuesto, garantía ofrecida, prohibiciones, suspensión y apelación.
- [ ] Política membresía: Q50 precio final objetivo, período, renovación opt-in, fecha/canal de cobro, cancelación, acceso hasta fecha pagada, reembolsos por duplicidad/error y demás derechos legales; no garantizar número de clientes o ingresos.
- [ ] Privacidad: responsable y contacto, finalidades, datos obligatorios/opcionales, destinatarios y transferencias, retención, derechos de acceso/corrección/eliminación, incidentes, menores, cookies y marketing.
- [ ] Política de contenido, reseñas, fraude, denuncias y comunidad; reportar, bloquear, moderar con apelación, prohibir suplantación, acoso, extorsión y discriminación.
- [ ] Política de cancelación/disputas: evidencia, plazos propuestos, canal DIACO y autoridades; no obligar a renunciar a derechos.
- [ ] Contratos con proveedores tecnológicos y personal; confidencialidad, tratamiento de datos, propiedad de código y accesos.

### Reglas de contratación

Plataforma presta el servicio digital de intermediación y debe cumplir sus obligaciones propias. El profesional es responsable de la ejecución según contrato y ley; no prometer inmunidad frente a daños. Mostrar identidad comercial y contacto de soporte; cotización y condiciones aceptadas; conservar versión de términos y recibos. Separar claramente verificación de identidad, acreditación técnica y reputación. Nada de publicidad engañosa, reseñas compradas o cargos ocultos. No presentar distintivo como garantía absoluta.

## 13. Trust & Safety — prevención de estafas

### Verificación por niveles

Cliente: correo/teléfono verificados antes de solicitar; verificación adicional solo por riesgo. Proveedor: mayoría de edad, contacto, revisión de identidad mediante DPI con consentimiento y fuente/método autorizado, revisión de correspondencia titular, referencias y credencial por categoría. Empresa: representación legal y datos registrales que procedan. No prometer acceso a RENAP ni automatizar consultas sin autorización. Evitar biometría propia en MVP; si se usa tercero, evaluar legalidad, exactitud, retención y consentimiento. No solicitar antecedentes indiscriminadamente; validar proporcionalidad y base jurídica.

Estados: pendiente, en revisión, aprobado, rechazado, expirado, revocado; badges separados. Verificación no se compra con membresía. Evitar recolectar documentos cuando basta confirmación del verificador. Publicar solo nombre comercial/alias legítimo, foto aprobada, municipio y nivel de verificación.

### Matriz antifraude

| Escenario | Prevención | Respuesta |
| --- | --- | --- |
| Identidad robada o perfiles duplicados | OTP, revisión documental proporcional, señales de duplicación, acceso limitado a evidencia | Revisión humana y suspensión temporal, apelación |
| Anticipos y desaparición | No anticipos a desconocidos como recomendación; cotización escrita, materiales y etapas; advertencia al solicitar depósito | Reporte, preservar evidencia, bloquear nuevas contrataciones, orientar a denuncia |
| Comprobante falso de membresía | Confirmación proveedor de pagos, conciliación, importe/moneda exactos, idempotencia | No activar por capturas, alerta finanzas |
| Robo de cuenta | Rate limit, sesión revocable, MFA privilegiado, alerta cambios sensibles | Revocar sesiones, recuperar identidad, investigar |
| Solicitud falsa o extorsión | Teléfono verificado, límites, dirección protegida, bloqueo/reporte | Suspender y proteger usuarios; canal autoridad si peligro |
| Reseñas falsas | Solo servicios completados, una por parte, moderación | Retirar abuso comprobado y apelación |
| Cambio de precio no autorizado | Desglose y aceptación versionada de cambios | Disputa, evidencia de precio inicial y cambios |
| Acoso o suplantación en visita | PIN de llegada, identidad visible, opción compartir cita sin seguimiento continuo | No continuar si no coincide; soporte y autoridades si riesgo |
| Link phishing o solicitud OTP | Advertencias, limitar links maliciosos, moderación con privacidad | Reporte y revocación de accesos |
| Abuso interno | Roles separados, MFA, doble aprobación de ajustes sensibles | Auditoría, revocación, investigación |

No permitir que moderadores accedan a todos los chats sin motivo; revisión solo por reporte/alerta legítima y auditoría. Señales de riesgo no equivalen a culpa; no bloquear permanentemente solo por dispositivo/IP compartidos. No vender datos ni crear listas públicas de presuntos estafadores. No afirmar que todas las transacciones están aseguradas.

### Seguridad de la visita y pagos de trabajos

Dirección exacta solo visible al proveedor asignado durante la contratación; fotos sin metadatos de ubicación cuando posible. Cliente verifica coincidencia del perfil, PIN de llegada, puede cancelar por seguridad. No compartir códigos OTP, tarjetas ni DPI por chat. Los trabajos se pagan directamente al proveedor conforme a cotización; recomendar evitar anticipos totales, usar pagos por etapas y obtener recibo. Si hay materiales, acordar monto y comprobante por escrito; plataforma no administra dinero del trabajo en MVP. Diferenciar incidentes físicos de reclamos comerciales; emergencia inmediata se atiende por autoridades, no por un ticket.

### Operación de incidentes

Reporte → ticket → clasificación → preservar evidencia mínima → limitar nuevas operaciones según riesgo → revisión humana de ambas partes → decisión motivada → notificación → apelación → cierre. P0 peligro físico o cuenta comprometida: prioridad máxima, instrucciones de seguridad y canal oficial; P1 fraude/pago: objetivo inicial respuesta en 1 día hábil; P2 comercial: 2 días hábiles. Son objetivos internos, no servicio 24/7 garantizado. Definir horario y escalamiento antes de publicar. Registro confidencial de casos, motivo, actor y acciones. No prometer recuperación de dinero de terceros.

## 14. Ciberseguridad y privacidad desde diseño

Referencias: [OWASP ASVS](https://owasp.org/projects/asvs/), [OWASP MASVS](https://mas.owasp.org/MASVS/), [OWASP API Security](https://owasp.org/www-project-api-security/). Objetivo ASVS nivel 2 para web/API según aplicabilidad y MASVS para móvil; no afirmar certificación.

- Autenticación: Firebase ID token validado server-side, sesiones web HttpOnly/Secure/SameSite, CSRF donde aplique, almacenamiento móvil seguro, revocación, MFA admin y sin cuentas compartidas. Teléfono por sí solo no prueba identidad; limitar OTP, CAPTCHA/App Check donde compatible y defensas anti abuso.
- Autorización: RBAC + ownership por recurso; negar por defecto; nunca aceptar roles, precio, vigencia ni estado de membresía desde cliente. Identificar autorización en cada endpoint.
- API: validación DTO estricta, consultas parametrizadas, rate limits por acción y cuenta, paginación, CORS por allowlist, headers seguros, protección XSS/CSRF/SSRF, errores sin stack/secretos.
- Datos: TLS, cifrado at rest y cifrado de campos sensibles con claves gestionadas; separar documentos privados y portafolio, URL firmada de corta vigencia, escaneo MIME/malware, limitar archivos, quitar EXIF; nunca guardar tarjetas o CVV.
- Pagos: checkout alojado, firma webhook si disponible o consulta API autenticada, protección replay, unique(eventId), transacción, conciliación y auditoría de ajustes; doble aprobación para devoluciones/activaciones manuales de riesgo. No loguear payloads sensibles.
- Infra: red y DB no expuestas públicamente, identidades de servicio individuales, Secret Manager, rotación, IAM mínimo, aislamiento ambientes, sin datos reales en dev; backups cifrados y prueba de restauración. Presupuesto y cuotas, protección DDoS según necesidad.
- Supply chain: PR obligatorio, CodeQL o alternativa SAST, Dependabot, secret scanning, auditoría de dependencias, imagen escaneada, SBOM, lockfiles y actualización de parches.
- Mobile: no claves de backend empaquetadas, no datos privados en notificaciones ni logs, storage seguro, validación del servidor aun si app manipulada; integridad del dispositivo como señal, no criterio único.
- Privacidad: inventario y finalidad por dato, acceso auditado, exportación/corrección/eliminación, consentimiento marketing separado, retención y borrado automatizado. Propuesta inicial: evidencias rechazadas 30 días después de finalizar apelación, revisión de evidencias aprobadas para eliminar originales innecesarios, logs operativos 90 días, copias 30 días; ajustar con abogado por plazos fiscales/contractuales y preservación legítima de incidentes. No usar documentos para entrenar IA.
- Incidentes: detectar, contener, revocar claves, preservar evidencia, determinar alcance, recuperar, notificar afectados/autoridades si corresponde y documentar aprendizaje. Responsable de seguridad y contacto de reporte. Prueba de restauración y simulacro antes del lanzamiento.

Entidades nuevas: RiskSignal, FraudCase, VerificationCheck, ConsentVersion, AccessAudit, Appeal, DataDeletionRequest, BillingReconciliation, SecurityIncident. Señales con acceso restringido y retención definida; nunca se exponen públicamente.

## 15. Rentabilidad de la membresía de Q50

Modelo: clientes gratuitos, proveedores Q50 mensuales, sin comisión sobre trabajos. Recurrente publica para cuentas comerciales 4.5% + Q2 por pago en línea con tarjeta. A Q50 equivale a Q4.25 por cobro (8.5% efectivo); confirmar contrato, impuestos sobre tarifa, retenciones, contracargos y conciliación. [Precios Recurrente](https://www.recurrente.com/precios).

| Concepto por proveedor/mes | Escenario ilustrativo |
| --- | --- |
| Precio final pagado | Q50.00 |
| Ingreso sin IVA si aplica régimen general 12% incluido | Q44.64 |
| Costo pasarela estimado | Q4.25 |
| Costos variables supuestos (soporte, SMS, fraude) | Q5.00 |
| Contribución antes de costos fijos e ISR | Q35.39 |

Costos fijos hipotéticos Q5,000/mes, no cotización. Punto de equilibrio = techo(5000 / 35.392857) = 142 proveedores de pago. Cálculo conserva decimales antes de redondear. No incluir crédito fiscal, retenciones, ISR, sueldo fundador ni inversión inicial salvo que se agreguen al presupuesto. No es utilidad neta ni pronóstico.

| Proveedores | Cobro mensual |
| ---: | ---: |
| 100 | Q5,000 |
| 250 | Q12,500 |
| 500 | Q25,000 |
| 1,000 | Q50,000 |
| 2,500 | Q125,000 |

El IVA 12% es referencia del régimen general; no aplicar automáticamente a todos. El contador debe definir régimen, facturación, tratamiento de comisiones e ISR y revisar transición al crecer. Si la membresía se vende mediante tienda con comisión ilustrativa del 15% sobre Q50, restar Q7.50 en lugar de Q4.25: contribución aproximada Q32.14, equilibrio 156 con los mismos supuestos; las bases e impuestos reales de tiendas pueden diferir. Apple Small Business 15% sujeto a elegibilidad/aprobación; Google Play publica 15% para suscripciones autorrenovables. [Apple Small Business](https://developer.apple.com/app-store/small-business-program/), [Google Play tarifas](https://support.google.com/googleplay/android-developer/answer/112622?hl=en-EN).

### Canal de lanzamiento rentable

1. Web responsive y PWA para validar cobro Recurrente y mercado local, sin depender de aprobación de tienda.
2. Android Flutter para mejorar retención y notificaciones; implementar Google Play Billing cuando el acceso digital lo requiera. iOS con StoreKit 2 conforme a reglas; no dirigir a pagos externos en app si está prohibido. El pago de trabajo físico es diferente del acceso a funcionalidades digitales. Mantener derecho de membresía sincronizado en servidor y evitar doble cobro.
3. No custodiar dinero de trabajos ni cobrar comisiones por ahora. Validar reglas antes de diseñar checkout y revisión de tiendas: [Apple Guidelines](https://developer.apple.com/app-store/review/guidelines/), [Google Payments](https://support.google.com/googleplay/android-developer/answer/9858738?hl=en), [Google suscripciones](https://support.google.com/googleplay/android-developer/answer/9900533).
4. Adquirir proveedores por municipio (ferreterías, centros técnicos y referidos), demostrar demanda real antes de cobrar masivamente; prueba de lanzamiento opcional de 30 días, con fecha final y sin renovación sorpresiva. No vender promesas de trabajos garantizados.
5. Retener con solicitudes relevantes, perfil, reputación, métricas de valor, soporte y recordatorios. Si no hay demanda local, limitar captación pagada en ese municipio.

### Indicadores de negocio y límites

MRR = suscriptores pagados × precio recurrente neto según criterio contable; distinguir cobros brutos de MRR neto. Churn mensual = bajas de inicio / suscriptores al inicio; CAC = gasto de adquisición atribuible / nuevos pagadores; LTV aproximado = contribución mensual / churn bajo condiciones estables; payback = CAC / contribución. Objetivos piloto propuestos: CAC recuperado en 3 meses, churn mensual inferior a 8%, tasa de renovación superior a 80%, margen de contribución positivo; ajustar a datos reales. Medir cohortes por municipio y categoría. No invertir agresivamente en campañas si no hay retención. Revisar semanalmente costos por OTP, soporte, verificación, infraestructura, fraude y cobro; mensual P&L, flujo de caja y reserva de impuestos. Escalar presupuesto solo con métricas y seguridad.

## 16. Integración con el backlog — puertas obligatorias

- [ ] T01-L — GPT-6.2 Sol · Medium | Standard — abogado y contador identifican obligaciones, revisan modelo y elaboran documentos. Entregable: matriz legal firmada antes de cobrar.
- [ ] T02-S — GPT-6.2 Astra · High | Standard — threat model STRIDE, inventario de datos, arquitectura de permisos y versión fija del stack; depende T01/T02, antes de T06.
- [ ] T06-S — GPT-6.2 Astra · High | Standard — pruebas auth, OTP abuso, revocación, roles y MFA admin.
- [ ] T11-F — GPT-6.2 Astra · High | Standard — verificación, revisión humana, acceso privado, retención y apelación.
- [ ] T13-P — GPT-6.2 Astra · High | Standard — sandbox Recurrente, canal de tienda permitido, reconciliación y FEL; probar pagos duplicados, falsos, cancelación, devoluciones y facturación.
- [ ] T15-F — GPT-6.2 Sol · High | Standard — reportar/bloquear, protección de dirección y solicitudes falsas.
- [ ] T17-F — GPT-6.2 Astra · High | Standard — PIN, precio versionado, disputas y alertas de fraude.
- [ ] T21-S — GPT-6.2 Astra · High | Standard — auditoría ASVS/MASVS, pruebas de autorización por recurso, análisis de dependencias, pruebas de penetración autorizadas en staging y simulacro de incidente.
- [ ] T23-S — GPT-6.2 Astra · High | Standard — respaldo y restauración, alertas de gasto, IAM y runbooks.
- [ ] T25-B — GPT-6.2 Sol · Medium | Standard — validar demanda, medir adquisición, contribución, renovación y reclamos; escalar solo si evidencia favorable.

Bloqueo de producción pagada: documentación legal y fiscal aprobada, flujo de cobro conforme a canal, no vulnerabilidades críticas/altas abiertas, verificación y soporte funcional, privacidad y borrado, backup restaurable, presupuesto y conciliación probados. Estas diez subtareas complementan las 27 existentes; ninguna está completada.

Fecha de revisión de fuentes y decisiones: 6 de diciembre de 2026. Los costos son supuestos explícitos salvo tarifa publicada; no se han contratado servicios ni validado integración real.

## 17. Incorporación de Codex y control de cambios — v1.2

Aplicar obligatoriamente la guía [02 — Inicio local, instrucciones para Codex y estándares Git](INICIO_LOCAL.md) desde T02. Incluye checklist de preflight, AGENTS.md, buenas prácticas, seguridad, pruebas, documentación versionada y convención `CODEX | tipo(ámbito): descripción [Txx]`. Un commit por cambio lógico y push de rama autorizada tras revisión; no fusionar main sin autorización. El nombre oficial del producto es Siryaxis; repositorio sugerido siryaxis. No se ha validado disponibilidad de marca ni creado repositorio. El resto de requisitos y modelo de membresía permanecen sin cambios.

## Avance T03 — Bootstrap publicado

- Agente Codex, GPT-6.2 Sol (Medium recomendado). Por decisión del propietario, el repositorio se mantiene público. DEV, QA y main (PRD) apuntan a [2693021](https://github.com/SB-fmayen/Siryaxis-/commit/2693021b633f917b884cf7f3430ec64057711014). Promoción por avance rápido DEV → QA → main; las tres referencias remotas se verificaron el 20/12/2026.
- NestJS, Next.js y Flutter inicializados con AGENTS.md, documentación, lockfiles y CI. En un clon limpio pasaron formato, lint, tipado, dos pruebas de API, prueba Flutter y las tres compilaciones. El APK abrió en Android 17. Actionlint pasó y Gitleaks no detectó secretos.
- T03 validado el 20/12/2026. [CI #2](https://github.com/SB-fmayen/Siryaxis-/actions/runs/47709314907) para c92d32b y [CI #3](https://github.com/SB-fmayen/Siryaxis-/actions/runs/50687202384) para el commit documental 2693021 en DEV finalizaron correctamente. JavaScript (formato, lint, tipado, pruebas, compilaciones y auditoría alta/crítica), Android (formato, análisis, pruebas y APK) y Gitleaks correctos. Los cinco avisos moderados y uno bajo de la auditoría previa quedan registrados. Se revisaron metadatos de licencia de 730 paquetes/versiones instalados; seguimiento de obligaciones de redistribución de sharp y del grafo Flutter antes de publicar artefactos. Evidencia en docs/PROGRESS.md.
- Próxima tarea T04 — PostgreSQL/PostGIS, migraciones, health y OpenAPI. Modelo recomendado GPT-6.2 Sol / High / Standard.

## Avance T04 — Persistencia local validada (20/12/2026)

- Codex, GPT-6.2 Sol (High recomendado). PostgreSQL 17.12, PostGIS 3.7.0, TypeORM 1.1.4, pg 8.23.1 y Swagger 12.1.3. Imagen Docker fijada por digest, dos credenciales locales aleatorias, cuenta de API con privilegios limitados y migraciones explícitas. ADR 0002 y contrato OpenAPI versionados.
- Arranque desde volumen vacío y migración reproducible. Siete pruebas API y tres de integración: consulta espacial positiva/negativa, reversión de transacción, rechazo de DDL con usuario de API, migración idempotente, Swagger solo en desarrollo. Prueba HTTP real: liveness 200 y readiness 503 al detener PostgreSQL; readiness volvió a 200 tras reiniciarlo sin reiniciar API.
- Formato, lint, tipado, pruebas, compilaciones, auditoría de dependencias (sin altas/críticas; 1 baja y 5 moderadas) y Gitleaks correctos. [CI #6](https://github.com/SB-fmayen/Siryaxis-/actions/runs/50690176976) completada con éxito, incluyendo la integración PostgreSQL/PostGIS y Android.
- [Commit eae3c2a](https://github.com/SB-fmayen/Siryaxis-/commit/eae3c2a448561c89416de62689124fad76782622), promovido por avance rápido DEV → QA → main y SHA verificado en las tres ramas remotas. La bitácora técnica está en docs/PROGRESS.md. Estado T04 validado.
- Próxima tarea T05 — prototipo UI y diseño. Modelo recomendado GPT-6.2 Sol / Medium / Standard.

## Avance T05 — Prototipo web y móvil validado

- Codex, GPT-6.2 Sol (Medium recomendado). Prototipo local con selector municipal manual, categorías, búsqueda y cobertura, perfiles ficticios elegibles, borrador de solicitud en memoria, modo proveedor con verificación y membresía Q50/mes independientes. Estados vacíos, carga, error y reintento. Colores, componentes reutilizables, accesibilidad básica y fotografía ilustrativa sintética documentados en docs/ui/PROTOTYPE.md. Sin dependencias nuevas ni datos sensibles.
- Chrome headless: recorrido web validado a 1366×900 y 390×844 sin desbordamiento horizontal; capturas revisadas. Flutter: análisis, pruebas de cobertura y recorrido a 390×844 incluido error/reintento y APK correctos. APK instalado y pantalla inspeccionada en emulador Android. Se corrigió un desbordamiento de cabecera detectado en prueba móvil.
- [CI #9](https://github.com/SB-fmayen/Siryaxis-/actions/runs/50696265625) completada con éxito (JavaScript, integración PostgreSQL/PostGIS, Android y secretos). Auditoría con 1 aviso bajo y 5 moderados, sin altas/críticas. Ambos lockfiles conservados.
- [Commit 1c69e56](https://github.com/SB-fmayen/Siryaxis-/commit/1c69e562906ebbe8a24c529c4481ad7eab80b238) promovido por avance rápido DEV → QA → main; mismo SHA remoto confirmado. Estado T05 validado técnicamente. Queda pendiente revisión comercial y de marca de T01, así como pruebas completas de accesibilidad y con usuarios conforme al plan.
- Próxima tarea T06 — autenticación, sesiones y roles. Modelo recomendado GPT-6.2 Astra / High / Standard. Revisión humana para decisiones críticas de seguridad.

## Preparación de T06 — revisión inicial T02-S

Base revisada: commit `1c69e56` de T05. T02-S es el prerrequisito de seguridad previo a T06. Codex, GPT-6.2 Astra, preparó en el espacio de trabajo local `docs/security/T02-S.md` con inventario de datos, versiones, límites de confianza, matriz de permisos y modelo STRIDE. T01 sigue pendiente en el plan.

Para revisión del propietario: piloto de identidad en Firebase Auth Emulator, permisos locales en la API, cookie web de 24 horas y cierre de sesión que revoca el acceso en todos los dispositivos. Ningún alta pública concede privilegios de operador o administrador. Actualización del 21 de diciembre de 2026. Siriaco aprobó estas condiciones para el piloto local. La asignación de privilegios sigue deshabilitada hasta designar a sus responsables. T01 conserva sus pendientes de validación comercial.

## T06 — Cierre del piloto local · 21 de diciembre de 2026

Se validaron el alta exclusiva de clientes con términos demo-v1, correo y teléfono +502 simulados, recuperación de contraseña, sesión web de 24 horas y cierre global. Las pruebas comprobaron alta concurrente, código incorrecto, expiración, bloqueo de cuentas suspendidas y respuestas 401/403. Chrome verificó alta, recarga con sesión activa, cierre global y nuevo ingreso.

El [commit 0b7f059](https://github.com/SB-fmayen/Siryaxis-/commit/0b7f059cc8f8781eb7ceafc1e0a62f4051f97eee) se promovió por avance rápido. Se verificó el mismo SHA en las tres ramas. Pasaron JavaScript, Android y el escaneo de secretos en [DEV #12](https://github.com/SB-fmayen/Siryaxis-/actions/runs/50965475859), [QA #13](https://github.com/SB-fmayen/Siryaxis-/actions/runs/50966539882) y [main #14](https://github.com/SB-fmayen/Siryaxis-/actions/runs/50976594594).

La auditoría de dependencias registró un aviso bajo y cuatro moderados. T06-S sigue abierta por los controles de abuso de OTP del proveedor y MFA administrativo. La asignación de privilegios permanece deshabilitada. El piloto utiliza datos sintéticos y simula la entrega de SMS. El detalle reproducible está en `docs/PROGRESS.md` y `docs/LOCAL_SETUP.md`.

La siguiente tarea independiente es T07, catálogo oficial de departamentos y municipios. El modelo recomendado es GPT-6.2 Sol / Medium / Standard.

## T07 — Cierre del catálogo territorial

Se importaron 22 departamentos y 340 municipios desde el [diccionario oficial del INE](https://datos.ine.gob.gt/dataset/proyecciones-de-poblacion-2015-2030/resource/7b47c92a-9f87-4df2-baea-079dd08a40ec) versión 2023-10-05, bajo licencia ODC-By. Los códigos se conservan como cadenas con sus ceros iniciales. El catálogo utiliza la codificación de esta fuente (Amatitlán 0135, Villa Nueva 0136); otras publicaciones del INE emplean códigos distintos. Fuente, atribución y hashes SHA-256 registrados en `docs/geography/INE.md`.

Migración transaccional, seed idempotente, claves primarias y foráneas, índice departamental y permisos SQL de lectura para API. Consultas públicas GET /api/v1/departments y /api/v1/municipalities, filtro departmentCode y OpenAPI 1.2. Pruebas locales de formato, lint, tipado, compilación, 9 pruebas API, 2 web, 5 de integración PostgreSQL y regresión de identidad aprobadas. Duplicados, municipios huérfanos, filtros inválidos y escrituras de la cuenta API rechazados. Auditoría de dependencias: 1 aviso bajo y 4 moderados. Sin dependencias nuevas.

El [commit 4cce7c7](https://github.com/SB-fmayen/Siryaxis-/commit/4cce7c723f0aa4a79000d319b777b62a98d6f493) se promovió por avance rápido. JavaScript, Android y escaneo de secretos aprobados en [DEV #15](https://github.com/SB-fmayen/Siryaxis-/actions/runs/50988221784), [QA #16](https://github.com/SB-fmayen/Siryaxis-/actions/runs/51093788103) y [main #17](https://github.com/SB-fmayen/Siryaxis-/actions/runs/51095050547). Las tres ramas tienen el mismo SHA y el árbol local está limpio en DEV.

Siguiente: T06-S (GPT-6.2 Astra / High / Standard), revisar controles OTP y MFA/roles de administración. T08 necesita edición por operador autorizado, sujeta a revisión de seguridad y designación de responsables. T01, los pendientes de T02 y la revisión completa de T02-S siguen abiertos.

## T06-S — Pruebas de segundo factor y permisos del piloto

Con Firebase Auth Emulator se enroló un segundo factor SMS simulado en una identidad ficticia. Se verificó que la contraseña deja pendiente el desafío, que un código incorrecto devuelve 400 y que el SDK reconoce al mismo sujeto con segundo factor en el ID token y en la cookie web tras el ingreso correcto. La cuenta de API en PostgreSQL carece de permisos para insertar o modificar el rol y para modificar el estado. Pasó la regresión de suspensión y revocación global.

El [commit 63dc174](https://github.com/SB-fmayen/Siryaxis-/commit/63dc1743d660af0499b1c8b1810d114cf0fd9a87) contiene pruebas y evidencia. Se verificó el mismo SHA en las tres ramas y CI aprobó en [DEV #18](https://github.com/SB-fmayen/Siryaxis-/actions/runs/51098856784), [QA #19](https://github.com/SB-fmayen/Siryaxis-/actions/runs/51100876375) y [main #20](https://github.com/SB-fmayen/Siryaxis-/actions/runs/51102037991).

T06-S sigue abierta. Por indicación de Siriaco, el **Administrador del proyecto Siryaxis** aprueba las altas y bajas de operadores del catálogo de servicios. El piloto ya comprueba el permiso de edición en el servidor con cuenta activa, sesión vigente y segundo factor SMS simulado. Se verificó acceso 204 con token y cookie, y denegación tras suspender la cuenta o retirar el permiso. T08 debe aplicar el mismo control a las rutas que modifiquen el catálogo. T06-S conserva pendiente la validación de controles antiabuso de OTP del proveedor en un entorno autorizado. El emulador no reproduce las cuotas de producción. [Límites del emulador](https://firebase.google.com/docs/emulator-suite/connect_auth#rate_limiting_anti-abuse).

## T06-S — Autorización del operador del catálogo

El [commit 51118d6](https://github.com/SB-fmayen/Siryaxis-/commit/51118d60d6ffa6e386c46528a643f9acae74ea86) incorpora el control de NestJS y la consulta de permiso en OpenAPI 1.3. La migración deja el permiso desactivado por defecto. La prueba local solo lo concedió a una cuenta sintética, eliminada al terminar. El mismo SHA se verificó en las tres ramas y pasó CI en [DEV](https://github.com/SB-fmayen/Siryaxis-/actions/runs/51171298942), [QA](https://github.com/SB-fmayen/Siryaxis-/actions/runs/51172287375) y [main](https://github.com/SB-fmayen/Siryaxis-/actions/runs/51173340551). Para T08 corresponde aplicar este control a cada operación de escritura. Modelo recomendado: GPT-6.2 Sol / Medium / Standard.

## Firebase real — Información proporcionada por Siriaco

Nombre: Siryaxis. Project ID: siryaxis. Plan Blaze (pago por uso). Entorno aún sin especificar. Correo y contraseña, teléfono y Google habilitados según el propietario. Cuota indicada: 1 000 SMS al día. MFA administrativo y registro de apps web, Android e iOS pendientes.

Decisión de Siriaco: continuar T08 con Firebase Emulator (demo-siryaxis) y revisar costos y seguridad antes de conectar el proyecto real. Las características y la cuota informadas están pendientes de comprobación de configuración y condiciones aplicables. T06-S mantiene pendiente la validación antiabuso del proveedor.

## T08 — Cierre del catálogo de servicios

Cuatro categorías y trece subcategorías iniciales, UUID, slug, nivel de riesgo y estado, migración y consulta pública en OpenAPI 1.4. Electricidad y los servicios de alto riesgo se mantienen inactivos conforme al PRD y pendientes de validación de controles. La clasificación es preliminar.

Todas las rutas administrativas usan el guard con MFA y una cuenta activa con permiso vigente. Cada escritura comprueba de nuevo el permiso dentro de la transacción y registra el actor, acción y recurso. La baja es lógica. Se comprobaron CRUD, duplicados, recurso ajeno a categoría, CSRF, ausencia de permiso/MFA, suspensión, revocación, exclusión pública de inactivos y ocho eventos de auditoría por ocho escrituras exitosas. Pasaron formato, lint, tipado, compilaciones, pruebas API/web, PostgreSQL y Firebase Emulator. Auditoría de dependencias: un aviso bajo y cuatro moderados. Sin dependencias nuevas.

[Commit 136aade](https://github.com/SB-fmayen/Siryaxis-/commit/136aade546246bc9a7d6ad6b6dd41d96a468731a) verificado en DEV, QA y main. La [CI DEV](https://github.com/SB-fmayen/Siryaxis-/actions/runs/51177369504) se recuperó tras un HTTP 429 al descargar Kotlin desde Maven Central; el reintento de Android y los otros trabajos aprobaron. [CI QA](https://github.com/SB-fmayen/Siryaxis-/actions/runs/51178913475) y [CI main](https://github.com/SB-fmayen/Siryaxis-/actions/runs/51179880642) exitosas. Próxima tarea T09, GPT-6.2 Sol / Medium / Standard. Firebase real continúa pendiente de revisión antes de conexión.

## Fase de prototipo local — Decisión de Siriaco desde T09

Continuar el prototipo funcional en ambiente de pruebas local, con datos sintéticos, PostgreSQL local y Firebase Emulator. La validación automatizada utiliza DEV y QA; main (PRD) permanece congelada hasta autorización expresa. Tampoco se conectará Firebase real ni se ejecutarán operaciones de producción. El objetivo es completar los recorridos web y Android del prototipo y probarlos antes de evaluar un entorno real.

## T09 — Interfaces conectadas al piloto local

Web Next.js y Android Flutter consultan los 22 departamentos, 340 municipios y las tres categorías actualmente activas de la misma API. Selector manual por departamento/municipio, estados de error/carga, acceso local por cliente, navegación base de proveedor y consulta administrativa con permiso y MFA. Los perfiles y borradores siguen siendo ejemplos hasta T10 y tareas de solicitudes.

Chrome y Android real en emulador comprobaron catálogo, alta/ingreso de cliente, segundo factor de operador, consulta administrativa, pérdida de acceso al revocar permiso y cierre global. Se corrigió desbordamiento web móvil. Análisis Flutter y APK local correctos; el ejecutable flutter_tester.exe local fue bloqueado por política de Windows, mantenida sin modificaciones. Las pruebas Flutter corrieron con éxito en CI Linux.

[Commit dc96d51](https://github.com/SB-fmayen/Siryaxis-/commit/dc96d513532efcd48d49f9d9a82e790e1f5ba312) aprobado en [DEV](https://github.com/SB-fmayen/Siryaxis-/actions/runs/51205289848) y [QA](https://github.com/SB-fmayen/Siryaxis-/actions/runs/51206336794), mismo SHA en ambas ramas. main (PRD) permanece en 136aade por decisión de Siriaco. No se conectó Firebase real ni se desplegó infraestructura. Servicios locales detenidos al completar las pruebas.

Siguiente: T10, perfil de proveedor, portafolio, cobertura, tarifas y horarios. GPT-6.2 Sol / High / Standard.

## T10 — Cierre del perfil y portafolio de proveedor

Se implementaron los formularios web y Android para un perfil borrador privado vinculado a la cuenta activa. El proveedor puede elegir servicios activos, municipio base, cobertura múltiple, tarifas y recargos de traslado en centavos GTQ, modalidad y horarios semanales. La API verifica propiedad, entradas y permisos dentro de transacciones. Portafolio de hasta seis imágenes JPEG/PNG/WebP, máximo 2 MiB de entrada, normalizadas a WebP sin metadatos y con enlaces firmados de cinco minutos que requieren la sesión del propietario. Almacenamiento PostgreSQL privado local según ADR 0003.

Pruebas locales: 9 API, 3 web, 5 PostgreSQL, 3 recorridos Firebase Emulator y 4 Flutter. Se verificaron propietarios separados, guardados idempotentes/concurrentes, municipios y servicios inválidos, duplicados, tarifas, horarios superpuestos y fotos falsas/grandes, caducidad y alteración de firma, revocación y acceso ajeno. Chrome confirmó cobertura fuera del municipio base, persistencia, subida y retirada. APK de Android confirmó guardado, selección nativa de imagen sintética y retirada. Compilaciones, análisis y escaneo de secretos aprobados. Lockfiles comprobados.

[Commit 851c4d3](https://github.com/SB-fmayen/Siryaxis-/commit/851c4d3020fece19fca298831d9899e8b2ccd6cd) promovido por avance rápido y verificado en [CI DEV](https://github.com/SB-fmayen/Siryaxis-/actions/runs/51264502631) y [CI QA](https://github.com/SB-fmayen/Siryaxis-/actions/runs/51374229109). La demora anterior por límite de revisión automática quedó resuelta. Las dos ramas apuntan al mismo SHA. main (PRD) permanece en 136aade. Firebase real sigue pendiente de revisión y los perfiles permanecen privados hasta las tareas de verificación y membresía.

Siguiente tarea T11 y su revisión T11-F — verificación privada, revisión administrativa y decisiones motivadas. Modelo recomendado GPT-6.2 Astra / High / Standard.

## T11 — Verificación en local y QA

Siriaco aprobó que el Administrador del proyecto Siryaxis autorice revisores con permiso independiente del catálogo y MFA simulado. Solo pueden tomar expedientes sintéticos ajenos y consultar la ficha mientras esté en revisión. La API registra lecturas y decisiones. El titular puede enviar la plantilla de prueba, consultar motivo y vigencia y volver a presentar tras rechazo, revocación o vencimiento.

Validación local aprobada en PostgreSQL y Firebase Emulator. Chrome completó envío y rechazo motivado con dos sesiones. El APK de depuración instalado en el emulador Android envió la ficha y la base confirmó el estado pendiente. Formato, lint, tipado, pruebas y compilaciones aprobados. La política de retención y apelación sigue en T11-F.

Seguimiento de T11: DEV publicado en `31fad56`, pendiente de completar CI y promoción a QA. main permanece en `136aade`.
