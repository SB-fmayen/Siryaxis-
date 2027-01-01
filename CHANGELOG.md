# Cambios

## Sin publicar

- T18. Chat por visita en web y Android, avisos privados dentro del piloto, bloqueo entre dos cuentas y comprobantes de reporte a soporte.

- T17. Agenda de visitas en web y Android. El cliente contrata una cotización, aprueba ajustes en GTQ simulados y confirma la finalización. La llegada usa un PIN de un solo uso.

- T16. Cotizaciones de prueba en GTQ para web y Android. El titular compara importes por rubro, vigencia y condiciones. Solo el emisor puede retirar la oferta.

- T15. Solicitudes en web y Android con borradores privados, horario de Guatemala, fotos del titular, publicación y cancelación. Los proveedores elegibles ven oportunidades por servicio y cobertura.

- T14. Directorio web y Android por cobertura, categoría y texto con perfiles de prueba elegibles, paginación e índice local por municipio.

- T03. Base del monorepo con API, web y app Flutter, dependencias fijadas y controles de CI.
- Se documentó la promoción DEV → QA → main (PRD).
- T04. PostgreSQL 17/PostGIS con Docker Compose, migración inicial TypeORM, cuenta de API limitada, health, Swagger y contrato OpenAPI. CI incluye pruebas de integración espacial y transacciones.
- T05. Prototipo navegable en web y Flutter con directorio por municipio, filtros, perfil, borrador de solicitud, estados de carga/error/vacío y modo proveedor de demostración.
- T06. Piloto de identidad local con alta de cliente, aceptación de términos, verificación de correo y teléfono simulados, consulta de sesión y cierre global. Pruebas con Firebase Auth Emulator y PostgreSQL en CI.
- T07. Catálogo territorial de 22 departamentos y 340 municipios del INE, con versión, checksum, migración idempotente y consultas públicas.
- T06-S. La API permite consultar el permiso de edición del catálogo y lo comprueba en el servidor con cuenta activa, autorización vigente y MFA del piloto.
- T08. Catálogo de servicios con categorías y subcategorías, riesgo y activación, consultas públicas, edición por operador con MFA y auditoría de cambios.
- T09. Web y Android consultan el catálogo y territorio locales, con inicio de sesión, navegación según permiso de operador y manejo de errores. Prototipo en DEV/QA con main congelada.
- T10. Borrador privado de perfil de proveedor con cobertura múltiple, servicios, tarifas orientativas, horarios y portafolio de imágenes normalizadas. Edición en web y Android local.
- T11. Envío y consulta de fichas sintéticas desde web y Android. Bandeja web con MFA, asignación de expedientes, lectura auditada, decisión motivada, revocación y vencimiento.
- T11-F. Apelaciones con plazo de 30 días, revisión independiente y retiro automático de la ficha sintética al cumplir el plazo de conservación local.
- T12. Membresía simulada de Q50 por mes con renovación manual, cancelación al vencimiento y avisos en web y Android. Vista de ofertas elegibles por municipio.
- T13. Comprobantes de pago y devolución simulados en web y Android, con validación en el servidor, conciliación por proveedor y compatibilidad con las membresías de T12.
