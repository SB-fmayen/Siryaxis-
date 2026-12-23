# ADR 0003 — Portafolio privado del piloto local

T10. El PRD prevé almacenamiento de objetos privado y enlaces firmados. Siriaco autorizó el desarrollo en local y QA con datos exclusivamente sintéticos.

Se implementa almacenamiento temporal de fotografías normalizadas en PostgreSQL (`provider_photo.image`). Cada foto pertenece a un perfil de proveedor y el acceso requiere identidad de su titular. El enlace temporal se firma mediante HMAC con una clave aleatoria en memoria, válida durante la ejecución del proceso; caduca a los cinco minutos. La eliminación de la foto retira el contenido en la misma transacción.

Sharp valida y decodifica JPEG, PNG y WebP dentro de límites, reescala la imagen y genera WebP sin los metadatos originales.

Esta elección facilita las pruebas sin aprovisionar buckets ni guardar llaves de nube. El almacenamiento de objetos privado, gestión y rotación de claves, escaneo de malware, publicación de imágenes aprobadas, retención y controles de abuso de carga se revisarán antes de usar datos reales. El modelo relacional mantiene UUID y pertenencia del archivo para facilitar una migración posterior revisada.
