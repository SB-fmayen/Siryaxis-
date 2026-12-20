# Contrato de API

La especificación [OpenAPI 3.0](openapi.json) se genera a partir de los controladores de NestJS y se valida en las pruebas de API.

Desde la raíz, con `.env` local configurado:

```powershell
pnpm --filter @siryaxis/api openapi:generate
pnpm --filter @siryaxis/api test
```

Swagger UI está disponible en `http://127.0.0.1:3001/docs` y JSON en `/docs/openapi.json` cuando `NODE_ENV=development`. La API conserva la entrada `/` e incorpora `/api/v1`, `/health/live` y `/health/ready`. Los clientes Dart y TypeScript utilizarán el contrato al implementar sus módulos.
