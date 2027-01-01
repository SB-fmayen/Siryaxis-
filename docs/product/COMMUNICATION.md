# Chat y avisos del piloto

Usá dos cuentas sintéticas con una [visita contratada](BOOKINGS.md). La prueba usa Firebase Auth Emulator y el PostgreSQL local.

1. Desde **Mi agenda de visitas**, abrí el detalle y elegí **Abrir chat de la visita**. Enviá un mensaje ficticio. El cliente y el proveedor pueden conversar también después de cerrar el trabajo. Cada visita tiene su propio historial.
2. Desde la otra cuenta, abrí **Mis avisos** y elegí **Actualizar**. El aviso permite volver a la visita. La bandeja muestra la fecha y un enlace. El mensaje se lee dentro de la conversación.
3. Usá **Bloquear mensajes entre ambas cuentas** en una visita y confirmá. Actualizá ambas sesiones. El bloqueo detiene los nuevos envíos en ambas direcciones y en todas las visitas de esa pareja. El historial sigue disponible. En el piloto el bloqueo persiste.
4. Cada participante puede elegir un motivo y pulsar **Registrar reporte privado**, incluso con el bloqueo activo. La referencia aparece únicamente en la cuenta que reportó. Repetir el mismo motivo en la misma visita recupera la misma referencia. Los reportes se guardan en el piloto para la revisión de T19.
5. Usá **Ver anteriores** en historiales o bandejas de más de 50 elementos. Actualizá para consultar mensajes nuevos. El piloto admite 30 envíos por minuto por cuenta y visita. Usá hasta 500 caracteres de texto ficticio. El filtro rechaza patrones comunes de contacto o códigos y la dirección literal cuando el remitente tiene acceso a ella. El texto libre requiere cuidado con datos indirectos.

## Contrato 1.14.0

- `GET /api/v1/bookings/{id}/conversation` devuelve los mensajes de ambos participantes, el estado de bloqueo y los reportes propios. `before` permite pedir la página anterior.
- `POST /api/v1/bookings/{id}/messages` recibe `text` y un UUID `operationId`. Repetir la misma operación devuelve el identificador original, incluso si después hubo un bloqueo. Reutilizar la clave con otro texto devuelve 409. El servidor deduce el destinatario de la contratación y registra mensaje y aviso en la misma transacción.
- `POST /api/v1/bookings/{id}/block` bloquea a la contraparte entre cuentas. La escritura del bloqueo y el envío se serializan por pareja en PostgreSQL. `POST /api/v1/bookings/{id}/reports` recibe un `reason` entre `acoso`, `fraude`, `seguridad` y `otro`. El reporte conserva visita, autor, motivo y fecha.
- `GET /api/v1/notifications` consulta los avisos entregados al titular, con cursor `before`. El procesador local convierte el registro pendiente en un aviso visible mediante una actualización atómica. Procesa hasta 50 registros por lote, evita filas tomadas por otro procesador y reintenta los fallos con esperas de dos a sesenta segundos. Los pendientes sobreviven a un reinicio. La entrega se limita a la bandeja interna.
