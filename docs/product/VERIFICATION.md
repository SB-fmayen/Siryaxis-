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

El contrato OpenAPI 1.7 documenta los campos. Los recorridos de integración configuran contactos y MFA en Firebase Emulator y retiran las cuentas y expedientes sintéticos al terminar.

## Apelación y retención de la ficha sintética

Ante un rechazo o revocación, el titular dispone de 30 días desde la decisión para pedir una segunda revisión. Puede hacerlo en **Mis apelaciones** en web o Android, incluso si después presentó otro expediente. Las decisiones anteriores a la migración usan la fecha del evento de auditoría correspondiente. Si falta esa fecha, el plazo empieza con la migración.

En la bandeja web, un revisor autorizado con MFA, distinto del titular y del autor de la decisión, abre la apelación y consulta la ficha o el dictamen disponible. Solo el revisor que la tomó puede resolverla. Al confirmar o rectificar indica el motivo. Si rectifica el expediente actual, debe indicar una vigencia futura y el proveedor vuelve a cumplir el requisito de verificación. Una rectificación histórica queda visible para el titular y conserva el estado del expediente más reciente.

| Situación | Momento a partir del cual se puede retirar la ficha |
| --- | --- |
| Rechazo o revocación sin apelación | 30 días después del cierre del plazo de 30 días para apelar. |
| Apelación abierta o en revisión | La ficha se conserva durante toda la revisión. |
| Apelación resuelta | 30 días después de la resolución. Si hay más de una decisión sobre la misma ficha, deben haber vencido todos los plazos. |

Cada día de prueba equivale a 24 horas. La API local en desarrollo revisa vencimientos al arrancar y cada hora mientras funciona. Si tiene expedientes acumulados, procesa lotes de hasta 100. El borrado se limita a la plantilla sintética exacta con consentimiento de la versión del piloto. PostgreSQL conserva el expediente, las decisiones, sus motivos, los eventos de acceso y la fecha de retiro. Si hay una revocación posterior al retiro de la ficha, el revisor podrá consultar el dictamen conservado. Los plazos y procesos para documentos auténticos requieren revisión legal y de seguridad.

| Método | Ruta desde `/api/v1` | Uso |
| --- | --- | --- |
| GET | `/provider/me/appeals` | Historial del titular con motivo, plazo y resolución. |
| PUT | `/provider/me/appeals/:id` | Presentar una apelación dentro de plazo, con reintentos idempotentes. |
| GET | `/admin/appeals` | Bandeja privada de apelaciones pendientes de revisión independiente. |
| PUT | `/admin/appeals/:id/review` | Tomar la apelación y registrar la lectura privada. |
| PUT | `/admin/appeals/:id/decision` | Confirmar o rectificar con motivo. |
