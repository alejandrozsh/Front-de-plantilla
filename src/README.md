# src · Mapa del código

Mapa para ubicar algo sin leer todos los archivos. Para instalar y ejecutar, ver el [README del proyecto](../README.md). Para conectar otro backend, ver la [guía de integración](../docs/INTEGRACION-BACKEND.md).

## Capas

```
main.tsx ──► views/ ──► components/
   │            │            │
   └──► application/useOperations ──┐
                │                    ├──► services/api.ts ──► backend (/api/…)
                └──► domain/ (tipos y cálculos, sin React)
```

- **domain** no importa nada de React ni de la red. Es el contrato de datos del front.
- **services/api.ts** es el único archivo que hace `fetch` (más `ExportCases` y `Gallery`, que usan su `apiUrl` y `headers` porque descargan archivos).
- **views** son pantallas completas; **components** se reutilizan entre pantallas.

## Archivos

| Archivo | Qué contiene | Llama a |
| --- | --- | --- |
| `main.tsx` | Arranque y navegación. `modules`: menú lateral con los módulos grandes (Trazabilidad, asistentes, Configuración; aquí se agregan departamentos). `views`: pestañas de Trazabilidad en la barra superior, a la izquierda de «Buscar referencia» (Ctrl+K). Carga Experto y Chat bajo demanda. Usuario de demostración fijo | `useOperations` |
| `styles.css` | Estilos globales y **todos los colores** en `:root` (tema claro con azul de la empresa de referencia) | |
| **application/** | | |
| `useOperations.ts` | Hook que pide la operación al abrir y cada N segundos; maneja error y recarga | `GET operations` |
| **domain/** | | |
| `operations.ts` | Tipos `Case`, `Data`, `View`. Cálculos de tableros: `metrics`, `aggregate`, `risk`, `duration`, `exportCases` | |
| `uploads.ts` | Límites de imágenes (`maxFiles` 4, `maxSize` 6 MB), tipo `Reading`, `checkFile`, `combineReadings` | |
| `questions.ts` | Preguntas de seguimiento del Experto (`question`) | |
| `library.ts` | Tipos de Fuentes y cambios, lector por capítulo y actualizaciones. `feeds` (fuentes que se pueden recargar y qué hace cada script), `newer`, `showCode`, `checkSummary`, `preparedLine` | |
| **services/** | | |
| `api.ts` | `api()`, `apiUrl()`, `headers()` (punto para la autenticación) y `errorMessage()`. Prefijo con `VITE_API_BASE` | backend |
| **views/** | | |
| `Trace.tsx` | Resumen, Expedientes, Flujo de etapas, Cumplimiento SLA, Fricciones e Histórico (una vista por `view`) | — (recibe `Data`) |
| `Chat.tsx` | Asistente AURA: conversaciones en la pestaña, sugerencias, copiar respuesta | `POST chat` |
| `Expert.tsx` | Experto arancelario: Análisis (texto, imágenes, búsqueda web, candidatas y ficha), pestañas | `catalog`, `analyze`, `image`, `web` |
| `Markets.tsx` | Rutas y reglas por destino (México, EE. UU., España) | `markets`, `route` |
| `Library.tsx` | Fuentes y cambios: panel «Actualizar fuentes», publicaciones y capítulos | `library`, `library/updates` |
| `Validation.tsx` | Mediciones de precisión | `evaluation` |
| `Gallery.tsx` | Banco de pruebas de imágenes. Solo con `pnpm pruebas`; no entra al build | `gallery` |
| `markets.css`, `gallery.css` | Estilos de esas vistas | |
| **components/** | | |
| `ui.tsx` | `Modal`, `Avatar`, `Status`, `Select`, `Empty` | |
| `Charts.tsx` | `Cards` (indicadores), `Activity` (área), `Donut`. Paletas de gráficas | |
| `ImageDrop.tsx` | Zona para soltar archivos, formatos aceptados y tarjeta de resultado por archivo | — (recibe callbacks) |
| `ExportCases.tsx` | Diálogo de exportación CSV, PDF y XML | `POST export/{formato}` |
| `Book.tsx` | Lector de capítulo «como libro» con anterior y siguiente, búsqueda y fracción resaltada | `library`, `library/{país}/{capítulo}` |
| `LegalNotes.tsx` | Notas legales relacionadas en la ficha de una fracción | `POST rag/search` |
| `Sources.tsx` | «Actualizar fuentes»: lista para elegir México, EE. UU. o España; Buscar novedades → Preparar (sin escribir) → confirmar adaptación al banco de datos → Aplicar. Recalcular el índice del asistente | `library/updates`, `/prepare`, `/apply`, `/rag` |
| `book.css`, `imageDrop.css` | Estilos de esos componentes | |

## Dónde cambiar cada cosa

| Quiero… | Archivo |
| --- | --- |
| Colores o tipografía | `styles.css` (`:root`) y paletas en `components/Charts.tsx` |
| Logo | `../public/aura.svg` |
| Agregar un módulo o departamento al menú lateral | `modules` en `main.tsx` |
| Agregar una vista de Trazabilidad (pestaña superior) | `views` en `main.tsx` y el tipo `View` en `domain/operations.ts` |
| Agregar una fuente a «Actualizar fuentes» | `feeds` en `domain/library.ts` y su búsqueda en el backend |
| Prefijo de la API, token o formato de errores | `services/api.ts` |
| Adaptar la respuesta de otro backend | nuevo `services/adapters.ts` que devuelva los tipos de `domain/` (ver guía de integración, sección 3) |
| Límites o formatos de imagen | `domain/uploads.ts` y `components/ImageDrop.tsx` |
| Una opción del menú | `main.tsx` y el tipo `View` en `domain/operations.ts` |
| Intervalo de actualización | vista Configuración en `main.tsx` |

## Reglas

1. Los tipos de `domain/` son el contrato con el backend. Si un backend responde distinto, se adapta en `services/`, no en las vistas.
2. Ninguna vista hace `fetch` directo: usa `api()` o, para archivos, `apiUrl()` con `headers()`.
3. No se renderiza HTML recibido del backend ni se guardan secretos en variables `VITE_*`.
4. Colores solo con variables de `styles.css`; no valores sueltos en componentes (salvo paletas de gráficas).
5. Verificación: `pnpm build` revisa tipos y genera `dist/`; `pnpm audit` revisa dependencias.
