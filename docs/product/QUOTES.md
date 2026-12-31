# Cotizaciones de prueba en Guatemala

## Recorrido en web y Android

1. Publicá una [solicitud de prueba](REQUESTS.md) con un horario futuro. Usá dos sesiones de proveedor distintas con verificación y membresía simulada vigentes, el servicio exacto activo y cobertura en el municipio de atención.
2. Desde **Proveedor → Ver oportunidades y cotizar en GTQ**, elegí **Cotizar en GTQ**. Ingresá mano de obra, materiales, traslado e impuestos. Indicá hasta cuándo se sostiene la oferta, en hora de Guatemala, y escribí condiciones sintéticas sin dirección, teléfono ni correo. Revisá el total antes de enviar.
3. Como titular, abrí **Mis solicitudes → Comparar cotizaciones**. Se ven primero las vigentes de menor a mayor importe. El primer desempate es por fecha de emisión y el segundo por identificador. Revisá los cuatro rubros, las condiciones, el proveedor y la vigencia, además del total.
4. Como proveedor, buscá **Mis cotizaciones enviadas** y retirá la oferta. Volvé a comparar desde la cuenta del titular. La retirada se conserva en el historial de la solicitud. El proveedor ve las últimas cien ofertas propias sin retirar, aunque haya perdido elegibilidad.

La comparación es una instantánea. Volvé a consultar después de una retirada, una cancelación o un cambio de vigencia. Las fotos y la dirección quedan con el cliente. El filtro de texto puede omitir referencias indirectas, por lo que se requieren condiciones de prueba. El piloto no acepta ofertas ni mueve fondos.

## Reglas del contrato 1.12.0

- `PUT /api/v1/quotes/request/{id}` recibe `currency: GTQ`, `operationId` UUID, `labor`, `materials`, `travel`, `taxes`, `conditions` y `expiresAt`. Usá centavos enteros de 0 a 10 000 000 por rubro, con mano de obra positiva. PostgreSQL calcula el total. Para Q120.25, Q38.90, Q7.50 y Q0.35 devuelve 16 700 centavos (Q167.00). La interfaz admite punto o coma decimal. Los impuestos son un importe declarado de prueba, sin cálculo fiscal.
- La vigencia se expresa al minuto en UTC, con formato ISO terminado en `:00.000Z`. Debe ser futura y como máximo coincidir con el servicio. La hora del servidor determina la vigencia. La solicitud debe estar publicada, con cliente activo y diferente del proveedor. La vista compartida con T15 exige la oferta de servicio exacta, cobertura y elegibilidad actuales.
- Una propuesta por perfil y solicitud durante el piloto, con un máximo de cien envíos en 24 horas por perfil. Repetir una operación idéntica sobre una solicitud publicada conserva el identificador y devuelve el estado actual. Un cambio de importes con la misma clave o un segundo envío para la misma solicitud devuelve 409. La retirada deja la propuesta original intacta y no abre otra plaza de envío.
- `GET /api/v1/quotes` muestra solo las ofertas propias sin retirar. `GET /api/v1/quotes/request/{id}` requiere ser titular de la solicitud. El comparador distingue vigente, vencida, retirada y no disponible. Si se cancela la solicitud o se pierde elegibilidad, una oferta todavía dentro del plazo deja de ser comparable. Si vuelve la elegibilidad antes del vencimiento, la oferta vuelve a estar disponible salvo retirada o cancelación.
- `PUT /api/v1/quotes/{id}/withdraw` admite reintentos únicamente del emisor. Guardar y retirar no requieren modificar ni borrar los importes originales. Los términos se presentan como texto. La respuesta omite el identificador de operación, el UID de la cuenta, la dirección y las fotos.
- La futura contratación de T17 tendrá que consultar otra vez la elegibilidad y el reloj dentro de su transacción. El indicador `comparable` de la pantalla sirve solamente para informar al cliente.
