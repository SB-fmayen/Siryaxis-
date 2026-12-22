# Catálogo de servicios T08

El catálogo inicial se basa en el [PRD](https://app.notion.com/p/42ecd10c457781469edfd8c99ad56291). Incluye cuatro categorías y trece subcategorías. Los niveles de riesgo bajo, medio y alto son una clasificación preliminar del piloto, pendiente de validación comercial y regulatoria (T01/T01-L). Los elementos de alto riesgo comienzan inactivos y la API y la base de datos impiden activarlos hasta incorporar controles revisados.

| Categoría | Riesgo | Subcategorías |
| --- | --- | --- |
| Electricidad | Alto | Instalaciones, iluminación, diagnóstico y tableros. |
| Plomería | Medio | Fugas, drenajes, grifería y bombas (alto). |
| Limpieza | Bajo | Hogar, oficinas y limpieza profunda (medio). |
| Reparación | Medio | Electrodomésticos y refrigeración (alto). |

## API

`GET /api/v1/categories` devuelve las categorías activas con sus servicios activos. Las categorías inactivas ocultan todos sus servicios, conservando sus estados individuales.

Todas las operaciones bajo `/api/v1/admin/categories` requieren una cuenta activa con permiso de catálogo y segundo factor verificado. El administrador del proyecto aprueba las altas y bajas del permiso según T02-S.

| Método | Ruta relativa al prefijo admin | Operación |
| --- | --- | --- |
| GET | / | Listar categorías y servicios, incluidos inactivos. |
| POST | / | Crear categoría. |
| PUT | /:categoryId | Reemplazar nombre, slug, riesgo y estado. |
| DELETE | /:categoryId | Desactivar categoría. |
| POST | /:categoryId/services | Crear subcategoría. |
| PUT | /:categoryId/services/:serviceId | Reemplazar datos de subcategoría. |
| DELETE | /:categoryId/services/:serviceId | Desactivar subcategoría. |

Los IDs UUID conservan referencias cuando se cambian etiquetas o estados. Los cuerpos de creación y reemplazo requieren exactamente `name`, `slug`, `risk` (bajo, medio o alto) y `active` (booleano). Las escrituras con cookie requieren origen local y cabecera CSRF según T06. La API devuelve 400 para datos inválidos, 401 para sesión inválida, 403 para falta de autorización, 404 para recurso ausente o ajeno a la categoría y 409 para slug duplicado.

La migración crea el catálogo y su semilla de manera transaccional. Cada edición vuelve a comprobar el permiso dentro de la transacción con bloqueo de lectura sobre la cuenta y registra actor, acción, recurso y hora. La cuenta SQL de aplicación puede insertar eventos de auditoría y editar el catálogo, sin borrado físico ni modificación de eventos. Las operaciones de desactivación preservan UUID y relaciones.
