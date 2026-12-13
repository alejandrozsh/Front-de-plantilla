import { useState, useEffect, useRef } from "react";
import {
  Search,
  ImagePlus,
  Globe,
  ExternalLink,
  Sparkles,
  ArrowRight,
  BookOpen,
  X,
  ScanText,
  RefreshCw,
} from "lucide-react";
import { question } from "../domain/questions";
import { api } from "../services/api";
import { Empty, Modal } from "../components/ui";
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
};
type Results = {
  expert: Expert | null;
  rows: Row[];
  options: { label: string; prefix: string }[];
  suggestion?: string | null;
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
    [ocr, score] = useState(""),
    [web, show] = useState(false),
    [query, edit] = useState(""),
    [links, publish] = useState<Web[]>(),
    [chapter, find] = useState("");
  const [suggestions, suggest] = useState<string[]>([]),
    [food, foodMode] = useState(false);
  const followup = question(text, prefix);
  const upload = useRef<HTMLInputElement>(null);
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
      });
      filter(p);
      set(data);
    });
  }
  function read(files: File[]) {
    run("Leyendo etiquetas…", async () => {
      let combined = text;
      const notes = [];
      const labels: string[] = [];
      for (const file of files.slice(0, 4)) {
        if (file.size > 6291456) throw Error("Cada imagen admite hasta 6 MB.");
        const r = await api<{
          text: string;
          score: number;
          review: boolean;
          objects: string[];
        }>("image", file);
        labels.push(...r.objects);
        combined += " " + r.text;
        notes.push(
          file.name +
            " · " +
            (r.review
              ? "Lectura dudosa. Corrige el texto o añade otra foto."
              : "OCR " + r.score + "% · Revisa el texto."),
        );
      }
      suggest([...new Set(labels)]);
      change(combined.trim());
      score(notes.join(" · "));
      edit(combined.trim().slice(0, 160));
    });
  }
  function reset() {
    suggest([]);
    change("");
    score("");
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
          <p>México · TIGIE y NICO · Corte de referencia {meta?.version}</p>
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
        {["Análisis", "Capítulos", "Fuentes y cambios"].map((t) => (
          <button
            key={t}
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
      {mode === "Análisis" ? (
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
            <div className="actions">
              <button
                className="btn"
                disabled={!!busy}
                onClick={() => upload.current?.click()}
              >
                <ImagePlus size={16} />
                Analizar imagen
              </button>
              <input
                ref={upload}
                type="file"
                multiple
                hidden
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => {
                  read(Array.from(e.target.files ?? []));
                  e.target.value = "";
                }}
              />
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
            <p className="small">
              {ocr ||
                "OCR local · Hasta 4 imágenes de 6 MB por tanda. Texto y categorías visuales compatibles."}
            </p>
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
                disabled={!!busy || !text.trim()}
                onClick={() => search(prefix, true)}
              >
                <Sparkles size={16} />
                Revisar con Qwen
              </button>
            </div>
            {busy && <p role="status">{busy}</p>}
            {results?.expert && (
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
                  <div className="notice">
                    {followup
                      ? "Confirma las características antes de elegir una fracción."
                      : results.suggestion
                        ? "Sugerencia de Qwen · " + results.suggestion
                        : "Qwen necesita más información."}
                  </div>
                )}
                {!results.rows.length ? (
                  <Empty>
                    Sin coincidencias. Verifica el código o añade la función,
                    composición y modelo.
                  </Empty>
                ) : (
                  results.rows.map((r) => (
                    <button
                      className="candidate"
                      key={r.code}
                      onClick={() => select(r)}
                    >
                      <b>{r.code}</b>
                      <span>{r.description}</span>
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
        <section className="panel pad sources">
          <h2>Publicaciones oficiales</h2>
          <a {...external} href={meta?.source}>
            SNICE · Descargar fracciones y NICO
          </a>
          <a {...external} href={meta?.annex}>
            SAT · Anexo 27 de las RGCE 2026
          </a>
          <a {...external} href={meta?.base}>
            LIGIE · Texto original de 2022
          </a>
          {meta?.changes
            .slice()
            .reverse()
            .map((x) => (
              <p key={x.date}>
                <a href={x.url} {...external}>
                  {x.date} ↗
                </a>{" "}
                {x.summary}
              </p>
            ))}
        </section>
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
          <p>
            Revisa acotaciones por NICO y excepciones. Una coincidencia no
            acredita exención de IVA. Los valores de la hoja son referenciales,
            con porcentajes salvo cuotas o unidades específicas.
          </p>
        </Modal>
      )}
    </>
  );
}
