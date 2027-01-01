# Contratar y completar una visita de prueba

1. En el ingreso del piloto, usá una cuenta sintética con correo verificado y teléfono +502 vinculado. Para verificar el correo, solicitá el enlace local desde el ingreso web o la agenda móvil, abrilo en Firebase Auth Emulator y volvé a ingresar.
2. Desde **Mis solicitudes**, compará dos ofertas vigentes. Revisá el desglose, el proveedor, las condiciones y el total en GTQ antes de confirmar. La solicitud queda asignada, la oferta seleccionada queda aceptada y las demás abiertas se cierran.
3. Abrí **Mi agenda de visitas** en la pantalla de solicitudes. Ambas partes pueden ver el horario de Guatemala, el servicio y el precio acordado. Solo el proveedor contratado recibe la dirección al abrir el detalle de una visita programada o en curso. Las fotos siguen en la solicitud privada del cliente. Vencer la membresía conserva el acceso a los trabajos ya contratados.
4. Al encontrarse, el cliente genera el PIN y se lo muestra al proveedor. El proveedor ingresa los seis dígitos para iniciar el trabajo. Cinco intentos fallidos bloquean ese PIN. El cliente puede generar uno nuevo mientras la visita esté programada, con un límite de diez emisiones cada 24 horas por visita. La API devuelve el código solo al generarlo y conserva un resumen con sal hasta el uso o cierre.
5. Para cambiar el precio, el proveedor propone el nuevo total y un motivo. El cliente puede rechazarlo o aprobar expresamente el importe mostrado. Hasta la aprobación sigue vigente el total anterior. Todos los importes representan centavos GTQ simulados.
6. El proveedor marca el trabajo terminado. Desde ese momento la API deja de entregar la dirección. El cliente revisa el importe y confirma la finalización. Cualquiera de los dos puede cancelar durante una visita programada o en curso, o abrir una disputa hasta la confirmación. La resolución por soporte corresponde a T19.

## API de prueba 1.13.0

- `POST /api/v1/quotes/{id}/accept` requiere al titular con correo y teléfono verificados. Bloquea la solicitud, revalida elegibilidad y vencimiento, registra la aceptación y devuelve el identificador de visita. Repetir la oferta ganadora devuelve la misma visita. Elegir otra devuelve 409.
- `GET /api/v1/bookings` devuelve las últimas cien citas por horario de las dos funciones de la cuenta. `GET /api/v1/bookings/{id}` entrega el detalle a los participantes, incluido el historial con actor por rol, fecha, razón y precios. El servidor conserva el identificador del actor para auditoría.
- `POST /api/v1/bookings/{id}/transitions` exige versión y acción. Un cambio con una versión anterior devuelve 409 sin repetir el efecto. Actualizá la agenda después de un conflicto. Al aprobar se exige además el total exacto propuesto. El historial conserva la cotización original y cada cambio en orden.
- Para repetir la prueba local, ejecutá las migraciones del entorno de prueba y el recorrido de `apps/api/test/provider.pilot.mjs` con Firebase Auth Emulator configurado para `demo-siryaxis`. La prueba usa identidades ficticias y limpia sus registros al terminar.

Desde el detalle de la visita podés abrir el [chat y los reportes privados](COMMUNICATION.md).
