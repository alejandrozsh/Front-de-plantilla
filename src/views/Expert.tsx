import { useState, useEffect, lazy, Suspense } from "react";
import {
  Search,
  Globe,
  ExternalLink,
  Sparkles,
  ArrowRight,
  BookOpen,
  X,
  ScanText,
  RefreshCw,
} from "lucide-react";
import ImageDrop from "../components/ImageDrop";
import {
  maxFiles,
  checkFile,
  combineReadings,
  type Outcome,
  type Reading,
} from "../domain/uploads";
import Validation from "./Validation";
import Markets from "./Markets";
import Library from "./Library";
import Book from "../components/Book";
import LegalNotes from "../components/LegalNotes";
import "./markets.css";
import { question } from "../domain/questions";
import { api } from "../services/api";
import { Empty, Modal } from "../components/ui";
const Gallery =
  import.meta.env.DEV && import.meta.env.MODE === "pruebas"
    ? lazy(() => import("./Gallery"))
    : null;
type Expert = {
  name: string;
  chapter: string;
  field: string;
  page: number;
  enabled: boolean;
  count: number;
};
type Meta = {
  count: number;
  nicos: number;
  version: string;
  experts: Expert[];
  provider: string;
  source: string;
  base: string;
  annex: string;
  changes: { date: string; url: string; summary: string }[];
};
type Row = {
  code: string;
  description: string;
  heading: string;
  sub: string;
  unit: string;
  igi: string;
  ige: string;
  nico: Record<string, string>;
  verify: string[];
  annex: number | null;
  mentions: Record<string, number>;
  pending?: { igi: string; date: string; effective: string; url: string } | null;
};
type Results = {
  expert: Expert | null;
  rows: Row[];
  options: { label: string; prefix: string }[];
  suggestion?: string | null;
  nico?: string | null;
  modelUsed?: boolean;
  guide?: {
    explanation: string;
    choices: { label: string; query: string }[];
    sources: { label: string; url: string }[];
    engine?: string;
  };
  reason?: string;
  review?: boolean;
};
type Web = { url: string; title: string; excerpt: string };
const external = { target: "_blank", rel: "noopener noreferrer" };
export default function ExpertView() {
  const [meta, store] = useState<Meta>(),
    [text, write] = useState(""),
    [prefix, filter] = useState(""),
    [results, set] = useState<Results>(),
    [row, select] = useState<Row>(),
    [busy, wait] = useState(""),
    [error, fail] = useState(""),
    [mode, switchMode] = useState("Análisis"),
    [files, setFiles] = useState<Outcome[]>([]),
    [progress, report] = useState(""),
    [web, show] = useState(false),
    [query, edit] = useState(""),
    [links, publish] = useState<Web[]>(),
    [chapter, find] = useState(""),
    [reading, readChapter] = useState<string>();
  const [suggestions, suggest] = useState<string[]>([]),
    [food, foodMode] = useState(false);
  // Si el motor de reglas ya guía la consulta, no se mezcla con las preguntas locales.
  const followup = results?.guide ? undefined : question(text, prefix);
  const [hs, seed] = useState(""),
    [pending, confirmRead] = useState(false),
    [codes, barcodes] = useState<string[]>([]),
    [alternatives, options] = useState<string[]>([]);
  function route(code: string) {
    seed(code.replaceAll(".", "").slice(0, 6));
    select(undefined);
    switchMode("Rutas y reglas");
  }
  useEffect(() => {
    api<Meta>("catalog")
      .then(store)
      .catch(() => fail("No se pudo abrir el catálogo."));
  }, []);
  function change(v: string) {
    write(v.slice(0, 1500));
    set(undefined);
    filter("");
  }
  async function run(action: string, fn: () => Promise<void>) {
    wait(action);
    fail("");
    try {
      await fn();
    } catch (e) {
      fail((e as Error).message);
    } finally {
      wait("");
    }
  }
  function search(p = prefix, model = false, q = text) {
    if (!q.trim() && !p) return;
    run(model ? "Consultando Qwen 2.5 3B…" : "Buscando…", async () => {
      const data = await api<Results>("analyze", {
        query: q.trim(),
        prefix: p,
        model,
        unreadable: pending,
      });
      filter(p);
      set(data);
    });
  }
  function read(batch: File[], fresh = false) {
    if (busy || !batch.length) return;
    if (batch.length > maxFiles) {
      fail(
        "Seleccionaste " +
          batch.length +
          " archivos. Carga hasta " +
          maxFiles +
          " a la vez.",
      );
      return;
    }
    run("Leyendo archivos…", async () => {
      const outcomes: Outcome[] = [];
      setFiles([]);
      try {
        // El motor de OCR procesa una imagen a la vez. Cada error queda en su archivo.
        for (const file of batch) {
          report(
            "Leyendo " + (outcomes.length + 1) + " de " + batch.length + "…",
          );
          const name = file.name;
          const problem = checkFile(file);
          if (problem) {
            outcomes.push({ name, error: problem });
            continue;
          }
          try {
            const result = await api<Reading>("image", file);
            outcomes.push({ name, result });
          } catch (err) {
            const error =
              err instanceof TypeError
                ? "No se pudo conectar con el lector. Vuelve a intentarlo."
                : (err as Error).message;
            outcomes.push({ name, error });
          }
        }
        setFiles(outcomes);
        const batchResult = combineReadings(fresh ? "" : text, outcomes);
        if (!batchResult.hasResults) return;
        suggest(batchResult.objects);
        barcodes(batchResult.codes);
        options(batchResult.alternatives);
        confirmRead(batchResult.review || (!fresh && pending));
        change(batchResult.text);
        edit(batchResult.text.slice(0, 160));
        publish(undefined);
        if (batchResult.truncated)
          fail(
            "La descripción admite 1,500 caracteres. Revisa el texto original de cada archivo y conserva los datos esenciales.",
          );
      } finally {
        report("");
      }
    });
  }
  function reset() {
    confirmRead(false);
    options([]);
    barcodes([]);
    seed("");
    suggest([]);
    change("");
    setFiles([]);
    edit("");
    publish(undefined);
    fail("");
    show(false);
  }
  const source = meta?.experts.find((e) => e.chapter === row?.code.slice(0, 2));
  return (
    <>
      <div className="title">
        <div>
          <h1>Experto arancelario</h1>
          <p>
            {mode === "Rutas y reglas" || mode === "Fuentes y cambios"
              ? "México · España · Estados Unidos"
              : "México · TIGIE y NICO · Corte de referencia " +
                (meta?.version ?? "")}
          </p>
        </div>
        <button
          className="btn"
          disabled={!!busy}
          onClick={() => {
            reset();
            switchMode("Análisis");
          }}
        >
          <RefreshCw size={16} />
          Nueva consulta
        </button>
      </div>
      <div className="tabs">
        {[
          "Análisis",
          "Rutas y reglas",
          "Capítulos",
          ...(Gallery ? ["Pruebas"] : []),
          "Fuentes y cambios",
          "Validación",
        ].map((t) => (
          <button
            key={t}
            disabled={!!busy}
            className={mode === t ? "selected" : ""}
            onClick={() => switchMode(t)}
          >
            {t}
          </button>
        ))}
      </div>
      {error && (
        <div role="alert" className="notice">
          {error}
        </div>
      )}
      {mode === "Pruebas" && Gallery ? (
        <Suspense fallback={<p>Cargando casos…</p>}>
          <Gallery
            chapters={meta?.experts ?? []}
            load={(input) => {
              reset();
              switchMode("Análisis");
              if (typeof input === "string") change(input);
              else read([input], true);
            }}
          />
        </Suspense>
      ) : mode === "Validación" ? (
        <Validation />
      ) : mode === "Rutas y reglas" ? (
        <Markets seed={hs} />
      ) : mode === "Análisis" ? (
        <div className="expertgrid">
          <section className="panel pad">
            <h2>Identifica el producto</h2>
            <p>
              Indica material, función, modelo y presentación o escribe una
              fracción.
            </p>
            <textarea
              maxLength={1500}
              rows={6}
              disabled={!!busy}
              placeholder="Ej. Café Veracruz sin tostar, sin descafeinar…"
              value={text}
              onChange={(e) => change(e.target.value)}
            />
            <ImageDrop
              disabled={!!busy}
              progress={progress}
              files={files}
              onFiles={read}
            />
            <div className="actions">
              <button
                className="btn"
                onClick={() => {
                  show(!web);
                  edit(text.slice(0, 160));
                  publish(undefined);
                }}
              >
                <Globe size={16} />
                Buscar en internet
              </button>
            </div>
            {(pending || codes.length > 0 || alternatives.length > 0) && (
              <div className="evidence">
                {codes.map((code) => (
                  <button
                    className="option"
                    key={code}
                    onClick={() => {
                      foodMode(true);
                      show(true);
                      edit(code);
                      publish(undefined);
                    }}
                  >
                    Preparar búsqueda EAN/UPC · {code}
                    <ArrowRight size={14} />
                  </button>
                ))}
                {alternatives.length > 0 && (
                  <details>
                    <summary>Comparar otras lecturas</summary>
                    <p>
                      Comprueba el texto original y corrige arriba los datos que
                      falten.
                    </p>
                    {alternatives.map((alt, i) => (
                      <p key={i}>{alt}</p>
                    ))}
                  </details>
                )}
                {pending && (
                  <>
                    <p>
                      La lectura requiere confirmación. Puedes editar la
                      descripción antes de continuar.
                    </p>
                    <button
                      disabled={!!busy || !text.trim()}
                      className="btn"
                      onClick={() => {
                        confirmRead(false);
                        set(undefined);
                      }}
                    >
                      Confirmar texto revisado
                    </button>
                  </>
                )}
              </div>
            )}
            {suggestions.map((label) => (
              <button
                key={label}
                className="option"
                onClick={() => {
                  change(text + " " + label);
                  suggest([]);
                }}
              >
                Confirmar objeto · {label}
                <ArrowRight size={14} />
              </button>
            ))}
            {web && (
              <section className="web">
                <b>Buscar especificaciones</b>
                <p>
                  <label>
                    <input
                      type="checkbox"
                      checked={food}
                      onChange={(e) => {
                        foodMode(e.target.checked);
                        publish(undefined);
                      }}
                    />{" "}
                    Buscar alimentos en Open Food Facts
                  </label>
                </p>
                <p>
                  Envía solo marca y modelo públicos a{" "}
                  {food ? "Open Food Facts" : meta?.provider}. No incluyas datos
                  internos.
                </p>
                <label className="input">
                  <input
                    placeholder="Marca y modelo"
                    maxLength={160}
                    value={query}
                    onChange={(e) => edit(e.target.value)}
                  />
                  <button
                    aria-label="Consultar internet"
                    disabled={!!busy || query.length < 2}
                    onClick={() =>
                      run("Consultando la web…", async () =>
                        publish(await api<Web[]>("web", { query, food })),
                      )
                    }
                  >
                    <Search size={18} />
                  </button>
                </label>
                {query && (
                  <a
                    {...external}
                    href={
                      "https://www.google.com/search?q=" +
                      encodeURIComponent(query + " ficha técnica")
                    }
                  >
                    Buscar ficha técnica en Google <ExternalLink size={13} />
                  </a>
                )}
                {links?.length === 0 && (
                  <p>Sin coincidencias. Prueba la marca y el modelo.</p>
                )}
                {links?.map((l) => (
                  <div key={l.url}>
                    <a href={l.url} {...external}>
                      {l.title}
                    </a>
                    <p>{l.excerpt}</p>
                    <button
                      className="link"
                      onClick={() => change(text + " " + l.title)}
                    >
                      Añadir título como referencia
                    </button>
                  </div>
                ))}
              </section>
            )}
            <div className="actions">
              <button
                className="btn primary"
                onClick={() => search()}
                disabled={!!busy || (!text.trim() && !prefix)}
              >
                <ScanText size={17} />
                Analizar
              </button>
              <button
                className="btn"
                disabled={!!busy || !text.trim() || pending}
                onClick={() => search(prefix, true)}
              >
                <Sparkles size={16} />
                Revisar con Qwen
              </button>
            </div>
            {busy && <p role="status">{progress || busy}</p>}
            {results?.guide && results.guide.choices.length > 0 && (
              <div className="guide">
                <h2>Confirma los datos de la mercancía</h2>
                <p>{results.reason}</p>
                <div className="actions">
                  {results.guide.choices.map((choice) => (
                    <button
                      className="btn"
                      disabled={!!busy}
                      key={choice.label}
                      onClick={() => {
                        change(choice.query);
                        search("", false, choice.query);
                      }}
                    >
                      {choice.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {results?.expert && !results.guide && (
              <div className="guide">
                <small>Especialista sugerido · {results.expert.chapter}</small>
                <h2>{results.expert.name}</h2>
                <p>
                  Confirma los datos y elige una opción para acotar la búsqueda.
                </p>
                <b>{results.expert.field}</b>
                {followup && (
                  <div className="prompt">
                    <p>{followup.label}</p>
                    <div className="actions">
                      {followup.answers.map(([answer, code]) => (
                        <button
                          className="btn"
                          key={code}
                          disabled={!!busy}
                          onClick={() => {
                            const refined = text + " " + answer;
                            change(refined);
                            search(code, false, refined);
                          }}
                        >
                          {answer}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {prefix && (
                  <button
                    className="link"
                    onClick={() =>
                      text ? search("") : switchMode("Capítulos")
                    }
                  >
                    Quitar filtro {prefix} <X size={14} />
                  </button>
                )}
                <div className="choices">
                  {results.options.map((o) => (
                    <button
                      className="option"
                      key={o.prefix}
                      disabled={!!busy}
                      onClick={() => search(o.prefix)}
                    >
                      <b>{o.prefix}</b>
                      {o.label}
                      <ArrowRight size={14} />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>
          <section className="panel result">
            <header>
              <h2>Fracciones candidatas</h2>
              <BookOpen size={18} />
            </header>
            {!results ? (
              <div className="pad">
                <div className="counts">
                  <div>
                    <strong>{meta?.count.toLocaleString("es-MX")}</strong>
                    Fracciones
                  </div>
                  <div>
                    <strong>{meta?.nicos.toLocaleString("es-MX")}</strong>NICO
                  </div>
                  <div>
                    <strong>
                      {meta?.experts.filter((e) => e.enabled).length}
                    </strong>
                    Capítulos activos
                  </div>
                </div>
                <p>Prueba con una consulta</p>
                {[
                  "Teléfono inteligente 5G",
                  "Café Veracruz sin tostar sin descafeinar",
                  "8408.20.01",
                ].map((s) => (
                  <button
                    className="option"
                    key={s}
                    disabled={!!busy}
                    onClick={() => {
                      change(s);
                      search("", false, s);
                    }}
                  >
                    {s}
                    <ArrowRight size={15} />
                  </button>
                ))}
              </div>
            ) : (
              <>
                {results.suggestion !== undefined && (
                  <div
                    className={
                      results.review || followup ? "notice" : "verdict"
                    }
                    role="status"
                  >
                    {followup ? (
                      "Confirma las características antes de elegir una fracción."
                    ) : (
                      <span>
                        {results.suggestion && (
                          <>
                            <b>
                              Propuesta · {results.suggestion}
                              {results.nico ? " · NICO " + results.nico : ""}
                            </b>
                            <br />
                          </>
                        )}
                        {results.reason}
                      </span>
                    )}
                  </div>
                )}
                {results.guide && (
                  <div className="pad">
                    <h2>Fundamento de la revisión</h2>
                    {results.guide.engine && (
                      <small>
                        {results.guide.engine === "prolog"
                          ? "Verificado con reglas lógicas (Prolog)"
                          : "Motor de reglas no disponible"}
                      </small>
                    )}
                    <p>{results.guide.explanation}</p>
                    <section className="sources">
                      {results.guide.sources.map((s) => (
                        <a key={s.label} {...external} href={s.url}>
                          {s.label} ↗
                        </a>
                      ))}
                    </section>
                    {results.modelUsed && (
                      <small>
                        Se consultó Qwen sobre la opción filtrada por norma.
                      </small>
                    )}
                    {results.nico && results.review && (
                      <p>Alternativa condicionada a la confirmación</p>
                    )}
                  </div>
                )}
                {!results.rows.length ? (
                  results.guide ? null : (
                    <Empty>
                      Sin coincidencias. Verifica el código o añade la función,
                      composición y modelo.
                    </Empty>
                  )
                ) : (
                  results.rows.map((r) => (
                    <button
                      className="candidate"
                      key={r.code}
                      onClick={() => select(r)}
                    >
                      <b>
                        {r.code}
                        {results.nico ? " · NICO " + results.nico : ""}
                      </b>
                      <span>
                        {results.nico ? r.nico[results.nico] : r.description}
                      </span>
                      <small>
                        {r.sub === r.description
                          ? r.heading.slice(0, 105)
                          : r.sub}{" "}
                        {r.verify.join(" · ")}
                      </small>
                      <ArrowRight size={17} />
                    </button>
                  ))
                )}
              </>
            )}
          </section>
        </div>
      ) : mode === "Capítulos" ? (
        <section className="panel pad">
          <label className="input">
            <Search size={16} />
            <input
              placeholder="Buscar capítulo"
              value={chapter}
              onChange={(e) => find(e.target.value)}
            />
          </label>
          <div className="chapters">
            {meta?.experts
              .filter((e) =>
                (e.chapter + " " + e.name)
                  .toLowerCase()
                  .includes(chapter.toLowerCase()),
              )
              .map((e) => (
                <button
                  className="option"
                  disabled={!e.enabled || !!busy}
                  key={e.chapter}
                  onClick={() => {
                    reset();
                    switchMode("Análisis");
                    search(e.chapter, false, "");
                  }}
                >
                  <b>{e.chapter}</b>
                  {e.name}
                  <small>{e.count}</small>
                </button>
              ))}
          </div>
        </section>
      ) : (
        <Library />
      )}
      <p className="small">
        Apoyo para revisión profesional. Verifica las notas legales, la fecha de
        operación, el origen y el régimen aplicable. Sin dictamen fiscal.
      </p>
      {row && meta && (
        <Modal
          side
          title={"Fracción " + row.code}
          close={() => select(undefined)}
        >
          <h3>{source?.name}</h3>
          <p>{row.heading}</p>
          <p>{row.sub}</p>
          <h2>{row.description}</h2>
          <p>{row.verify.join(" · ")}</p>
          <dl>
            {Object.entries({
              Unidad: row.unit,
              "IGI de referencia": row.igi,
              "IGE de referencia": row.ige,
              Capítulo: source?.chapter,
            }).map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          {row.pending && (
            <p role="note" className="notice">
              El DOF del {row.pending.date} fija IGI {row.pending.igi} desde el {row.pending.effective || row.pending.date}; el
              Excel del SNICE aún no lo refleja.{" "}
              <a href={row.pending.url} target="_blank" rel="noopener noreferrer">
                Ver decreto
              </a>
            </p>
          )}
          <div className="actions">
            <button className="btn primary" onClick={() => route(row.code)}>
              Comparar por destino <ArrowRight size={15} />
            </button>
            <button className="btn" onClick={() => readChapter(row.code)}>
              <BookOpen size={15} />
              Ver capítulo {row.code.slice(0, 2)} completo
            </button>
          </div>
          <h3>Identificación comercial</h3>
          {Object.entries(row.nico).map(([k, v]) => (
            <p key={k}>
              <b>{k}</b> · {v}
            </p>
          ))}
          {!Object.keys(row.nico).length && (
            <p>Sin NICO enlazado. Verifica en SNICE.</p>
          )}
          <section className="sources">
            <a {...external} href={meta.source}>
              SNICE · Consultar tarifa y unidades
            </a>
            <a {...external} href={meta.base + "#page=" + (source?.page || 1)}>
              Notas de capítulo · Texto base 2022
            </a>
            {meta.changes.map(
              (c) =>
                row.mentions[c.date] && (
                  <a
                    key={c.date}
                    href={c.url + "#page=" + row.mentions[c.date]}
                    {...external}
                  >
                    Mención en DOF · {c.date}
                  </a>
                ),
            )}
            <a href={meta.annex + "#page=" + (row.annex || 1)} {...external}>
              Anexo 27 ·{" "}
              {row.annex
                ? "Posible coincidencia en pág. " + row.annex
                : "Sin coincidencia automática"}
            </a>
          </section>
          <LegalNotes
            query={text.trim() || row.description}
            chapter={row.code.slice(0, 2)}
          />
          <p>
            Revisa acotaciones por NICO y excepciones. Una coincidencia no
            acredita exención de IVA. Los valores de la hoja son referenciales,
            con porcentajes salvo cuotas o unidades específicas.
          </p>
        </Modal>
      )}
      {reading && (
        <Book
          country="MX"
          chapter={reading.slice(0, 2)}
          focus={reading}
          close={() => readChapter(undefined)}
        />
      )}
    </>
  );
}
