# Perfil de proveedor T10

El perfil editable es un borrador privado vinculado al UID autenticado de la cuenta activa. Cada cuenta conserva su capacidad como cliente. Desde T14 el [directorio de prueba](DIRECTORY.md) muestra únicamente los campos autorizados de proveedores elegibles.

## Datos

- Nombre y descripción de prueba, municipio base oficial del INE y cobertura de hasta 50 municipios distintos (el municipio base es independiente de la cobertura).
- Hasta 20 servicios activos del catálogo, cada uno con precio referencial desde, en centavos GTQ, unidad hora/servicio y modalidad presencial/remota/ambas. Cada cobertura tiene recargo de traslado en centavos GTQ.
- Hasta 14 intervalos de horario semanal para `America/Guatemala`. Día ISO 1–7, minutos del día 0–1440. Se rechazan intervalos vacíos o superpuestos.
- Portafolio privado de hasta seis imágenes de prueba. JPEG, PNG y WebP de hasta 2 MiB y 12 megapíxeles; se rechazan animaciones y formatos inválidos. Sharp normaliza a WebP de hasta 1024 píxeles por lado y 1 MiB, sin conservar metadatos originales.

El guard comprueba la identidad y el estado de cuenta; las escrituras por cookie mantienen la comprobación de origen y cabecera CSRF de T06. La transacción vuelve a comprobar la cuenta con bloqueo compartido, valida municipios y servicios y actualiza únicamente el perfil identificado por el propietario. Las tarifas y la cobertura se guardan transaccionalmente, con claves externas. Una solicitud repetida de guardado conserva el UUID y la repetición de la misma imagen conserva su ID.

## API local

| Método | Ruta | Uso |
| --- | --- | --- |
| GET | /api/v1/provider/me | Perfil propio con imágenes y URLs temporales; 404 si aún no existe. |
| PUT | /api/v1/provider/me | Crear o reemplazar datos y relaciones del borrador. |
| POST | /api/v1/provider/me/photos | Subir un único campo multipart `image`. |
| GET | /api/v1/provider/me/photos/:id | Descargar WebP con parámetros de firma y caducidad y sesión válida de propietario. |
| DELETE | /api/v1/provider/me/photos/:id | Retirar una imagen propia. |

La clave de firma HMAC se genera en memoria por proceso local. Los enlaces tienen cinco minutos de vigencia, se vinculan al UID y al UUID de la foto y requieren autorización de cuenta activa. Se renuevan consultando el perfil; un reinicio también los invalida. El contenido normalizado se guarda en PostgreSQL (tabla privada del piloto). La integración de un almacenamiento de objetos privado, sus claves gestionadas, análisis de malware, retención y publicación de imágenes aprobadas se revisarán antes de utilizar datos reales o el proveedor de nube elegido. El cliente nunca asigna el UID propietario, verificación, membresía ni visibilidad pública.

## Recorrido

En la web local, entra al modo proveedor y selecciona **Gestionar mi perfil y portafolio**. El editor utiliza la sesión y el origen de la API local. En el APK de depuración, inicia sesión, abre Proveedor y selecciona el mismo acceso. El selector nativo de archivos permite elegir una imagen sintética; el servidor vuelve a comprobar contenido y tamaño.
