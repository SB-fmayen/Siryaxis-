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
