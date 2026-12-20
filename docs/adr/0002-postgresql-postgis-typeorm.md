# ADR 0002 — PostgreSQL/PostGIS y TypeORM local

Fecha: 2026-12-20. T04.

## Contexto y decisión

El PRD y el plan establecen PostgreSQL 17, PostGIS y TypeORM como base del monolito modular. La consulta geográfica se hará en PostgreSQL mediante tipos espaciales y parámetros SQL. Se valida el stack con PostgreSQL 17/PostGIS 3.7 de la [imagen oficial de PostGIS](https://github.com/postgis/docker-postgis), TypeORM 1.1.4, pg 8.23.1 y NestJS Swagger 12.1.3; las versiones se fijan en Compose y el lockfile.

TypeORM se usa con `DataSource`, migraciones revisables en transacción, `synchronize: false`, `migrationsRun: false` e instalación automática de extensiones deshabilitada. El esquema de negocio `siryaxis` se crea por migración; PostGIS se asegura mediante `CREATE EXTENSION IF NOT EXISTS`. El historial TypeORM está en `public.migrations`; eliminar el esquema exige que esté vacío y conserva la extensión.

En desarrollo, Docker inicializa una cuenta propietaria para migraciones y una cuenta de aplicación con privilegios limitados. Los puertos PostgreSQL y HTTP están unidos al loopback. El servicio comprueba la conexión, PostGIS y acceso al esquema en readiness; liveness es independiente de los recursos externos. Swagger se expone en desarrollo y se versiona el contrato generado.

## Alternativas y consecuencias

- El uso de SQL directo para toda la persistencia simplificaría algunas consultas, pero se mantiene TypeORM para el ciclo de migraciones y futuros repositorios; las consultas espaciales específicas siguen usando SQL parametrizado.
- Las migraciones automáticas durante el arranque dificultan separar permisos y controlar cambios de esquema. Se ejecutan mediante un comando explícito con una cuenta distinta.
- Este entorno es local. El aprovisionamiento de roles de producción, TLS, gestión de secretos y políticas de respaldo requieren la revisión prevista en T23. Las migraciones de negocio deberán conceder permisos por tabla y conservar la integridad de los datos.

Validación: pruebas de integración con migración repetida, consulta geográfica, rechazo de DDL por el usuario de API y transacción revertida.
