import { useEffect, useState } from "react";
import { BookOpen, ExternalLink, FileSpreadsheet, FileText } from "lucide-react";
import { api } from "../services/api";
import Book from "../components/Book";
import Sources from "../components/Sources";
import {
  checkedAt,
  checkSummary,
  countries,
  longDate,
  newer,
  type Country,
  type CountryCheck,
  type Library as Data,
  type UpdateCheck,
} from "../domain/library";
import "../components/book.css";

const external = { target: "_blank", rel: "noopener noreferrer" };
function Icon({ label }: { label: string }) {
  if (/excel|csv|correspondencia/i.test(label)) return <FileSpreadsheet size={14} />;
  if (/pdf/i.test(label)) return <FileText size={14} />;
  return <ExternalLink size={13} />;
}

/** Publicaciones oficiales por país y acceso al lector de capítulos. */
export default function Library() {
  const [data, store] = useState<Data>(),
    [error, fail] = useState(""),
    [country, pick] = useState<Country>("MX"),
    [chapter, read] = useState(""),
    [focus, point] = useState<string>(),
    [check, keep] = useState<UpdateCheck | null>(null),
    [applied, confirm] = useState("");
  useEffect(() => {
    api<Data>("library")
      .then(store)
      .catch((e: Error) => fail(e.message));
    api<UpdateCheck | null>("library/updates")
      .then(keep)
      .catch(() => keep(null));
  }, []);
  function refresh(message: string) {
    confirm(message);
    api<Data>("library").then(store).catch(() => undefined);
  }
  function open(id: string, code?: string) {
    point(code);
    read(id);
  }
  if (error)
    return (
      <div role="alert" className="notice">
        {error}
      </div>
    );
  if (!data) return <p role="status">Cargando publicaciones…</p>;
  const book = data.countries[country],
    pending = newer(book.events);
  return (
    <section className="panel pad library">
      <div className="tabs compact">
        {countries.map(([c, label]) => (
          <button
            key={c}
            className={c === country ? "selected" : ""}
            onClick={() => {
              pick(c);
              open("");
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <header className="libhead">
        <div>
          <h2>
            {book.name} · {book.system}
          </h2>
          <p>
            En AURA: <b>{book.edition}</b> · Fuentes revisadas el{" "}
            {longDate(data.checked)}
          </p>
        </div>
      </header>
      <Sources check={check} checked={keep} done={refresh} />
      {applied && (
        <div className="notice" role="status">
          {applied}
        </div>
      )}
      {check && (
        <Updates
          result={check.countries[country]}
          when={check.checked}
          chapters={new Set(book.chapters.map((c) => c.id))}
          open={open}
        />
      )}
      {pending.length > 0 && (
        <div className="notice" role="status">
          Hay {pending.length === 1 ? "una publicación posterior" : pending.length + " publicaciones posteriores"} a
          la edición cargada. Contrasta cada código en la fuente oficial antes de
          usarlo.
        </div>
      )}
      <ol className="timeline">
        {book.events.map((e) => (
          <li key={e.date + e.title} className={e.loaded ? "loaded" : ""}>
            <time dateTime={e.date}>{longDate(e.date)}</time>
            <div>
              <h3>
                {e.title}
                {e.loaded && <span className="pill violet">En AURA</span>}
              </h3>
              <p>{e.body}</p>
              <div className="booklinks">
                {e.links.map((l) => (
                  <a key={l.label + l.url} className="btn" href={l.url} {...external}>
                    <Icon label={l.label} />
                    {l.label}
                  </a>
                ))}
              </div>
            </div>
          </li>
        ))}
      </ol>
      <h2 className="libsub">
        <BookOpen size={18} /> Leer por capítulo
      </h2>
      <p>
        Abre un capítulo como un libro y avanza o retrocede para validar la
        información de la edición cargada.
      </p>
      <div className="chapters">
        {book.chapters.map((c) => (
          <button className="option" key={c.id} onClick={() => open(c.id)}>
            <b>{c.id}</b>
            {c.title}
            <small>{c.n.toLocaleString("es-MX")}</small>
          </button>
        ))}
      </div>
      {chapter && (
        <Book
          country={country}
          chapter={chapter}
          focus={focus}
          edition={book}
          close={() => read("")}
        />
      )}
    </section>
  );
}

/** Resultado de la última búsqueda en las fuentes oficiales del país visible. */
function Updates({
  result,
  when,
  chapters,
  open,
}: {
  result: CountryCheck;
  when: string;
  chapters: Set<string>;
  open: (chapter: string, code?: string) => void;
}) {
  return (
    <div className={"updates " + result.status.replace(" ", "")} role="status">
      <p>
        <b>{checkSummary(result)}</b>{" "}
        <small>
          Búsqueda del {checkedAt(when)}
          {result.latest && <> · Última en la fuente: {result.latest}</>}
        </small>
      </p>
      {result.error && <p className="small">{result.error}</p>}
      {result.new.map((f) => (
        <article key={f.url + f.title}>
          <h3>
            {longDate(f.date)} · {f.title}
          </h3>
          <div className="booklinks">
            <a className="btn" href={f.url} {...external}>
              <Icon label={/\.pdf$/i.test(f.url) ? "PDF" : "Fuente"} />
              Abrir publicación
            </a>
          </div>
          {f.command && (
            <p>
              Cárgala con «Preparar» y «Aplicar a la base», o desde la terminal con <code>{f.command}</code>; después reinicia.
            </p>
          )}
          {f.error && <p className="small">{f.error}</p>}
          {f.fracciones.length > 0 && (
            <table className="affected">
              <thead>
                <tr>
                  <th>Fracción</th>
                  <th>Texto en AURA</th>
                  <th>IGI actual</th>
                  <th>Pág.</th>
                </tr>
              </thead>
              <tbody>
                {f.fracciones.map((r) => (
                  <tr key={r.code}>
                    <td>
                      {r.known && chapters.has(r.code.slice(0, 2)) ? (
                        <button className="link" onClick={() => open(r.code.slice(0, 2), r.code)}>
                          {r.code}
                        </button>
                      ) : (
                        r.code
                      )}
                    </td>
                    <td>{r.known ? r.description : "No existe en el índice de AURA: fracción nueva o cambiada."}</td>
                    <td>{r.igi ?? "—"}</td>
                    <td>
                      <a href={`${f.url}#page=${r.page}`} {...external}>
                        {r.page}
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </article>
      ))}
    </div>
  );
}
