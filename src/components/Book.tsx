import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, ExternalLink, Search } from "lucide-react";
import { api } from "../services/api";
import { Modal } from "./ui";
import {
  countries,
  showCode,
  sameHeading,
  type Country,
  type Edition,
  type Library,
  type Page,
} from "../domain/library";
import "./book.css";

const external = { target: "_blank", rel: "noopener noreferrer" };

/** Lector de un capítulo completo, con paso al capítulo anterior o siguiente. */
export default function Book({
  country,
  chapter,
  focus,
  edition,
  close,
}: {
  country: Country;
  chapter: string;
  focus?: string;
  edition?: Edition;
  close: () => void;
}) {
  const [current, open] = useState(chapter),
    [page, load] = useState<Page>(),
    [error, fail] = useState(""),
    [filter, find] = useState(""),
    mark = useRef<HTMLDivElement>(null),
    [book, keep] = useState(edition);
  useEffect(() => {
    if (!edition)
      api<Library>("library")
        .then((d) => keep(d.countries[country]))
        .catch(() => undefined);
  }, [edition, country]);
  useEffect(() => {
    const stop = new AbortController();
    load(undefined);
    fail("");
    api<Page>(`library/${country}/${current}`, undefined, stop.signal)
      .then(load)
      .catch((e: Error) => {
        if (!stop.signal.aborted) fail(e.message);
      });
    return () => stop.abort();
  }, [country, current]);
  const target = current === chapter ? focus : undefined;
  useEffect(() => {
    if (page && target) mark.current?.scrollIntoView({ block: "center" });
  }, [page, target]);
  const sections = useMemo(() => {
    const q = filter.trim().toLowerCase();
    const groups = new Map<string, Page["rows"]>();
    for (const r of page?.rows ?? []) {
      if (q && !(r.code + " " + r.path.join(" ")).toLowerCase().includes(q))
        continue;
      const head = r.path[0] ?? "";
      groups.set(head, [...(groups.get(head) ?? []), r]);
    }
    return [...groups];
  }, [page, filter]);
  const name = countries.find(([c]) => c === country)?.[1];
  let marked = false;
  return (
    <Modal side wide title={`${name} · Capítulo ${current}`} close={close}>
      <div className="book">
        <nav className="bookbar">
          <button
            className="btn"
            disabled={!page?.prev}
            onClick={() => page?.prev && open(page.prev)}
          >
            <ChevronLeft size={16} />
            {page?.prev ? "Cap. " + page.prev : "Inicio"}
          </button>
          <select
            aria-label="Cambiar de capítulo"
            value={current}
            onChange={(e) => open(e.target.value)}
          >
            {(book?.chapters ?? [{ id: current, title: page?.title ?? "" }]).map(
              (c) => (
                <option key={c.id} value={c.id}>
                  {c.id} · {c.title}
                </option>
              ),
            )}
          </select>
          <button
            className="btn"
            disabled={!page?.next}
            onClick={() => page?.next && open(page.next)}
          >
            {page?.next ? "Cap. " + page.next : "Fin"}
            <ChevronRight size={16} />
          </button>
        </nav>
        {error && (
          <div role="alert" className="notice">
            {error}
          </div>
        )}
        {!page && !error && <p role="status">Abriendo capítulo…</p>}
        {page && (
          <>
            <header className="bookhead">
              <small>
                {book?.system} · {page.edition}
              </small>
              <h1>
                {page.chapter} · {page.title}
              </h1>
              <p>
                {page.rows.length.toLocaleString("es-MX")} códigos en la edición
                cargada.{" "}
                {country === "US" &&
                  "Texto oficial en inglés, tal como lo publica la USITC. "}
                Abre el documento oficial para validar notas y tasas.
              </p>
              <div className="booklinks">
                {page.links.map((l) => (
                  <a key={l.label + l.url} className="btn" href={l.url} {...external}>
                    {l.label}
                    <ExternalLink size={13} />
                  </a>
                ))}
              </div>
              <label className="input">
                <Search size={16} />
                <input
                  placeholder="Buscar en este capítulo"
                  value={filter}
                  onChange={(e) => find(e.target.value)}
                />
              </label>
            </header>
            {!sections.length && <p>Sin coincidencias en este capítulo.</p>}
            {sections.map(([head, rows]) => (
              <section key={head} className="bookpart">
                <h3>{head}</h3>
                {rows.map((r) => {
                  const hit =
                    !!target &&
                    !marked &&
                    (country === "MX" && target.replace(/\D/g, "").length > 6
                      ? sameHeading(r.code, target, 8)
                      : sameHeading(r.code, target));
                  if (hit) marked = true;
                  return (
                    <div
                      key={r.code}
                      ref={hit ? mark : undefined}
                      className={"bookrow" + (hit ? " hit" : "")}
                    >
                      <b>{showCode(country, r.code)}</b>
                      <div>
                        {r.path.slice(1).map((t, i, all) => (
                          <span key={i} className={i === all.length - 1 ? "last" : ""}>
                            {t}
                          </span>
                        ))}
                        {r.path.length === 1 && <span className="last">{r.path[0]}</span>}
                        {r.nico &&
                          Object.entries(r.nico).map(([k, v]) => (
                            <small key={k}>
                              NICO {k} · {v}
                            </small>
                          ))}
                        {r.mentions?.map((m) => (
                          <a key={m.date} href={m.url} {...external}>
                            Mención en DOF · {m.date}
                          </a>
                        ))}
                      </div>
                      {r.url && (
                        <a
                          href={r.url}
                          aria-label={"Consultar " + r.code + " en la fuente oficial"}
                          title="Consultar en la fuente oficial"
                          {...external}
                        >
                          <ExternalLink size={15} />
                        </a>
                      )}
                    </div>
                  );
                })}
              </section>
            ))}
          </>
        )}
      </div>
    </Modal>
  );
}
