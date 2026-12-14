import { useState, useEffect } from "react";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ScanLine,
  CircleCheck,
  CircleAlert,
  Maximize2,
} from "lucide-react";
import { api, apiUrl, headers } from "../services/api";
import { Modal } from "../components/ui";
import "./gallery.css";
const kinds = {
  planos: "Planos",
  fotos: "Fotos",
  etiquetas: "Etiquetas",
  borrosas: "Borrosas",
  planos_incompletos: "Planos incompletos",
  comprimidas: "Comprimidas",
  preguntas: "Preguntas",
};
type Kind = keyof typeof kinds;
type Sample = {
  reference: string;
  observed: string;
  id: string;
  chapter: string;
  label: string;
  kind: Kind;
  available: boolean;
  hit: boolean;
  source?: string;
};
type Stats = { n: number; correct: number; before: number };
type Dataset = {
  items: Sample[];
  stats: Record<Kind, Stats>;
  routing: Stats;
  questions: Stats;
  transfer: Record<"clara" | "difusa", Stats>;
  validation: { correct: number; answered: number; cases: number };
};
const goals: Record<Kind, string> = {
  planos: "Extraer nombre, material y cota. Confirmar medidas y función.",
  planos_incompletos:
    "Detectar que faltan datos de la pieza y solicitar confirmación.",
  preguntas:
    "Proponer la fracción esperada o solicitar información cuando falten datos.",
  fotos:
    "Leer la marca completa en el envase. Hay cinco productos con tres variantes cada uno.",
  etiquetas: "Transcribir la etiqueta completa.",
  borrosas: "Transcribir el texto completo y pedir confirmación.",
  comprimidas: "Leer todas las palabras pese a la compresión JPEG.",
};
const order = Object.keys(kinds) as Kind[];
const pageSize = 6;
function preview(s: Sample) {
  if (!s.available) return <span>Copia local pendiente</span>;
  return s.kind === "preguntas" ? (
    <span>{s.label}</span>
  ) : (
    <img
      src={apiUrl("gallery/" + s.id)}
      alt={kinds[s.kind] + " · capítulo " + s.chapter}
    />
  );
}
export default function Gallery({
  chapters,
  load,
}: {
  chapters: { chapter: string; name: string }[];
  load: (input: string | File) => void;
}) {
  const [data, set] = useState<Dataset>(),
    [error, fail] = useState(""),
    [chapter, pick] = useState(""),
    [kind, filter] = useState<Kind | "">(""),
    [status, select] = useState(""),
    [page, go] = useState(0),
    [current, show] = useState<Sample>(),
    [loading, busy] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    api<Dataset>("gallery", undefined, controller.signal)
      .then(set)
      .catch((e) => {
        if (!controller.signal.aborted) fail(e.message);
      });
    return () => controller.abort();
  }, []);
  if (!data)
    return <p role="status">{error || "Abriendo el banco de pruebas…"}</p>;
  const filtered = data.items.filter(
    (s) =>
      (!chapter || s.chapter === chapter) &&
      (!kind || s.kind === kind) &&
      (!status || (status === "hit" ? s.hit : !s.hit)),
  );
  const groups = order.map((k) => filtered.filter((s) => s.kind === k));
  const sorted = Array.from(
    { length: Math.max(...groups.map((g) => g.length)) },
    (_, i) => groups.map((g) => g[i]).filter(Boolean),
  ).flat();
  const pages = Math.max(1, Math.ceil(sorted.length / pageSize)),
    v = data.validation;
  async function test(s: Sample) {
    if (s.kind === "preguntas") {
      load(s.label);
      return;
    }
    busy(true);
    fail("");
    try {
      const response = await fetch(apiUrl("gallery/" + s.id), {
        credentials: "same-origin",
        headers: headers(),
        signal: AbortSignal.timeout(20000),
      });
      if (!response.ok)
        throw Error("Verifica la copia local del archivo y su huella.");
      const image = await response.blob();
      load(
        new File(
          [image],
          image.type === "image/png" ? "muestra.png" : "muestra.jpg",
          { type: image.type },
        ),
      );
    } catch (e) {
      fail((e as Error).message);
    } finally {
      busy(false);
    }
  }
  return (
    <section className="sampleLab">
      <header>
        <div>
          <h2>Imágenes por capítulo</h2>
          <p>
            Pruebas de desarrollo ·{" "}
            {data.items.filter((x) => x.kind !== "preguntas").length} imágenes y{" "}
            {data.questions.n} preguntas
          </p>
        </div>
        <div className="sampleMetrics">
          <div>
            <b>
              {data.routing.correct}/{data.routing.n}
            </b>
            Capítulos
          </div>
          <div>
            <b>
              {v.correct}/{v.answered}
            </b>
            Fracciones acertadas
          </div>
          <div>
            <b>
              {v.answered}/{v.cases}
            </b>
            Consultas respondidas
          </div>
        </div>
      </header>
      <div className="kindStrip">
        {order.map((k) => (
          <button
            key={k}
            aria-pressed={kind === k}
            onClick={() => {
              filter(k === kind ? "" : k);
              go(0);
            }}
          >
            {kinds[k]}
            <strong>
              {data.stats[k].correct}/{data.stats[k].n}
            </strong>
          </button>
        ))}
      </div>
      <div className="sampleControls">
        <select
          aria-label="Capítulo"
          value={chapter}
          onChange={(e) => {
            pick(e.target.value);
            go(0);
          }}
        >
          <option value="">Todos los capítulos</option>
          {[...new Set(data.items.map((s) => s.chapter))].sort().map((ch) => (
            <option key={ch} value={ch}>
              {ch} ·{" "}
              {chapters.find((c) => c.chapter === ch)?.name || "Capítulo " + ch}
            </option>
          ))}
        </select>
        <select
          aria-label="Resultado"
          value={status}
          onChange={(e) => {
            select(e.target.value);
            go(0);
          }}
        >
          <option value="">Todos los resultados</option>
          <option value="miss">Con errores</option>
          <option value="hit">Aciertos</option>
        </select>
        <span aria-live="polite">{filtered.length} casos</span>
        <button
          className="btn"
          onClick={() => {
            pick("");
            filter("");
            select("");
            go(0);
          }}
        >
          Limpiar filtros
        </button>
      </div>
      <p>
        {kind
          ? goals[kind]
          : "Elige una muestra para ver qué se evaluó y volver a probarla en el experto."}{" "}
        Los resultados guardados pertenecen a la última evaluación.
      </p>
      <div className="sampleGrid">
        {sorted.slice(page * pageSize, (page + 1) * pageSize).map((s) => (
          <button
            key={s.id}
            className="sampleCard panel"
            onClick={() => {
              show(s);
              fail("");
            }}
          >
            <div className="samplePreview">
              {preview(s)}
              <Maximize2 size={14} />
            </div>
            <div className="sampleLegend">
              <span>
                Cap. {s.chapter} · {kinds[s.kind]}
              </span>
              {s.hit ? (
                <small>
                  <CircleCheck size={14} />
                  Acierto
                </small>
              ) : (
                <small className="sampleMiss">
                  <CircleAlert size={14} />
                  Error
                </small>
              )}
            </div>
          </button>
        ))}
      </div>
      {!filtered.length && (
        <p>No hay muestras para estos filtros. Prueba otro capítulo o tipo.</p>
      )}
      <footer>
        <span>
          Serie histórica de {v.cases} consultas · {v.cases - v.answered}{" "}
          quedaron en revisión.
        </span>
        <button
          className="btn"
          disabled={!page}
          aria-label="Anterior"
          onClick={() => go(page - 1)}
        >
          <ChevronLeft size={16} />
        </button>
        {page + 1} / {pages}
        <button
          className="btn"
          aria-label="Siguiente"
          disabled={page + 1 >= pages}
          onClick={() => go(page + 1)}
        >
          <ChevronRight size={16} />
        </button>
      </footer>
      <p>
        Prueba adicional con otra tipografía y textos nuevos ·{" "}
        {data.transfer.clara.correct}/{data.transfer.clara.n} lecturas nítidas y{" "}
        {data.transfer.difusa.correct}/{data.transfer.difusa.n} borrosas
        exactas. Confirma las cifras y negaciones antes de continuar.
      </p>
      {current && (
        <Modal
          title={"Capítulo " + current.chapter + " · " + kinds[current.kind]}
          close={() => {
            if (!loading) show(undefined);
          }}
        >
          <div className="sampleInspect">
            {preview(current)}
            <p>
              <ScanLine size={16} /> {goals[current.kind]}
            </p>
            <details>
              <summary>Comparar con la referencia</summary>
              <p>Esperado · {current.reference}</p>
              <p>Resultado guardado · {current.observed || "Sin lectura"}</p>
            </details>
            {current.source && (
              <a
                href={current.source}
                target="_blank"
                rel="noopener noreferrer"
              >
                Fuente de la foto ↗
              </a>
            )}
            {error && <p role="alert">{error}</p>}
            <button
              className="btn primary"
              disabled={loading || !current.available}
              onClick={() => test(current)}
            >
              Probar en el experto <ArrowRight size={15} />
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
}
