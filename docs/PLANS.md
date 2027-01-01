# Plan de trabajo

El [plan de Notion](https://app.notion.com/p/42ecd10c457781e08521d43f0ad31623) mantiene el backlog, dependencias, criterios y asignaciones por ID. La [guía 02](https://app.notion.com/p/42ecd10c457781e284fdf3a0ad9eb722) define el flujo de trabajo, actualizado por la decisión de usar DEV, QA y main.

Desde T09, Siriaco indicó continuar el prototipo únicamente en local con datos sintéticos y validación en DEV/QA. La promoción a main (PRD) y el despliegue requieren autorización posterior.

| Tarea | Alcance | Modelo recomendado |
| --- | --- | --- |
| T02 | Verificar entorno y ejecutar una muestra en Android | GPT-6 Luna / Low |
| T03 | Inicializar monorepo, compilaciones y CI | GPT-6.2 Sol / Medium |
| T04 | Docker Compose con PostgreSQL/PostGIS, migraciones, health y OpenAPI | GPT-6.2 Sol / High |
| T05 | Prototipo navegable web y móvil, estados de UI y accesibilidad | GPT-6.2 Sol / Medium |
| T06 | Autenticación, sesiones, roles y validación de tokens | GPT-6.2 Astra / High |
| T06-S | Validación de OTP, revocación, roles y MFA administrativo | GPT-6.2 Astra / High |
| T07 | Catálogo oficial de departamentos y municipios, importación idempotente y consultas | GPT-6.2 Sol / Medium |
| T08 | Catálogo de servicios por categoría, riesgo, activación y autorización de operador | GPT-6.2 Sol / Medium |
| T09 | Interfaz web y móvil con identidad, catálogo y selector municipal | GPT-6.2 Sol / Medium |
| T10 | Perfil, servicios, cobertura, tarifas, horarios y portafolio privado | GPT-6.2 Sol / High |
| T11 | Verificación de proveedores y revisión administrativa | GPT-6.2 Astra / High |
| T11-F | Acceso privado, revisión humana, retención y apelación | GPT-6.2 Astra / High |
| T12 | Membresía de Q50 y vigencia del derecho en el simulador local | GPT-6.2 Sol / High |
| T13 | Validación del canal de cobro y conciliación, sujeta a revisión de Siriaco | GPT-6.2 Astra / High |
| T14 | Directorio público por municipio, categoría y vigencia | GPT-6.2 Sol / Medium |
| T15 | Solicitudes privadas, publicación, cancelación y oportunidades por servicio y cobertura | GPT-6.2 Sol / High |
| T16 | Cotizaciones GTQ, vigencia, retiro y comparación en el piloto | GPT-6.2 Sol / High |
| T17 | Aceptación de una cotización, agenda, llegada, finalización y cambios de precio simulados | GPT-6.2 Astra / High / Standard |
| T18 | Chat por contratación, avisos internos con reintentos, reportes y bloqueo | GPT-6.2 Sol / High / Standard |

Para decisiones de producto, consulta el [documento maestro](https://app.notion.com/p/42ecd10c457781469edfd8c99ad56291).
