# Conectar el front de plantilla al backend de la empresa

Guía para usar este frontend con un backend propio de la empresa en lugar del backend de plantilla. El front no guarda datos ni hace cálculos de negocio: todo lo pide por HTTP con JSON. Si el backend de la empresa responde con los mismos contratos, el front funciona sin cambios. Si no, hay dos caminos (sección 3).

Todo lo que aparece aquí se comprobó contra el backend de plantilla el 14 de diciembre de 2026. Los ejemplos son respuestas reales recortadas.

## Índice

1. [Cómo habla el front con el backend](#1-cómo-habla-el-front-con-el-backend)
2. [Qué necesita cada pantalla](#2-qué-necesita-cada-pantalla)
3. [Dos formas de integrarlo](#3-dos-formas-de-integrarlo)
4. [Imágenes y PDF (prioridad)](#4-imágenes-y-pdf-prioridad)
5. [Contratos del resto de endpoints](#5-contratos-del-resto-de-endpoints)
6. [Errores, tiempos y seguridad](#6-errores-tiempos-y-seguridad)
7. [Autenticación](#7-autenticación)
8. [Desarrollo, build y despliegue](#8-desarrollo-build-y-despliegue)
9. [Colores y marca](#9-colores-y-marca)
10. [Lista de verificación](#10-lista-de-verificación)

---

## 1. Cómo habla el front con el backend

| Pieza | Archivo | Qué hace |
| --- | --- | --- |
| Cliente HTTP | `src/services/api.ts` | `api(ruta, cuerpo?)`: GET sin cuerpo, POST con JSON o con un archivo. Único lugar para prefijo, cabeceras y errores |
| Prefijo | `VITE_API_BASE` | Por omisión `/api/`. El navegador siempre llama al **mismo origen** |
| Proxy de desarrollo | `vite.config.ts` | Reenvía el prefijo a `AURA_BACKEND` (por omisión `http://127.0.0.1:8000`) y, si hace falta, lo reescribe con `AURA_BACKEND_PATH` |
| Tipos | `src/domain/*.ts` y la parte alta de cada vista | La forma exacta de cada respuesta, en TypeScript |

Reglas que asume el front:

- **JSON en UTF-8**, con nombres de campo en inglés o español tal como aparecen en esta guía (no se transforman).
- **Fechas ISO 8601** con zona (`2026-12-14T06:42:00+00:00` o `...Z`). El front las muestra en hora del centro de México.
- **Horas como número decimal** (`8.47` = 8 h 28 min).
- **Errores** con código HTTP distinto de 2xx y un cuerpo con `detail`, `message` o `error` (sección 6).
- **Mismo origen**: el front no hace CORS. En producción, el servidor web sirve `dist/` y pasa el prefijo de la API al backend.

## 2. Qué necesita cada pantalla

| Pantalla | Endpoints | Si falta |
| --- | --- | --- |
| Resumen, Expedientes, Flujo de etapas, Cumplimiento SLA, Fricciones, Histórico | `GET operations` | Aviso «No se pudo actualizar la operación». Es el contrato más importante |
| Exportar (CSV, PDF, XML) | `POST export/{csv\|pdf\|xml}` | Error en el diálogo. Se puede generar en el navegador (sección 5.3) |
| Asistente AURA | `POST chat` | Mensaje «Se interrumpió la consulta» |
| Experto arancelario → Análisis | `GET catalog`, `POST analyze`, **`POST image`**, `POST web`, `POST rag/search` | Sin `catalog` la vista avisa; sin `image` cada archivo muestra su error; sin `rag/search` la ficha omite las notas legales |
| Experto → Rutas y reglas | `GET markets`, `POST route` | Error en la vista |
| Experto → Capítulos y Fuentes y cambios | `GET library`, `GET library/{país}/{capítulo}`, `GET`/`POST library/updates`, `POST library/updates/prepare`, `/apply`, `/rag` | Error en la vista. Los de `library/updates` son opcionales |
| Experto → Validación | `GET evaluation` | «Mediciones no disponibles» |
| Experto → Pruebas (solo `pnpm pruebas`) | `GET gallery`, `GET gallery/{id}` | No aparece en producción |

**Mínimo para un piloto de trazabilidad:** `operations` y `chat`. **Mínimo para el experto arancelario:** `catalog`, `analyze` e `image`.

## 3. Dos formas de integrarlo

### Opción A · Adaptador en el backend (recomendada)

Publica en el backend de la empresa (o en un servicio pequeño delante de él) las rutas de esta guía con los mismos JSON. El front no se toca y las pruebas de contrato de la sección 10 sirven tal cual. Es lo más limpio: el front sigue siendo una plantilla y la lógica de la empresa queda en el servidor.

Si las rutas existen con otro prefijo, no hace falta renombrarlas:

```env
# .env del front (desarrollo)
AURA_BACKEND=https://api.interna.empresa.local
AURA_BACKEND_PATH=/aura/v1      # el navegador pide /api/operations y el proxy lo manda a /aura/v1/operations
```

En producción la misma reescritura se hace en el servidor web (sección 8).

### Opción B · Adaptar en el front

Si el backend ya existe y no se puede cambiar, transforma las respuestas en un solo lugar. Ejemplo para `operations` cuando la empresa devuelve otros nombres:

```ts
// src/services/adapters.ts
import type { Data } from "../domain/operations";
export function toOperations(raw: EmpresaOperaciones): Data {
  return {
    time: raw.generado,
    demo: false,
    stages: raw.etapas.map((e) => e.nombre),
    roles: raw.etapas.map((e) => e.puesto),
    means: raw.etapas.map((e) => e.promedioHoras),
    rows: raw.expedientes.map(toCase),
  };
}
```

Y en `src/application/useOperations.ts` cambia `api<Data>("operations")` por `api<EmpresaOperaciones>("ruta-de-la-empresa").then(toOperations)`. Repite el patrón por endpoint. Mantén los tipos de `src/domain` como el contrato del front: así las vistas no cambian.

## 4. Imágenes y PDF (prioridad)

Pantalla: **Experto arancelario → Análisis → «Arrastra imágenes o PDF aquí»**. Componente `src/components/ImageDrop.tsx`, lógica en `src/views/Expert.tsx` (función `read`) y reglas en `src/domain/uploads.ts`.

### 4.1 Flujo en el navegador

1. El usuario suelta o elige hasta **4 archivos** (`maxFiles`).
2. El front rechaza sin llamar al backend los vacíos y los de más de **6 MB** (`maxSize`, `checkFile`).
3. Envía **un archivo por petición, en serie** (el OCR procesa una imagen a la vez). Cada archivo muestra su resultado o su error.
4. Une los textos de todos los resultados en la descripción (máximo 1 500 caracteres), junta códigos de barras, objetos y alternativas, y marca «revisar» si algún archivo lo pide (`combineReadings`).
5. El usuario corrige el texto y pulsa **Analizar**, que llama a `POST analyze`.

### 4.2 Petición `POST {prefijo}image`

| Aspecto | Valor |
| --- | --- |
| Cuerpo | **Los bytes del archivo tal cual** (no `multipart/form-data`, no base64) |
| `Content-Type` | El tipo del archivo (`image/jpeg`, `application/pdf`…); `application/octet-stream` si el navegador no lo sabe |
| Tamaño | Hasta 6 MB. El backend debe responder **413** si se excede |
| Tiempo máximo | 125 s por archivo |
| Formatos que ofrece el selector | JPG, JPEG, JFIF, PNG, WebP, HEIC, HEIF, AVIF, GIF, TIFF, BMP, DIB, JPEG 2000, ICO, PCX, TGA, QOI, PNM, PSD, SVG y PDF (`accept` en `ImageDrop.tsx`) |

El backend debe **detectar el formato por el contenido**, no por el nombre. El de plantilla limita a 16 megapíxeles y, en PDF y secuencias, analiza solo la primera página.

### 4.3 Respuesta (`Reading`, en `src/domain/uploads.ts`)

Respuesta real del backend de plantilla a una etiqueta PNG:

```json
{
  "text": "CAFE VERACRUZ Tostado y molido 500 g Hecho en Mexico",
  "score": 94,
  "review": true,
  "reasons": ["Hay lecturas alternativas. Verifica los caracteres."],
  "alternatives": ["CAFE VERACRUZ Tostado y molido 500 gy Hecho en Mexico"],
  "objects": [],
  "barcodes": [],
  "kind": "etiqueta",
  "format": "PNG",
  "preview": "data:image/jpeg;base64,/9j/4AAQSkZJRgABA…"
}
```

| Campo | Tipo | Uso en el front |
| --- | --- | --- |
| `text` | string | Texto leído. Se agrega a la descripción del producto. Máximo útil: 900 caracteres |
| `score` | número 0–100 | Confianza del OCR. Se muestra junto al archivo. **No es probabilidad de acierto arancelario** |
| `review` | boolean | `true` pide al usuario confirmar la lectura antes de clasificar (y se envía como `unreadable` a `analyze`) |
| `reasons` | string[] | Motivos de revisión, en lenguaje para el usuario («PDF · Se analizó la página 1 de 3. Confirma la información.») |
| `objects` | string[] | Categorías visuales cuando hay poco texto («teléfono inteligente»). Se ofrecen como sugerencias |
| `barcodes` | string[] | EAN-8, EAN-13, UPC (8, 12 a 14 dígitos). Se muestran para buscar el producto en internet |
| `alternatives` | string[] | Lecturas alternativas de palabras dudosas (máximo 3 por archivo) |
| `fields` | objeto opcional | Datos de planos técnicos: `name` (pieza), `material`, `dimension` (cota), `scale`. Cada uno se muestra con su etiqueta |
| `format` | string | Formato detectado («JPEG», «PNG», «PDF», «SVG»…). Informativo |
| `kind` | string opcional | Tipo de documento detectado («etiqueta», «plano»). Informativo, el front no lo usa |
| `pages` | número opcional | Páginas del PDF |
| `preview` | string | Miniatura como **data URL** (`data:image/jpeg;base64,…`), máximo 420 × 250. Si tu backend no la genera, envía `""` y el front no muestra imagen |

Campos que el front **exige**: `text`, `score`, `review`, `objects`, `barcodes`, `alternatives`, `reasons`, `format`, `preview`. Si el backend de la empresa no tiene alguno, envíalo vacío (`""`, `[]`, `false`, `0`), no lo omitas.

### 4.4 Errores de imagen

| Caso | Código | `detail` que verá el usuario |
| --- | --- | --- |
| Archivo vacío | 422 | «El archivo está vacío.» |
| Más de 6 MB | 413 | «Máximo 6 MB por archivo.» |
| Más de 16 megapíxeles | 413 | «Máximo 16 megapíxeles. Reduce la resolución de la imagen.» |
| Imagen diminuta | 422 | «La imagen es demasiado pequeña para leerla.» |
| Archivo dañado o formato no reconocido | 422 | «Archivo dañado o formato incompatible. Prueba con PNG, JPG o PDF.» |

El mensaje aparece en la tarjeta del archivo, así que escríbelo para el usuario final.

### 4.5 Si el backend de la empresa recibe `multipart/form-data`

Cambia solo la llamada en `Expert.tsx` (función `read`):

```ts
const form = new FormData();
form.append("file", file, file.name);
const res = await fetch(apiUrl("image"), { method: "POST", body: form, credentials: "same-origin", headers: headers() });
if (!res.ok) throw new Error(errorMessage(await res.json().catch(() => null)));
const result = (await res.json()) as Reading;
```

No pongas `Content-Type` a mano con `FormData`: el navegador agrega el `boundary`. Importa `apiUrl`, `headers` y `errorMessage` de `src/services/api.ts`.

### 4.6 Si el OCR de la empresa devuelve otra forma

Convierte su respuesta a `Reading` (opción B de la sección 3). Equivalencias típicas:

| Respuesta típica | `Reading` |
| --- | --- |
| `lines[].text` | `text` = líneas unidas con espacio |
| `confidence` 0–1 | `score` = `Math.round(confidence * 100)` |
| `warnings[]` | `reasons`; `review` = `reasons.length > 0` |
| Sin miniatura | `preview: ""` |
| Sin códigos de barras | `barcodes: []` |

### 4.7 Ajustar límites

Si el backend acepta otros límites, cámbialos en ambos lados:

- `src/domain/uploads.ts`: `maxFiles` y `maxSize`.
- `src/components/ImageDrop.tsx`: `accept` y el texto de «Formatos compatibles».

## 5. Contratos del resto de endpoints

Las rutas son relativas al prefijo (`/api/` por omisión). «Front» indica el archivo que la usa.

### 5.1 `GET operations` · trazabilidad completa

Front: `src/application/useOperations.ts`, tipos en `src/domain/operations.ts`. Se pide al abrir y cada 60 s (configurable en **Configuración**). Tiempo máximo: 55 s.

```json
{
  "time": "2026-12-14T06:42:00+00:00",
  "demo": false,
  "stages": ["Alta", "Proforma", "Glosa", "Pago", "Despacho", "Facturación", "Liquidación"],
  "roles": ["Ejecutivo de cuenta", "Documentación", "Glosa", "Tesorería", "Operación", "Facturación", "Cobranza"],
  "means": [2, 12, 11, 6, 19, 5, 3],
  "rows": [
    {
      "ref": "CR-261213-001",
      "client": "Grupo Horizonte",
      "cargo": "Textiles",
      "operation": "Exportación",
      "customs": "Manzanillo",
      "file": "Guía de embarque.pdf",
      "credit": 16,
      "red": false,
      "reason": "",
      "events": [
        { "start": "2026-12-13T19:42:00Z", "end": "2026-12-13T21:15:00Z", "owner": "Camila León", "parallel": false, "blocked_at": null },
        { "start": "2026-12-13T21:15:00Z", "end": null, "owner": "Emilio Reyes", "parallel": false, "blocked_at": null }
      ],
      "idx": 1,
      "hours": [1.55, 8.47],
      "limits": [8, 48, 48, 24, 168, 24, 24],
      "state": "En tiempo",
      "eta": "2026-12-16T01:43:12+00:00",
      "free": 8.5,
      "delay": 0,
      "done": false,
      "late": false
    }
  ],
  "bottlenecks": {
    "total": 175.7,
    "stages": [{ "name": "Glosa", "active": 45, "blocked": 11, "overdue": 5, "excess": 94.45 }],
    "files": [{ "name": "Pedimento.xml", "overdue": 5, "excess": 48.17 }]
  }
}
```

| Campo | Regla |
| --- | --- |
| `time` | Corte de los datos. Los periodos (24 h, 7, 14, 30 días) se calculan desde aquí |
| `demo` | `true` muestra «Simulación»; `false`, «Uso interno» |
| `stages`, `roles`, `means`, `limits` | Mismo orden y longitud. `means` y `limits` en horas |
| `rows[].ref` | Único. Patrón `^[A-Z0-9-]{6,20}$` (lo valida `chat`) |
| `rows[].events` | Una entrada por etapa iniciada, en orden. `end: null` = en curso. `owner` = responsable. `blocked_at` = fecha de bloqueo o `null` |
| `rows[].idx` | Índice de la etapa actual en `stages` |
| `rows[].hours` | Horas por etapa iniciada (misma longitud que `events`) |
| `rows[].state` | Uno de: `En tiempo`, `En riesgo`, `Bloqueado`, `Finalizado` (definen color y filtros) |
| `rows[].delay` | Horas fuera del plazo en la etapa actual (0 si no hay) |
| `rows[].free`, `credit` | Días libres y días de crédito |
| `rows[].red` | Semáforo aduanal en rojo |
| `rows[].reason` | Motivo de bloqueo o riesgo; `""` si no hay |
| `bottlenecks` | Opcional. Si falta, **Fricciones** oculta el resumen de mayor retraso; el resto de las vistas se calcula con `rows` |

Si `rows` o `stages` faltan, el front trata la respuesta como error.

### 5.2 `POST chat` · asistente

Front: `src/views/Chat.tsx`.

```json
// Petición
{ "message": "¿Qué expedientes están retrasados?", "ref": "CR-261213-001", "history": [{ "role": "user", "content": "Resume este expediente" }] }
// Respuesta
{ "text": "Hay 24 expedientes bloqueados o fuera de plazo.\n• CR-261210-017 · Glosa · 32.31 h de exceso" }
```

- `message`: 1 a 800 caracteres. `ref`: opcional, el expediente desde el que se abrió el chat. `history`: hasta 5 turnos previos del usuario.
- `text`: texto plano. Respeta saltos de línea y `**negritas**`. No renderiza HTML ni Markdown completo (por seguridad).

### 5.3 `POST export/{csv|pdf|xml}` · descarga

Front: `src/components/ExportCases.tsx`. Responde **el archivo** (no JSON) con su `Content-Type`; el front lo descarga como `AURA-CREA-AAAA-MM-DD.{csv|pdf|xml}`.

```json
{
  "time": "2026-12-14T00:00:00Z", "demo": false, "view": "Expedientes",
  "rows": [{ "referencia": "CR-1", "cliente": "A", "archivo": "f.pdf", "responsable": "X", "etapa": "Alta",
             "estado": "En tiempo", "exceso_horas": 0, "credito_dias": 10, "motivo": "" }]
}
```

Máximo 5 000 filas. Si el backend de la empresa no exporta, CSV y XML pueden generarse en el navegador con `exportCases` de `src/domain/operations.ts`; el PDF conviene dejarlo en el servidor.

### 5.4 `GET catalog` · metadatos del experto

Front: `Expert.tsx` (tipo `Meta`). Campos usados: `version`, `count`, `nicos`, `source`, `base`, `annex`, `changes[]` (`date`, `url`, `summary`), `provider` y `experts[]` (`chapter`, `name`, `field`, `page`, `enabled`, `count`).

### 5.5 `POST analyze` · clasificación

```json
// Petición
{ "query": "Café Veracruz tostado sin descafeinar", "prefix": "", "model": false, "unreadable": false }
```

- `query`: hasta 1 500 caracteres. `prefix`: capítulo o partida para acotar (`""`, `"09"`, `"0901"`…, pares de dígitos). `model`: `true` cuando el usuario pide «Revisar con Qwen». `unreadable`: viene de `review` de las imágenes.
- Sin `query` ni `prefix`: **422** «Indica una descripción o un capítulo.»

```json
// Respuesta (recortada)
{
  "rows": [{
    "code": "0901.21.02", "description": "Café Veracruz.", "unit": "Kg", "igi": "45", "ige": "Ex.",
    "nico": { "00": "Café Veracruz." }, "annex": 30, "mentions": {},
    "heading": "Café, incluso tostado o descafeinado; …", "sub": "Sin descafeinar.",
    "verify": ["tostado", "sin descafeinar"], "pending": null
  }],
  "suggestion": "0901.21.02",
  "nico": "00",
  "reason": "Café tostado sin descafeinar…",
  "review": false,
  "modelUsed": false,
  "options": [],
  "expert": { "chapter": "09", "name": "Café, té y especias", "field": "Especie, presentación y tratamiento", "enabled": true, "count": 57, "page": 49 },
  "guide": {
    "explanation": "…", "engine": "prolog",
    "choices": [{ "label": "Descafeinado", "query": "café tostado descafeinado" }],
    "sources": [{ "label": "SNICE · Fracciones y NICO", "url": "https://www.snice.gob.mx/…" }]
  }
}
```

| Campo | Uso |
| --- | --- |
| `rows` | Fracciones candidatas, en orden. `igi`/`ige` como texto (`"45"`, `"Ex."`, `"Prohibida"`) |
| `suggestion` / `nico` | Propuesta destacada. `null` si no hay |
| `options` | Botones para acotar por capítulo (`label`, `prefix`) |
| `guide` | Opcional. Explicación, preguntas de seguimiento (`choices`) y fuentes. Si viene, el front no hace sus propias preguntas |
| `review` | Pide revisión humana |
| `pending` | Opcional por fila: arancel publicado en el DOF que el Excel del SNICE aún no refleja (`igi`, `date`, `effective`, `url`) |

### 5.6 `POST web` · búsqueda de producto

`{ "query": "7501234567890", "food": false }` → `[{ "title": "…", "url": "https://…", "excerpt": "…" }]` (máximo 5). `food: true` consulta Open Food Facts.

### 5.7 `POST rag/search` · notas legales en la ficha de la fracción

Front: `src/components/LegalNotes.tsx`.

```json
// Petición
{ "query": "Café Veracruz tostado", "chapter": "09", "kinds": ["nota", "regla"], "k": 3 }
// Respuesta
{ "modo": "híbrido", "detalle": "…", "fragmentos": 8749,
  "hits": [{ "id": "nota:cap09:notas:1", "kind": "nota", "title": "Capítulo 09 · … · Nota 1", "text": "…", "chapter": "09", "url": "https://…#page=49" }] }
```

Solo usa `hits[].title`, `text` y `url`. Si el endpoint no existe, la sección no aparece.

### 5.8 `GET markets` y `POST route` · rutas y reglas

```json
// GET markets
{ "MX": { "name": "México", "system": "TIGIE", "edition": "SNICE · 14 oct 2026", "cut": "2026-10-14", "source": "https://…", "count": 8103 }, "US": { … }, "ES": { … } }
// POST route
{ "destination": "US", "origin": "MX", "dispatch": "MX", "viaUS": false, "preference": true, "proof": true, "entry": "2026-12-14", "hs": "090121" }
// Respuesta
{ "market": { … }, "hs": "090121",
  "lines": [{ "code": "0901210015", "path": ["Coffee…", "Coffee, roasted:"], "base": "" }],
  "checks": [{ "title": "Revisión de vigencia", "text": "…", "url": "https://…", "priority": true }] }
```

`origin` y `dispatch`: `MX`, `US`, `ES`, `CA`, `CN`, `EU`, `OTHER` o `UNKNOWN`. `hs`: 6 dígitos.

### 5.9 Biblioteca de fuentes

| Ruta | Respuesta |
| --- | --- |
| `GET library` | `{ checked, countries: { MX\|ES\|US: { name, system, edition, cut, source, chapters: [{id, title, n}], events: [{date, title, body, links: [{label, url}], loaded}] } } }` |
| `GET library/{país}/{capítulo}` | `{ chapter, title, edition, country, prev, next, links, rows: [{ code, path[], nico?, url?, mentions? }] }`. 404 si el capítulo no está |
| `GET library/updates` | Última búsqueda o `null` |
| `POST library/updates` | Cuerpo `{ countries: ["MX","US","ES"] }` (las fuentes marcadas). Responde `{ checked, countries: { MX\|US\|ES: { source, url, status: "al día"\|"nuevo"\|"error", loaded, latest, error?, new: [{ date, title, url, command?, file?, fracciones: [{ code, page, description, igi, known }] }] } } }`. Los países no elegidos conservan la búsqueda anterior |
| `POST library/updates/prepare` | Cuerpo `{ countries }` con novedades. Descarga y compara **sin escribir**: `{ prepared, items: [{ country, title, url, kind: "snice"\|"dof"\|"hts"\|"nc"\|"manual"\|"error", error?, report? }] }` |
| `POST library/updates/apply` | Escribe lo preparado: `{ applied: [{ title, kind }], restart, rag }`. `restart: true` si cambió el índice de EE. UU. o España |
| `POST library/updates/rag` | Recalcula el índice del asistente con lo que ya hay en la base: `{ state }` |

**Antes de conectar preparar y aplicar a la base de la empresa.** La interfaz muestra el aviso y pide confirmar que el script está adaptado. Del lado del backend:

1. Compara el formato del banco de datos con el de la plantilla (`knowledge/NN/catalog.json`, `sources.json`, `markets/<país>.jsonl` con `[código, [ruta], tasa]`). Si difieren, escribe un adaptador que traduzca al formato de la empresa en lugar de copiar los archivos tal cual.
2. Conserva las reglas de la plantilla: preparar nunca escribe, se valida antes de reemplazar (mínimo de códigos, sin duplicados) y se respalda el índice anterior (`US.previous.jsonl`).
3. Prueba primero contra una copia de la base. Si algo no cuadra, el paso falla sin escribir.
4. **EE. UU.:** la búsqueda trae `file` (JSON de la revisión del HTS). **España:** `file` es el Excel de estructura de la NC del año, y solo aparece cuando esa edición ya se aplica; los reglamentos de clasificación llegan como `kind: "manual"` y se revisan en el enlace.

Tipos completos en `src/domain/library.ts`.

### 5.10 `GET evaluation` · validación

Opcional. Tipo `Report` en `src/views/Validation.tsx`. Si no existe, la pestaña dice «Mediciones no disponibles».

## 6. Errores, tiempos y seguridad

**Formato de error.** `errorMessage()` en `src/services/api.ts` muestra al usuario, en este orden: `detail` (texto o lista de `{msg}` de FastAPI), `message` o `error`. Cualquier otro cuerpo muestra un mensaje genérico. Escribe los mensajes para el usuario final, en español.

**Códigos.** 2xx = éxito; 413 tamaño; 422 validación; 409 operación ya en curso; 503 servicio externo caído. El front no reintenta automáticamente.

**Tiempos máximos del front.** 125 s por petición, 55 s para `operations`, 90 s para exportar. Ajusta el backend para responder antes o devolver un error claro.

**Lo que el backend debe garantizar** (el front no lo puede hacer):

- Validar y limitar todas las entradas (tamaño, longitud, patrones) aunque el front ya las revise.
- Detectar el formato de los archivos por contenido y no guardar archivos de usuarios salvo que una política lo pida.
- Responder con `Cache-Control: no-store` los datos operativos.
- Rechazar peticiones de otros sitios (el de plantilla devuelve 403 si `Sec-Fetch-Site: cross-site`) y aceptar solo los hosts esperados.
- No exponer trazas internas en `detail`.

**Lo que el front ya hace:** no usa `innerHTML` ni renderiza HTML del backend, abre enlaces externos con `noopener noreferrer`, no guarda secretos y no incluye claves en variables `VITE_*` (quedan visibles en el navegador).

## 7. Autenticación

El front de plantilla no tiene inicio de sesión. Hay dos opciones, ambas sin tocar las vistas:

1. **Cookie de sesión del dominio (recomendada).** Si el portal de la empresa ya autentica y emite una cookie `HttpOnly; Secure; SameSite=Lax` en el mismo dominio, no hay que hacer nada: `api()` envía las cookies (`credentials: "same-origin"`).
2. **Token en cabecera.** Agrégalo en `headers()` de `src/services/api.ts`, que usan todas las peticiones (incluidas exportación y galería):

   ```ts
   export function headers(extra: Record<string, string> = {}) {
     const token = sessionStorage.getItem("token"); // o tu proveedor de identidad
     return token ? { ...extra, Authorization: `Bearer ${token}` } : { ...extra };
   }
   ```

   Si el backend responde 401, redirige al inicio de sesión desde `api()`.

El usuario de la barra lateral («Alex Rivera · Analista · Demo») es fijo en `src/main.tsx`; sustitúyelo por los datos de la sesión cuando exista un endpoint de perfil.

## 8. Desarrollo, build y despliegue

```powershell
pnpm install --frozen-lockfile
Copy-Item .env.example .env        # y ajusta AURA_BACKEND / AURA_BACKEND_PATH
pnpm dev                            # http://127.0.0.1:5173
pnpm build                          # genera dist/
pnpm audit
```

`dist/` son archivos estáticos. Sírvelos con cualquier servidor web y pasa el prefijo al backend. Ejemplo con Nginx:

```nginx
location / {
  root /srv/aura/dist;
  try_files $uri /index.html;
}
location /api/ {
  proxy_pass http://backend-interno:8000/aura/v1/;   # la barra final reescribe /api/ → /aura/v1/
  proxy_set_header Host $host;
  client_max_body_size 7m;                            # imágenes de hasta 6 MB
  proxy_read_timeout 130s;
}
```

En IIS se hace lo mismo con URL Rewrite y ARR. La galería de pruebas no entra al build de producción.

## 9. Colores y marca

El tema es claro, con el azul de la empresa como referencia (no es el manual de marca). Todos los colores son variables en `:root` de `src/styles.css`:

| Variable | Valor | Uso |
| --- | --- | --- |
| `--bg` / `--panel` / `--soft` / `--raised` | `#f3f6fa` / `#ffffff` / `#f7f9fc` / `#edf2f9` | Fondo, tarjetas, campos y estados al pasar el cursor |
| `--border` / `--border-strong` | `#e0e6ef` / `#c8d2e0` | Bordes |
| `--text` / `--text-2` / `--muted` | `#142033` / `#334155` / `#5c6879` | Texto principal, secundario y de apoyo (contraste AA sobre blanco) |
| `--accent` / `--accent-strong` / `--tint` | `#0a55b8` / `#08439a` / `#e8f0fb` | Botón principal, enlaces, selección |
| `--navy` | `#0b1f44` | Tooltips de gráficas |
| `--green`, `--red`, `--orange`, `--sky`, `--rose` y sus `-tint` | | Estados y etiquetas |

Las gráficas tienen su paleta en `src/components/Charts.tsx` y el logotipo en `public/aura.svg`. Para aplicar el manual oficial basta cambiar esos valores.

## 10. Lista de verificación

Antes de dar por conectada cada pantalla:

- [ ] `GET {prefijo}operations` devuelve `rows` y `stages`; `stages`, `roles`, `means` y `limits` tienen la misma longitud; `hours` y `events` coinciden por expediente; `state` usa los cuatro valores.
- [ ] Las fechas traen zona horaria y se ven bien en hora de México.
- [ ] `POST {prefijo}image` con un JPG, un PNG, un PDF de varias páginas, un archivo de 7 MB y un archivo vacío: los tres primeros devuelven `Reading` completo; los dos últimos, 413 y 422 con mensaje legible.
- [ ] Cuatro imágenes a la vez: cada una muestra su resultado y el texto combinado llega a la descripción.
- [ ] `POST {prefijo}analyze` con texto y con solo `prefix`; sin ambos responde 422.
- [ ] `POST {prefijo}chat` con y sin `ref`.
- [ ] Exportar en los tres formatos descarga un archivo que abre.
- [ ] Un error del backend muestra su `detail` (o `message`) al usuario, no un mensaje técnico.
- [ ] Con la sesión vencida, el backend responde 401 y el usuario vuelve a iniciar sesión.
- [ ] `pnpm build` y `pnpm audit` sin errores.

Prueba rápida de contratos desde PowerShell:

```powershell
$api = "http://127.0.0.1:5173/api"
Invoke-RestMethod "$api/operations" | Select-Object time, demo, @{n="expedientes";e={$_.rows.Count}}
Invoke-RestMethod "$api/analyze" -Method Post -ContentType "application/json" -Body '{"query":"café veracruz tostado","prefix":""}'
Invoke-RestMethod "$api/image" -Method Post -ContentType "image/jpeg" -InFile .\etiqueta.jpg
```
