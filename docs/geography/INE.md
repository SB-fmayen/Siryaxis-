# Catálogo territorial de Guatemala

La versión **INE-2023-10-05** contiene los 22 departamentos y 340 municipios del diccionario de datos de las estimaciones y proyecciones municipales 2015–2030, publicado por el Instituto Nacional de Estadística de Guatemala (INE), Departamento de Censos y Encuestas.

- [Conjunto de datos y licencia Open Data Commons Attribution (ODC-By)](https://datos.ine.gob.gt/dataset/proyecciones-de-poblacion-2015-2030).
- [Diccionario original de datos](https://datos.ine.gob.gt/dataset/proyecciones-de-poblacion-2015-2030/resource/7b47c92a-9f87-4df2-baea-079dd08a40ec), actualizado el 5 de octubre de 2023.
- Archivo XLSX consultado durante T07 el 21–22 de diciembre de 2026. SHA-256 del original: `d26a68bf7a458d7a7b09b3ee72a74384f2ef9559ca5142dc55fc7e07ce59eb25`.
- [Catálogo derivado](../../apps/api/src/geography/ine-2023-10-05.json), que conserva la atribución al INE y la licencia [ODC-By 1.0](https://opendatacommons.org/licenses/by/1-0/). SHA-256 de UTF-8 de `JSON.stringify(catalog)`: `2617632c8e76a2179f279c0783b2ace10851a0e14f87e8c63c690ed26842f44a`.

Extracción desde la hoja HOGARES (filas 20–41 departamentos y 42–381 municipios, columnas B y C). Se conservaron los códigos municipales del diccionario, se completaron los departamentales a dos dígitos y se recortaron espacios exteriores de los nombres. Cada municipio se vincula por los dos primeros dígitos del código. No se incluyen otras variables del XLSX.

El INE utiliza distintas codificaciones según la operación estadística. Por ejemplo, el diccionario elegido registra Amatitlán como 0135 y Villa Nueva como 0136, mientras que la [boleta ENEIC 2024–2025](https://www.ine.gob.gt/wp-content/uploads/2025/06/BOLETA-ENEIC_LARGA.pdf#page=8) presenta 0114 y 0116. Esta versión se mantiene coherente con su fuente y permite integrar correspondencias entre catálogos en una futura migración revisada. Evitar interpretar estos códigos como códigos postales.

## Uso

`pnpm --filter @siryaxis/api db:migrate` crea ambas tablas, valida el checksum y realiza el seed en la transacción de migración. Las claves primarias, la referencia al departamento y el prefijo validado mantienen la integridad. El seed puede repetirse sin duplicar filas y la cuenta de la API tiene permiso de lectura.

- `GET /api/v1/departments` devuelve todos los departamentos ordenados por código.
- `GET /api/v1/municipalities` devuelve los 340 municipios.
- `GET /api/v1/municipalities?departmentCode=01` filtra por departamento.

El código se transmite como cadena para conservar ceros. Un filtro inválido devuelve 400 y un catálogo inaccesible devuelve 503. La interfaz de T05 sigue usando sus datos de demostración hasta la integración de T09.
