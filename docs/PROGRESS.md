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
