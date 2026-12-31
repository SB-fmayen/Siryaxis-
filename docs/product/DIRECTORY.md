# Directorio de proveedores de prueba

En la [portada local](http://127.0.0.1:3000/) o en Android de depuración, elegí departamento, municipio y categoría. Buscá por nombre de prueba, categoría o servicio. Al abrir el perfil podés ver las tarifas desde el precio base en quetzales por hora o por servicio, junto con los municipios cubiertos. El borrador sigue siendo privado y temporal. Usá únicamente nombres sintéticos en el piloto.

## Visibilidad aprobada para local y QA

La cuenta debe estar activa, con verificación aprobada y vigente, membresía dentro del intervalo de vigencia y servicio y categoría habilitados. El servidor consulta `siryaxis.eligible_offer` en cada búsqueda. La cobertura determina el resultado. Un proveedor sin cobertura en su municipio base queda fuera de la búsqueda en ese lugar. Una cancelación al cierre mantiene la vigencia hasta el final del período pagado.

Se publica el nombre de prueba, los servicios con su categoría, sus tarifas orientativas y los nombres de los municipios cubiertos. El identificador técnico del perfil permite agrupar los servicios y distinguir nombres repetidos. La biografía, residencia, UID de cuenta, contacto, horarios, fotos, fichas y comprobantes permanecen fuera de la respuesta. El nombre es texto ingresado por el titular y requiere datos sintéticos. Revisar consentimiento, moderación y permisos antes de publicar datos reales.

## Consulta anónima

- `GET /api/v1/directory?municipality=0136&category=plomeria&page=1` devuelve hasta diez proveedores y `more` para avanzar. El código de cuatro dígitos es obligatorio. Categoría, página, texto literal `q` de hasta 80 caracteres y UUID de perfil `provider` son opcionales. El texto admite búsquedas sin tildes. Los servicios y tarifas corresponden a los filtros aplicados.
- Orden por nombre e identificador. Los cambios de elegibilidad entre páginas pueden modificar el orden. Los índices de cobertura por municipio y de historial por proveedor ya existen en T10 y T12. Un resultado vacío devuelve `items: []` y `more: false`. Una falla de conexión ofrece reintento en las pantallas de búsqueda.
- `GET /api/v1/directory/locations` lista pares municipio y categoría con oferta vigente. El [índice local](http://127.0.0.1:3000/directorio) y el [mapa del sitio](http://127.0.0.1:3000/sitemap.xml) se generan al consultar, con enlaces como `/directorio/0136/plomeria`. Las páginas incluyen título, descripción y referencia canónica local. El mapa evita nombres de proveedores, búsquedas libres, perfiles privados y sesiones. El tope del piloto es de 49 999 combinaciones.
- El controlador requiere Firebase Auth Emulator de desarrollo o prueba. En web se usa 127.0.0.1 y en el emulador Android se consulta la misma API mediante 10.0.2.2. No se ha enviado el sitio a buscadores externos.

## Prueba de aceptación

El recorrido `apps/api/test/provider.pilot.mjs` usa una base en 0135 y cobertura en 0136 y 0201. Comprueba que la búsqueda anónima responde únicamente en los dos últimos, que se oculta el perfil vencido y que once perfiles con nombre idéntico se reparten en páginas de diez y uno. Al terminar el recorrido se retiran sus registros de PostgreSQL. Para demostrar la búsqueda manualmente, usá un perfil sintético con servicio habilitado, cobertura, verificación aprobada y membresía de prueba vigente.
