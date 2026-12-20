# T05 — Prototipo de Siryaxis

El prototipo representa el recorrido inicial de cliente y proveedor definido en el PRD. La marca, los municipios y el flujo comercial deben continuar su validación con Siriaco y los participantes de T01.

## Sistema visual

| Uso | Color |
| --- | --- |
| Marca y hero | `#153C34` |
| Acciones y verificación de ejemplo | `#245F4B` |
| Fondo | `#F6F5EF` |
| Acento | `#F9D579` |
| Texto | `#20372E` |

Tipografía del sistema, alto contraste entre acciones y fondo, controles con etiquetas visibles, tarjetas, chips de categoría, navegación adaptativa y diálogo de perfil. Web y Flutter reutilizan estos patrones. La fotografía ilustrativa local pesa aproximadamente 146 KB en cada cliente y evita solicitudes externas.

## Recorrido de prueba

1. Selecciona Amatitlán, Villa Nueva o Ciudad de Guatemala manualmente. Busca por texto o categoría; el directorio de ejemplo filtra por cobertura y excluye el perfil pendiente o vencido.
2. Abre un perfil ficticio y crea un borrador de prueba. Revisa o quita el borrador en Mis solicitudes. Los borradores viven en memoria de la sesión.
3. Cambia al modo proveedor para revisar verificación y membresía independientes (Q50/mes). No hay checkout, autenticación ni envío de solicitudes.
4. Selecciona una categoría sin resultados para comprobar el estado vacío. El selector Estado de prueba permite visualizar carga y error; Reintentar vuelve al directorio.

La web usa navegación por botones accesibles, formulario etiquetado, foco visible, diálogo nativo, estados anunciados y diseño responsive. Flutter usa navegación Material y encabezados semánticos, tarjetas y controles accesibles. WCAG 2.2 AA, lectores de pantalla, texto ampliado y pruebas con usuarios requieren validación adicional en T22/T01. Los perfiles y la elegibilidad se simulan únicamente en cliente; los módulos reales deberán aplicar autorización y reglas de elegibilidad en el servidor.

## Recursos

- `apps/web/public/hero-oficio.jpg` y `apps/mobile/assets/hero-oficio.jpg`: fotografía ficticia generada con la herramienta integrada ImageGen, reducida a JPEG 900×600 para el prototipo; no representa un proveedor del directorio.
- Prompt: “Create a realistic editorial photograph for Siryaxis, a Guatemalan local services marketplace. Landscape 3:2 composition. Warm afternoon daylight in a modest, well-maintained Guatemalan home courtyard with terracotta and pale plaster. Close, waist-up view from the side of a professional repair technician in a clean deep teal work shirt, wearing simple work gloves, concentrating on fixing a wooden cabinet with hand tools. No face clearly identifiable, no logo, no text, no lettering, no watermarks. Warm natural color palette, documentary photography, detailed but uncluttered. Professional, approachable, trustworthy. Subject centered on right half, natural context fills left. Used as an illustrative prototype hero, not a photo of a real listed provider.”
