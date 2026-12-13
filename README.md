# AURA · Front de plantilla

Panel operativo de CREA construido con React, TypeScript y Vite. El único departamento habilitado es CREA. El usuario de demostración y los nombres son ficticios.

## Ejecutar

Usa Node 22 y el [backend](https://github.com/alejandrozsh/Backend-de-plantilla) en 127.0.0.1:8000. En esta carpeta ejecuta lo siguiente.

```powershell
npm ci
npm run dev
```

Abre [AURA](http://127.0.0.1:5173). El proxy local redirige /api al backend. Para cambiar su dirección copia .env.example como .env y define AURA_BACKEND. En despliegue, sirve dist y configura un proxy de mismo origen para /api. No incluyas claves en variables VITE_* ni en public.

## Recorrido

1. **Resumen** muestra la carga actual, series de ingresos y cierres, estado por etapa y retrasos. Cambia el periodo de las tendencias. Las tarjetas muestran el último corte y la diferencia frente al primer punto. El inventario actual no se restringe por fecha de alta. Pulsa una tarjeta o una fila para investigar.
2. **Expedientes** permite buscar, filtrar y exportar la selección en CSV. Ctrl+K busca en todas las referencias. Las fechas se presentan en hora del centro de México.
3. **Flujo de etapas** permite seleccionar hitos y consultar horas, asignación, crédito, días libres, fin estimado, bloqueos y bitácora. El asistente flotante recibe la referencia.
4. **Cumplimiento SLA** compara cada etapa abierta con su límite. El indicador global exige que ninguna etapa se haya excedido. Un expediente bloqueado puede seguir dentro de plazo.
5. **Fricciones** destaca la etapa y el archivo que concentran más horas fuera del plazo en toda CREA. Pulsa el acceso a la etapa o filtra el listado por ese archivo. El panel suma horas excedidas en la etapa actual por responsable, archivo y causa. Las cifras describen asignaciones y no establecen culpabilidad. El **Histórico** cuenta expedientes terminados con atraso por cliente, mercancía y responsable de la etapa con mayor exceso. El semáforo incluye todos los cierres del periodo.
6. **Chat AURA** y el experto distinguen recortes en bruto de piezas de piel aprovechables y piden aclarar posibles errores de especie. El chat ofrece consultas predefinidas. El historial de hasta 20 conversaciones se mantiene en sessionStorage y envía los últimos cinco turnos. Elimina la charla desde la barra lateral si ya no la necesitas.
7. **Experto arancelario** busca fracciones y NICO, filtra por apartado, admite fotos y texto, y consulta fuentes públicas a petición. Verifica el contenido del campo de búsqueda antes de enviarlo. La sugerencia de Qwen es opcional.
8. En **Rutas y reglas** selecciona México, Estados Unidos o España y un código SA de seis dígitos. También puedes usar **Comparar por destino** en una fracción. La pantalla muestra opciones nacionales y fuentes para verificar. En **Validación** verás resultados, cobertura y límites de las pruebas de texto e imágenes.
9. **Configuración** controla la actualización de esta pestaña y guarda la preferencia en el navegador.

## Organización y ampliación

| Carpeta | Responsabilidad |
| --- | --- |
| src/domain | Tipos, cálculos históricos, filtros guiados y exportación |
| src/services | Transporte HTTP y errores |
| src/application | Lectura periódica, cancelación y estado |
| src/components | Gráficos, selectores y modales |
| src/views | Trazabilidad, chat y experto |
| src/main.tsx | Navegación, área y contexto del expediente |

Para agregar un área, proporciona un adaptador de lectura delimitado por departamento en el backend, valida el acceso allí y conecta el selector de áreas. Reutiliza los componentes de gráficas y separa las reglas de cada operación. Ver [conexión GCP](docs/GCP.md).

## Carga de archivos

En **Experto arancelario → Análisis** arrastra o selecciona hasta cuatro imágenes o PDF, con un máximo de 6 MB y 16 megapíxeles por imagen. El desplegable **Formatos compatibles** detalla las extensiones y los límites. Revisa el texto extraído antes de clasificar. Los fallos se muestran por archivo.

La galería de muestras se reserva para desarrollo. El [banco de pruebas](https://github.com/alejandrozsh/Backend-de-plantilla/tree/main/imagenes) explica cómo abrirla con **npm run pruebas** y una API de pruebas. El build de producción excluye la galería.

## Validar

```powershell
npm test
npm run build
```

Plantilla de desarrollo local. El perfil no implementa autenticación. Antes de usar información interna, integra identidad corporativa, autorización en servidor, auditoría, límites de exportación y las políticas de retención aprobadas.
