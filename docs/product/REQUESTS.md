# Solicitudes de servicio en local y QA

Usá exclusivamente datos ficticios. Desde **Mis solicitudes** o el perfil del directorio, elegí el servicio y municipio de atención. Indicá la fecha y la hora de Guatemala, una descripción sin contacto ni ubicación exacta y una dirección sintética en el campo privado. La solicitud se ofrece a todos los proveedores elegibles con cobertura, incluso si se inició desde un perfil particular.

1. Guardá un borrador privado. Elegí un horario futuro dentro de 180 días. Se admiten diez solicitudes por cuenta en 24 horas.
2. En borrador podés agregar o retirar hasta tres fotos privadas JPEG, PNG o WebP de hasta 2 MiB cada una. El servidor normaliza a WebP de hasta 1 MiB y evita duplicados.
3. Para publicar, vinculá un teléfono ficticio +502 en el ingreso del piloto web o la pantalla móvil. Usá el código del emulador local. El borrador se conserva si falla la verificación.
4. En otra sesión, abrí **Proveedor → Ver oportunidades** y actualizá. El servidor verifica el servicio exacto dentro de la categoría, el municipio de cobertura, la cuenta activa, la verificación y la membresía vigentes. La consulta excluye al autor y muestra las próximas cien oportunidades por horario.
5. Cancelá desde la sesión del titular y actualizá la lista del proveedor. La cancelación es definitiva. El propietario conserva el historial y puede consultar sus fotos.

## Acceso y contrato

La API del piloto requiere sesión activa. El titular consulta sus últimas cien solicitudes mediante `GET /api/v1/requests`. La dirección y las fotos son exclusivas del titular en todos los estados de T15. La consulta `GET /api/v1/requests/opportunities` devuelve únicamente identificador de solicitud, servicio, municipio, hora y descripción. La elegibilidad se comprueba en cada consulta. Las oportunidades desaparecen al cancelar, vencer el horario o perder elegibilidad. Las pantallas ya abiertas se actualizan con el botón de recarga.

`POST /api/v1/requests` recibe la fecha UTC al minuto, identificadores de operación y servicio, municipio, descripción y dirección. Repetir una clave con contenido diferente devuelve 409. `PUT /api/v1/requests/{id}/publish` y `PUT /api/v1/requests/{id}/cancel` admiten reintentos. La carga privada usa `POST /api/v1/requests/{id}/photos` con campo image. La lectura y retirada usan GET y DELETE sobre `/api/v1/requests/{id}/photos/{photo}`.

El filtro de texto rechaza la dirección literal y patrones comunes de contacto. Puede pasar por alto información escrita indirectamente. El piloto requiere descripciones sintéticas. La contratación, el acceso temporal posterior a la dirección y los pagos reales quedan fuera de T15.
