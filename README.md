# Siryaxis

Monorepo con una API NestJS, una web Next.js y una app Flutter para Android e iOS. Consulta la [preparación local](docs/LOCAL_SETUP.md) y el [plan en Notion](https://app.notion.com/p/42ecd10c457781e08521d43f0ad31623).

## Arranque local

Usa Node 24.18.0, pnpm 11.21.0, Flutter 3.50.0 y el SDK Android con JDK 21.

```powershell
pnpm install --frozen-lockfile
pnpm --filter @siryaxis/api dev
```

En otra terminal, ejecuta `pnpm --filter @siryaxis/web dev`. La API escucha en `http://127.0.0.1:3001/` y la web en `http://127.0.0.1:3000/`. Para Android, inicia un emulador, entra en `apps/mobile`, ejecuta `flutter pub get --enforce-lockfile` y luego `flutter run`.

## Verificación

En la raíz ejecuta `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test` y `pnpm build`. En `apps/mobile` ejecuta `flutter analyze`, `flutter test` y `flutter build apk --debug`.

El [flujo de ramas](AGENTS.md) identifica `main` como PRD en Git. Los despliegues y la conexión a PostgreSQL tienen sus propias tareas.
