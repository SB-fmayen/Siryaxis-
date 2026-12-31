# Membresía del proveedor en el piloto

Guardá el perfil de prueba y abrí **Proveedor → Consultar membresía de prueba** en web o Android de depuración. El precio es Q50 al mes. Las acciones solo funcionan en desarrollo y pruebas con Firebase Auth Emulator. No se solicitan tarjetas ni se generan cargos, facturas fiscales o renovaciones automáticas.

| Acción | Resultado |
| --- | --- |
| Simular un mes | Inicia un período en la hora del servidor. Cada mes suma 5 000 centavos GTQ al historial simulado. |
| Renovar durante la vigencia | Agrega un mes calendario desde el aniversario original en Guatemala. Cuando falta el día se usa el último del mes. Por ejemplo, un alta el 31 de enero vence el último día de febrero y la segunda mensualidad vence el 31 de marzo. |
| Cancelar | Marca cancelación al final del período. Conserva el acceso hasta el vencimiento y registra cero centavos. Una renovación manual permite volver al estado activo. |
| Llegar al vencimiento | Excluye al proveedor desde ese instante. El siguiente mes comienza al reactivar. El historial se conserva. |

La pantalla muestra avisos al consultar cuando faltan siete días o menos, 24 horas o menos, o cuando venció. Android permite actualizar manualmente. La web vuelve a consultar cada hora y al vencer. Los avisos externos y las preferencias de mensajería corresponden a la integración posterior.

## Contrato de prueba

`GET /api/v1/provider/me/membership` consulta el perfil propio y devuelve estado, fechas UTC, vigencia para nuevas ofertas, aviso, precio y versión. El estado inicial es pendiente. La hora de presentación es Guatemala.

`PUT /api/v1/provider/me/membership/simulation` recibe exclusivamente `action` (mes o cancelar), `version` de la consulta y `requestId` UUID único. El servidor fija el importe y usa la sesión del titular. Al repetir la operación con el mismo identificador devuelve la situación actual sin duplicar el evento. Una versión obsoleta con una nueva clave recibe 409. Si se pierde la respuesta, actualizá el estado antes de repetir la operación.

Cada fila de `siryaxis.membership_event` registra origen, importe, moneda, período y momento del evento. La cuenta de API solo puede consultar y agregar eventos. `current_membership` identifica el último estado y `eligible_offer` limita las combinaciones proveedor, servicio y municipio a cuenta activa, verificación vigente, categoría y servicio activos, cobertura y período [inicio, fin). T14 debe consultar esta vista para el directorio y T16 para nuevas ofertas. Los trabajos confirmados se consultarán por sus participantes con independencia de la vigencia. T13 requiere revisión del canal y autorización antes de conectar pagos externos.
