# Siryaxis

Marketplace guatemalteco de servicios por municipio. Clientes gratis. La membresía de Q50 al mes y la verificación de proveedores son independientes.

Lee [el plan](docs/PLANS.md), [el progreso](docs/PROGRESS.md) y las secciones pertinentes del PRD y de los ADR antes de editar. Trabaja una tarea Txx a la vez. Revisa Git y conserva el trabajo ajeno. Prioriza sencillez, tipado estricto, cambios pequeños y separación de responsabilidades.

- Conserva el stack de [ADR 0001](docs/adr/0001-stack.md). Revisa dependencias y licencias y conserva ambos lockfiles.
- Valida entradas y permisos por rol y recurso en el servidor. Aplica mínimo privilegio, idempotencia y controles contra inyección, abuso y fraude. Usa datos sintéticos y excluye secretos, PII, credenciales y artefactos de Git y de los logs.
- Solicita revisión humana antes de decisiones críticas de seguridad, dinero, datos o arquitectura y de operaciones irreversibles. Pide permiso para nuevas instalaciones de sistema, nube, gastos, despliegues, migraciones destructivas o cambios en controles de seguridad.
- Ejecuta las pruebas aplicables, incluidos casos negativos y regresiones. Registra comandos, resultados, limitaciones y decisiones en PROGRESS.md. Actualiza documentación, OpenAPI, ADR y CHANGELOG según corresponda. Actualiza Notion si está disponible.
- Usa commits atómicos con el formato `CODEX | tipo(ámbito): descripción [Txx]`. Conserva la identidad Git configurada. Revisa el diff y publica solo al remoto autorizado.
- Durante el prototipo, por decisión de Siriaco, trabaja en local con datos de prueba y Firebase Emulator. Desarrolla en `DEV`, valida el commit en CI y promuévelo por avance rápido a `QA`, comprobando el mismo SHA en ambas ramas. Mantén `main` (PRD) congelada hasta autorización expresa de Siriaco. Si existe divergencia o falla una validación, detén la promoción y repórtala. Evita force push, reescrituras y fusiones sin la revisión que aplique.
- Antes de cada tarea, confirma ID, alcance y modelo recomendado según la guía 02. Ajusta el modelo cuando corresponda y registra el que se usó si puede verificarse.
