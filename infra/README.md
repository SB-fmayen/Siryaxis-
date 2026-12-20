# Infraestructura local

## PostgreSQL/PostGIS (T04)

Requiere Docker Desktop con WSL 2 y Docker Compose. Desde la raíz:

```powershell
node scripts/init-local-db.mjs
docker compose up -d --wait db
pnpm --filter @siryaxis/api db:migrate
pnpm --filter @siryaxis/api test:db
```

El primer comando crea `.env` con dos claves aleatorias independientes de 256 bits. Se ejecuta una vez; si el archivo ya existe, el script lo conserva. El puerto por defecto es 5432 y queda limitado a `127.0.0.1`. Si está ocupado, ajusta `DB_PORT` en `.env` antes del arranque. La API también lee ese puerto.

El contenedor usa PostgreSQL 17 con PostGIS 3.7, imagen fijada por digest y volumen persistente `db-data`. El usuario `siryaxis_owner` inicializa y migra la base local. `siryaxis_app` solo tiene permiso de conectar y consultar el esquema de aplicación; cada futura tabla requerirá permisos explícitos. Las credenciales de este entorno son exclusivamente locales. El aprovisionamiento y las credenciales de producción se definirán en T23.

La inicialización de Docker se ejecuta en un volumen vacío. Cambiar las claves en `.env` después de inicializar la base no rota las credenciales de un volumen existente. Mantén el archivo y el volumen correspondientes. Usa `docker compose stop db` para detenerlo y `docker compose up -d --wait db` para iniciarlo de nuevo. `docker compose down` conserva el volumen. Cualquier borrado de datos requiere autorización.

La primera migración asegura PostGIS y crea el esquema `siryaxis`. TypeORM registra las migraciones en `public.migrations` y ejecuta las pendientes dentro de una transacción. El método `down` elimina el esquema únicamente si está vacío y mantiene PostGIS. La prueba de integración utiliza datos sintéticos temporales y valida la reversión sin guardar filas. Los catálogos de geografía se importarán en T07.

La API expone `/health/live` aunque la conexión PostgreSQL falle y responde 503 en `/health/ready` hasta que PostGIS y los permisos del esquema estén disponibles. La API recupera conexiones bajo demanda. No hace falta ejecutar migraciones desde el proceso de la API.
