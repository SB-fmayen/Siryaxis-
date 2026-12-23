# Verificación del proveedor en el piloto

T11 permite que una cuenta activa con perfil de proveedor, correo verificado y teléfono de prueba +502 presente una ficha. El titular acepta explícitamente la revisión de la versión `verificacion-demo-v1`. La API admite únicamente los bytes de la plantilla de texto sintética. Ignora el nombre del archivo y guarda la ficha en una tabla privada de PostgreSQL. El portafolio de T10 se gestiona por separado.

## Recorrido

En web o Android, entra al modo proveedor y abre **Consultar o enviar mi ficha**. En web, descarga y adjunta la plantilla. En Android de depuración se adjunta la misma plantilla al confirmar. Tras un envío, el titular puede consultar estado, vencimiento y motivo. Un reintento con el mismo identificador devuelve el expediente original. Una nueva solicitud requiere que la anterior esté rechazada, revocada o expirada.

El revisor usa **Verificación y bandeja de revisión** en la página de sesión web. El Administrador del proyecto Siryaxis autoriza a los revisores de local/QA según la decisión de Siriaco. El propietario de la base asigna el permiso específico `verification_reviewer` a la cuenta sintética autorizada. Comienza desactivado. La API carece de privilegios para concederlo. Cada operación de revisión requiere cuenta activa, ese permiso vigente y sesión con MFA del emulador.

| Estado del expediente | Acción disponible |
| --- | --- |
| Pendiente | Un revisor puede tomar un expediente ajeno. |
| En revisión | El revisor asignado abre la ficha privada, luego selecciona el motivo de aprobación o rechazo. |
| Aprobado | El revisor asignado puede revocar por una inconsistencia posterior. El vencimiento establecido al aprobar surte efecto en el instante indicado. |
| Rechazado, revocado o expirado | El titular ve el resultado y puede presentar una nueva solicitud con consentimiento. |

Las lecturas de ficha, consultas de estado y bandeja y decisiones se registran con actor, acción y fecha de servidor. La lectura y su evento comparten transacción. El acceso a la ficha termina al resolver. La cuenta SQL de la aplicación carece de permisos para modificar o borrar eventos. Los motivos se eligen de una lista cerrada para evitar que se introduzcan datos personales.

La vista interna `siryaxis.verified_provider` devuelve únicamente IDs con aprobación vigente. T12 determinará el derecho de membresía y T14 combinará requisitos para el directorio público. El directorio de demostración de T05 sigue usando sus perfiles ficticios.

## API local

| Método | Ruta desde `/api/v1` | Uso |
| --- | --- | --- |
| GET | `/provider/me/verification` | Último expediente del titular o `current: null`. |
| GET | `/provider/me/verification/sample` | Plantilla de prueba genérica y descargable. |
| POST | `/provider/me/verification` | Envío multipart con ficha, consentimiento e identificador de reintento. |
| GET | `/admin/verifications` | Bandeja de hasta 25 expedientes con cursor `after`. |
| GET | `/admin/verifications/:id/evidence` | Lectura auditada de la ficha durante la revisión asignada. |
| PUT | `/admin/verifications/:id/decision` | Tomar, aprobar, rechazar o revocar. |

El contrato OpenAPI 1.6 documenta los campos. El recorrido de integración configura contactos y MFA en Firebase Emulator, concede temporalmente el permiso a una cuenta sintética y limpia sus expedientes y eventos al terminar. La resolución de apelaciones, la política de retención y la revisión legal de documentación auténtica corresponden a T11-F. Un nuevo envío conserva la decisión anterior.
