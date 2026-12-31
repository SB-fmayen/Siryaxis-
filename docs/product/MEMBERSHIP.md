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

`PUT /api/v1/provider/me/membership/simulation` recibe exclusivamente `action` (`mes`, `cancelar` o `reembolsar`), `version` de la consulta y `requestId` UUID único. El servidor fija el importe y usa la sesión del titular. Al repetir la operación con el mismo identificador devuelve la situación actual sin duplicar el evento. Una versión obsoleta con una nueva clave recibe 409. Si se pierde la respuesta, actualizá el estado antes de repetir la operación.

Cada fila de `siryaxis.membership_event` registra origen, importe, moneda, período y momento del evento. La cuenta de API solo puede consultar y agregar eventos. `current_membership` identifica el último estado y `eligible_offer` limita las combinaciones proveedor, servicio y municipio a cuenta activa, verificación vigente, categoría y servicio activos, cobertura y período [inicio, fin). T14 debe consultar esta vista para el directorio y T16 para nuevas ofertas. Los trabajos confirmados se consultarán por sus participantes con independencia de la vigencia. T13 requiere revisión del canal y autorización antes de conectar pagos externos.

## Cobro, comprobante y devolución en QA

En web o Android, simulá un mes y revisá el identificador del comprobante. Cancelá la membresía y comprobá que conserva la fecha de fin. Elegí **Simular devolución del último mes (Q50)**. Si quedaba un solo mes, el derecho vence. Si había varios, la fecha final retrocede un mes calendario desde el aniversario original y se conserva la cancelación. La devolución se puede probar sobre el mes más reciente con comprobante del período vigente. Los meses anteriores a T13 mantienen su vigencia original.

El adaptador local entrega el recibo al servidor dentro del mismo proceso. La API verifica la firma HMAC con una clave efímera y compara titular, solicitud, importe, moneda y referencia de devolución. Una transacción registra la vigencia y el comprobante. Una devolución tiene importe de −5 000 centavos y enlaza el recibo original, con una sola devolución por recibo. La cancelación conserva el período y los comprobantes.

La propiedad `payments` de la respuesta contiene el último comprobante, la posibilidad de devolución y la cantidad de diferencias. La vista `siryaxis.sandbox_reconciliation` compara los comprobantes con los movimientos de membresía desde T13. Permite identificar por solicitud un recibo huérfano, un movimiento sin recibo o datos incompatibles. En QA, si aparecen diferencias, consultá esa vista antes de repetir la operación. El comprobante es exclusivo de demostración. La elección del proveedor comercial, la facturación fiscal, las condiciones de tienda y las pruebas con una pasarela externa quedan para revisión antes del lanzamiento pagado.
