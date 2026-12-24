# Siryaxis | Proyecto nacional de servicios — PRD y arquitectura

> Copia del [PRD maestro en Notion](https://app.notion.com/p/42ecd10c457781469edfd8c99ad56291), tomada el 24/12/2026. Consulta el [plan técnico](../PLANS.md) para el orden de implementación.

> 🚀 Propuesta de producto v1.0 — documento maestro. Nombre oficial del proyecto: Siryaxis, elegido por su fundador Siriaco. Nombre comercial y dominio sujetos a disponibilidad y revisión de marca. Eslogan: Todo lo que necesitás, cerca de vos. Estado: diseño conceptual, pendiente de validación comercial y técnica.

## 1. Visión y oportunidad

Crear un marketplace guatemalteco de servicios locales que permita descubrir, comparar, cotizar, contratar y evaluar profesionales según su cobertura geográfica. Resolver la dificultad de encontrar trabajadores confiables y dar visibilidad a trabajadores independientes y pequeñas empresas. No se presupone que exista demanda demostrada: validar mediante entrevistas y piloto.

- Clientes: hogares, comercios, administradores de inmuebles y personas que necesitan reparaciones.
- Proveedores: técnicos independientes, empresas, cuadrillas y profesionales.
- Diferenciación propuesta: confianza verificable, cobertura municipal, precios transparentes, atención humana, bajo consumo de datos y accesibilidad.
- ver temas legales y temas de seguridad

## 2. Alcance territorial

Catálogo jerárquico país → departamento → municipio → localidad/zona opcional, con códigos oficiales por validar contra fuentes del INE y autoridades competentes. Un proveedor puede atender múltiples municipios, tener radio de cobertura, recargos de traslado y modalidad presencial/remota. No limitar búsqueda al domicilio del proveedor. Permitir ubicación manual sin GPS y mostrar resultados cercanos si no hay oferta local.

Piloto sugerido: Amatitlán, Villa Nueva y Ciudad de Guatemala; ampliar según densidad de oferta y demanda. Meta futura: cobertura nacional, incluidos municipios rurales.

Cada municipio tendrá página web indexable con categorías, proveedores disponibles, información local y fecha de actualización. No publicar páginas vacías como si tuvieran oferta.

## 3. Catálogo de servicios

| Categoría | Ejemplos | Prioridad |
| --- | --- | --- |
| Electricidad | Instalaciones, iluminación, diagnóstico, tableros | MVP |
| Plomería | Fugas, drenajes, grifería, bombas | MVP |
| Reparación | Electrodomésticos, refrigeración | MVP |
| Limpieza | Hogar, oficinas, limpieza profunda | MVP |
| Construcción | Albañilería, pintura, carpintería, herrería | MVP |
| Tecnología | Computadoras, redes, cámaras | Fase 2 |
| Automotriz | Mecánica, servicio a domicilio, asistencia | Fase 2 |
| Transporte | Fletes y mudanzas | Fase 2 |
| Jardinería | Mantenimiento y poda | Fase 2 |
| Servicios profesionales | Contabilidad y otros servicios sujetos a acreditación | Fase 3 |
| Servicios públicos | Directorio oficial de agua, electricidad y municipalidad | Fase 2 |

Los servicios públicos son informativos y separados de los prestadores privados. No simular afiliación a municipalidades ni empresas distribuidoras. No ofrecer intermediación de emergencias médicas, policiales o incendios; redirigir a canales oficiales verificados.

## 4. Aplicación móvil y página web

### Cliente

- Inicio: municipio actual, buscador por necesidad, categorías, profesionales cercanos, solicitudes activas.
- Búsqueda: filtros por disponibilidad, experiencia, cobertura, precio orientativo, calificación y verificación; ordenamiento explicable.
- Perfil: foto, descripción, portafolio, servicios, cobertura, horarios, reseñas verificadas y condiciones de garantía.
- Solicitud: categoría, descripción, fotos opcionales, fecha, ubicación aproximada y presupuesto opcional.
- Cotizaciones: monto en GTQ, mano de obra, materiales, traslado, impuestos cuando procedan, vigencia y condiciones.
- Contratación: aceptar una propuesta, chat, agenda, seguimiento, confirmación mediante PIN, recibo, reseña y soporte.
- Favoritos, historial, repetición de servicios, gestión de notificaciones y eliminación de cuenta.

### Proveedor

- Registro y verificación, categorías, portafolio, cobertura, horarios, disponibilidad, tarifas orientativas.
- Bandeja de oportunidades relevantes, cotización estructurada, gestión de agenda y estados del trabajo.
- Chat, comprobantes, historial, ingresos y métricas; solicitud de revisión de sanciones.
- Modo independiente o empresa con miembros y permisos.

### Web pública

Inicio, directorio por departamento/municipio, categorías, perfiles públicos, preguntas frecuentes, registro, soporte, términos y privacidad. Diseño responsive, SEO local, sitemap y URL estable como `/guatemala/amatitlan/electricistas`. No indexar direcciones privadas ni solicitudes.

### Administración

Gestión de usuarios, roles, categorías, geografía, verificación, moderación, tickets, fraude, disputas, auditoría, indicadores y configuración. Acceso de mínimo privilegio y MFA para administradores.

## 5. Flujos de negocio

### Contratación

1. Cliente selecciona municipio y servicio.
2. Registra necesidad y ventana de atención.
3. Sistema selecciona proveedores activos con cobertura y categoría compatibles.
4. Proveedores reciben aviso sin dirección exacta; envían cotización.
5. Cliente compara y acepta una sola oferta; las demás se cierran.
6. Se comparte la dirección solo con el proveedor contratado y durante el período necesario.
7. Proveedor confirma llegada y trabajo; cambios de precio requieren aprobación explícita.
8. Cliente confirma finalización, recibe comprobante y puede evaluar o abrir disputa.

Estados: borrador, publicada, cotizando, asignada, programada, en progreso, pendiente de confirmación, completada, cancelada, disputada. Registrar actor, fecha y motivo de cada transición.

### Verificación de proveedores

Registro → contacto verificado → revisión de identidad/empresa y credenciales aplicables → aprobación o rechazo motivado → revisión periódica. Identidad verificada no equivale a certificación técnica ni garantía de seguridad. Mostrar distintivos separados. Documentos privados con retención limitada.

### Cancelaciones y disputas

Mostrar política antes de aceptar. Registrar evidencias con acceso restringido, escuchar ambas partes, bloquear represalias y ofrecer apelación. Evitar cobros inesperados; no prometer reembolso sin reglas ni mecanismo de pago.

### Matching

Filtrar por categoría, cobertura, estado activo, disponibilidad y requisitos técnicos; priorizar coincidencia, distancia aproximada, confiabilidad y tiempo de respuesta. Dar oportunidades a nuevos proveedores; limitar spam y concentración. Patrocinios identificados y nunca ocultar resultados orgánicos.

## 6. Confianza y seguridad

- Verificación de teléfono y correo; identidad y credenciales según riesgo del servicio.
- Reseñas únicamente de contrataciones registradas, detección de abuso y derecho de respuesta.
- Reportar y bloquear usuarios, soporte humano, historial de incidencias y proceso de apelación.
- Seguridad para visitas: compartir detalles de cita con contacto de confianza por decisión del usuario, PIN de llegada, canal de reporte; no seguimiento continuo obligatorio.
- Nunca publicar DPI, dirección exacta, cuentas bancarias ni documentos de verificación.
- Para electricidad y trabajos de alto riesgo, exigir cualificación apropiada y advertir que emergencias deben atenderse por canales oficiales.
- Términos, privacidad, consentimiento, derechos de usuarios, política de eliminación, retención y respuesta a incidentes.
- Revisión jurídica guatemalteca previa al lanzamiento: protección al consumidor, obligaciones tributarias y facturación, tratamiento de datos, intermediación laboral/comercial, licencias y pagos. No asumir cumplimiento sin asesoría.

## 7. Diferenciadores para Guatemala

- Español claro, moneda quetzales, horarios locales y teléfonos +502.
- Android de bajo costo como prioridad de optimización, iOS y web responsive; imágenes comprimidas, caché, reintentos y borradores offline.
- Incorporación asistida para proveedores con baja alfabetización digital; navegación accesible, texto grande y lectores de pantalla.
- Traducciones a idiomas mayas priorizadas con comunidades y revisores nativos; no publicar traducciones críticas sin revisión.
- WhatsApp opcional mediante integración autorizada y consentimiento; mantener información contractual en la plataforma.
- IA futura: describir problemas por texto/voz, sugerir categoría y ayudar a cotizar; no diagnosticar riesgos eléctricos ni inventar precios o credenciales.
- Portal para empresas que administran varios inmuebles, solicitudes recurrentes, favoritos y mantenimiento preventivo.
- Directorio público independiente de entidades municipales y servicios básicos, con fuente y fecha de verificación.

## 8. Monetización y modelo de negocio

Modelo principal definido por el usuario: membresía fija de Q50 mensuales por proveedor para mantener activo su perfil y recibir solicitudes. Clientes sin costo. Comisión por contratación no incluida en el modelo base; queda como opción futura por evaluar. Se propone un período promocional de lanzamiento opcional para captar oferta.

### Proyección de ingresos por membresías

| Proveedores de pago | Ingreso mensual | Ingreso anual |
| --- | --- | --- |
| 50 | Q2,500 | Q30,000 |
| 100 | Q5,000 | Q60,000 |
| 250 | Q12,500 | Q150,000 |
| 500 | Q25,000 | Q300,000 |
| 1,000 | Q50,000 | Q600,000 |
| 2,500 | Q125,000 | Q1,500,000 |
| 5,000 | Q250,000 | Q3,000,000 |
| 10,000 | Q500,000 | Q6,000,000 |
| 25,000 | Q1,250,000 | Q15,000,000 |
| 50,000 | Q2,500,000 | Q30,000,000 |
| 100,000 | Q5,000,000 | Q60,000,000 |

Fórmula: proveedores de pago × Q50 por mes; ingreso anual = mensual × 12. Ingresos brutos con cantidad constante de suscriptores, sin impuestos, costos ni comisiones de cobro. No constituyen una previsión de demanda.

Reglas propuestas: estados de membresía pendiente, activa, vencida y cancelada; aviso antes del vencimiento, reactivación al pagar, ocultamiento de perfil y bloqueo de nuevas cotizaciones al vencer, sin impedir finalizar trabajos existentes o acceder a soporte. No cobrar por oportunidades falsas ni condicionar la verificación a pagar. Agregar entidades Subscription, SubscriptionInvoice y eventos de pago idempotentes; validar facturación y medios de cobro antes del lanzamiento.

Pagos MVP: efectivo o transferencia acordada entre las partes, registrando método sin custodiar fondos. Fase posterior: proveedor de pagos autorizado, conciliación, webhooks firmados, reembolsos y comprobantes; no almacenar tarjetas. No implementar custodia de fondos sin evaluación legal y operativa.

Unit economics: ingresos netos menos pasarela, soporte, promociones, fraude e infraestructura; medir CAC, LTV y margen por contratación.

## 9. Arquitectura propuesta

Decisión inicial sugerida: monolito modular antes de microservicios.

| Capa | Tecnología candidata | Responsabilidad |
| --- | --- | --- |
| App móvil | Flutter / Dart | Android e iOS |
| Web y admin | Next.js / TypeScript | SEO, portal y administración |
| Backend | NestJS / TypeScript | API REST y reglas de negocio |
| Datos | PostgreSQL + PostGIS | Transacciones y geografía |
| Archivos | Almacenamiento compatible S3 | Fotos y evidencias privadas |
| Identidad | OIDC / proveedor gestionado | Sesiones, MFA, recuperación |
| Notificaciones | FCM / APNs | Push con preferencias |
| Tareas | Cola gestionada o Redis cuando se justifique | Reintentos y trabajos asíncronos |
| Infraestructura | Contenedores, CI/CD, entornos dev/staging/prod | Despliegue y monitoreo |

Usar contratos OpenAPI, migraciones versionadas, repositorio Git, pruebas automatizadas y secretos gestionados. No fijar proveedor cloud sin comparar costos y latencia.

Flujo técnico: App/Web → API HTTPS → módulos identidad, catálogo, geografía, solicitudes, cotizaciones, contratación, chat, reputación y administración → PostgreSQL/almacenamiento/cola → notificaciones. Integraciones externas aisladas mediante adaptadores.

## 10. Modelo de datos

| Entidad | Campos principales / relaciones |
| --- | --- |
| User | id, role, phone, email, status, consentVersion |
| ProviderProfile | userId, businessId opcional, bio, verificationStatus |
| Department | id, officialCode, name |
| Municipality | id, departmentId, officialCode, name, geometry |
| Category / Service | id, parentId, name, riskLevel |
| ProviderService | providerId, serviceId, pricingMode |
| Coverage | providerId, municipalityId, radius, travelFee |
| Availability | providerId, start, end, timezone |
| Request | customerId, serviceId, municipalityId, status, details |
| Quote | requestId, providerId, totalMinorUnits, currency, expiresAt, status |
| QuoteItem | quoteId, description, quantity, unitPriceMinorUnits |
| Booking | requestId, acceptedQuoteId, schedule, status |
| AddressPrivate | bookingId, encryptedAddress, accessPolicy |
| Message / Attachment | conversationId, senderId, storageKey, timestamp |
| Review | bookingId, authorId, rating, comment, moderationStatus |
| Verification | providerId, checkType, status, privateEvidence |
| Payment / Refund | bookingId, externalId, amount, status |
| Dispute / Ticket | bookingId, reason, evidence, resolution |
| Notification / AuditEvent | recipientId / actorId, type, timestamp |

Restricciones: una cotización aceptada por solicitud; reseña única por autor y contratación; transiciones autorizadas; importes en centavos GTQ; claves externas únicas e idempotencia; índices por municipio, categoría y geografía. Horas en UTC y presentación America/Guatemala.

## 11. API inicial

| Método y ruta | Objetivo |
| --- | --- |
| `GET /departments` | Departamentos |
| `GET /municipalities?departmentId=` | Municipios |
| `GET /services` | Catálogo |
| `GET /providers?municipalityId=&serviceId=` | Búsqueda paginada |
| `POST /requests` | Crear solicitud |
| `POST /requests/:id/quotes` | Cotizar |
| `POST /quotes/:id/accept` | Aceptación atómica |
| `GET /bookings/:id` | Consultar contratación autorizada |
| `POST /bookings/:id/transitions` | Cambiar estado |
| `POST /bookings/:id/reviews` | Evaluar trabajo |
| `POST /reports` | Reportar abuso |
| `POST /webhooks/payments` | Integración futura |

Validar permisos por recurso en servidor, límites de peticiones, esquemas, códigos HTTP y claves de idempotencia. URLs de evidencias privadas temporales.

## 12. Requisitos no funcionales y pruebas

Objetivos iniciales propuestos: p95 de búsquedas API menor a 500 ms bajo carga piloto definida; disponibilidad mensual 99.5%; WCAG 2.2 AA como objetivo web; recuperación RPO 24 h/RTO 4 h inicialmente, con simulacros.

Seguridad: TLS, cifrado en reposo, RBAC, MFA administrativo, gestión de secretos, prevención de IDOR, protección contra abuso, escaneo de dependencias, logs sin PII y copias de seguridad.

Pruebas: unitarias, integración, contratos, end-to-end, carga, accesibilidad, conectividad deficiente, seguridad y restauración.

Criterios de aceptación críticos:

- Cliente encuentra proveedores que cubren su municipio aunque residan fuera.
- Sin cobertura se muestra estado vacío honesto y alternativa.
- Dos aceptaciones simultáneas no generan dos contrataciones.
- Proveedor no contratado no puede leer dirección exacta.
- Un usuario no puede consultar solicitudes ajenas.
- No se permiten reseñas sin servicio completado.
- Reintentar petición no duplica cotización, pago ni notificación.
- Cancelación y cambios de precio conservan trazabilidad.

## 13. Roadmap y backlog

Estimación orientativa, no compromiso; depende del equipo y presupuesto.

| Fase | Entregables | Duración indicativa |
| --- | --- | --- |
| 0 Descubrimiento | Entrevistas, análisis de competencia, marca, prototipo, requisitos legales | 2–3 semanas |
| 1 Base | Repositorios, CI/CD, autenticación, geografía, catálogo, diseño UX | 3–4 semanas |
| 2 MVP | Perfiles, búsqueda, solicitudes, cotización, contratación, admin | 6–8 semanas |
| 3 Piloto | Verificación, soporte, QA, instrumentación, lanzamiento limitado | 3–4 semanas |
| 4 Expansión | Chat mejorado, pagos, empresas, nuevas regiones e idiomas | Según resultados |

Backlog P0: catálogo oficial, registro, cobertura, búsqueda, solicitudes, cotizaciones, aceptación atómica, verificación, moderación, reseñas, auditoría, privacidad y soporte. P1: chat avanzado, favoritos, agenda, notificaciones, SEO local. P2: pagos, IA, fidelización, integración WhatsApp, portal empresarial.

Equipo mínimo sugerido: responsable de producto, desarrollo full stack/móvil, UX/UI, QA y responsable de operaciones/verificación; roles combinables al inicio.

## 14. Lanzamiento, marketing y métricas

Captar primero oferta: alianzas con ferreterías, centros de formación técnica, asociaciones locales y referidos; después demanda mediante SEO municipal, grupos comunitarios con permiso, campañas y acuerdos empresariales.

Métrica principal: servicios completados satisfactoriamente por municipio por semana. Secundarias: tasa de solicitudes con cotización, tiempo hasta primera cotización, conversión a contratación, cancelaciones, repetición, reclamos, proveedores activos y margen.

Metas piloto propuestas: 30 proveedores activos, 100 solicitudes válidas, 60% con cotización en 24 horas y al menos 30 trabajos completados. No son predicciones. Medir seguridad, satisfacción y cobertura antes de expandir.

Experimentos: directorio frente a solicitud de múltiples ofertas, onboarding asistido, tiempos de respuesta, precios y retención. Evitar incentivos que promuevan reseñas falsas.

## 15. Riesgos y decisiones pendientes

| Riesgo | Mitigación |
| --- | --- |
| Falta de oferta local | Piloto concentrado y captación previa |
| Fraude o trabajos inseguros | Verificación, moderación y soporte |
| Contratación fuera de plataforma | Valor real en historial, garantías acordadas y soporte; no medidas invasivas |
| Costos excesivos | Arquitectura simple, límites y medición |
| Brecha digital | Web ligera, soporte y localización |
| Conflictos por precio | Cotizaciones desglosadas y aprobación de cambios |
| Marca o dominio ocupado | Verificar disponibilidad y derechos antes de publicar |

Pendiente: entrevistas, análisis competitivo actual, presupuesto, equipo, verificación de catálogo territorial, proveedores de mapas/pagos, requisitos legales y disponibilidad de marca.

## 16. Primeros pasos

- [ ] Validar nombre y dominio.
- [ ] Entrevistar 15 clientes y 15 proveedores de los municipios piloto.
- [ ] Definir catálogo de servicios y datos oficiales de municipios.
- [ ] Diseñar prototipo navegable de cliente, proveedor y administrador.
- [ ] Validar privacidad, términos y modelo de verificación.
- [ ] Crear repositorios y esquema inicial de base de datos.
- [ ] Implementar recorrido completo solicitud → cotización → contratación → reseña.
- [ ] Reclutar oferta y ejecutar piloto medible.
- [ ] Revisar métricas, incidentes y feedback antes de escalar.

Este documento es una propuesta original de diseño, no una investigación de mercado ni una afirmación de superioridad frente a competidores. Las tecnologías, cifras y prioridades son decisiones sugeridas y revisables.

## Páginas relacionadas

- [01 — Plan de desarrollo, stack tecnológico y checklist de implementación](PLAN_DESARROLLO.md)
- [02 — Siryaxis | Inicio local, instrucciones para Codex y estándares Git](INICIO_LOCAL.md)
