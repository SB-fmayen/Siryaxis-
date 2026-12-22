# Siryaxis

Monorepo con una API NestJS, una web Next.js y una app Flutter para Android e iOS. Consulta la [preparación local](docs/LOCAL_SETUP.md) y el [plan en Notion](https://app.notion.com/p/42ecd10c457781e08521d43f0ad31623).

## Arranque local

Usa Node 24.18.0, pnpm 11.21.0, Flutter 3.50.0 y el SDK Android con JDK 21.

```powershell
pnpm install --frozen-lockfile
node scripts/init-local-db.mjs # Una vez por entorno local
docker compose up -d --wait db
pnpm --filter @siryaxis/api db:migrate
pnpm --filter @siryaxis/api dev
```

En otra terminal, ejecuta `pnpm --filter @siryaxis/web dev`. La API escucha en `http://127.0.0.1:3001/` con entrada `/api/v1`, comprobaciones `/health/live` y `/health/ready` y Swagger en `/docs` en desarrollo. La web escucha en `http://127.0.0.1:3000/`. Para Android, inicia un emulador, entra en `apps/mobile`, ejecuta `flutter pub get --enforce-lockfile` y luego `flutter run`.

Consulta [infraestructura local](infra/README.md) para el manejo de credenciales, puertos y base de datos.

El [catálogo territorial T07](docs/geography/INE.md) documenta la fuente oficial, códigos y consultas de departamentos y municipios.

El [prototipo T05](docs/ui/PROTOTYPE.md) de web y Flutter permite explorar servicios por municipio y simular un borrador con datos ficticios.

## Verificación

En la raíz ejecuta `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test` y `pnpm build`. Con PostgreSQL local iniciado, ejecuta `pnpm --filter @siryaxis/api test:db`. En `apps/mobile` ejecuta `flutter analyze`, `flutter test` y `flutter build apk --debug`.

El [flujo de ramas](AGENTS.md) identifica `main` como PRD en Git. Los despliegues tienen su propia tarea.
