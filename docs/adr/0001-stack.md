# ADR 0001 — Base del monorepo

Adoptamos NestJS, Next.js con Tailwind y Flutter, según el [plan técnico](https://app.notion.com/p/42ecd10c457781e08521d43f0ad31623). El monorepo evita coordinar repositorios para los tres clientes de trabajo y permite una API modular. pnpm administra TypeScript y Flutter mantiene su propio lockfile.

T04 validará PostgreSQL/PostGIS y TypeORM mediante un entorno local. Firebase Auth y las demás integraciones se evaluarán en sus tareas. Se posponen microservicios y herramientas adicionales hasta que haya una necesidad concreta.
