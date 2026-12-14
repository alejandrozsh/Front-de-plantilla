import { useEffect, useState } from "react";
import { api } from "../services/api";
import "./book.css";

type Hit = { id: string; title: string; text: string; url: string };
type Answer = { modo: string; hits: Hit[] };

/** Notas y reglas de la LIGIE más relacionadas con la mercancía, para validar la fracción. */
export default function LegalNotes({ query, chapter }: { query: string; chapter: string }) {
  const [data, store] = useState<Answer>(),
    [error, fail] = useState("");
  useEffect(() => {
    const stop = new AbortController();
    store(undefined);
    fail("");
    api<Answer>("rag/search", { query, chapter, kinds: ["nota", "regla"], k: 3 }, stop.signal)
      .then(store)
      .catch((e: Error) => !stop.signal.aborted && fail(e.message));
    return () => stop.abort();
  }, [query, chapter]);
  if (error) return <p className="small">No se pudieron cargar las notas: {error}</p>;
  if (!data) return <p className="small">Buscando notas legales…</p>;
  return (
    <section className="legal">
      <h3>Notas legales relacionadas</h3>
      {data.hits.map((h) => (
        <article key={h.id}>
          <a href={h.url} target="_blank" rel="noopener noreferrer">
            {h.title} ↗
          </a>
          <p>{h.text.length > 320 ? h.text.slice(0, 320) + "…" : h.text}</p>
        </article>
      ))}
      <small>Búsqueda {data.modo} en la LIGIE 2022. Verifica las reformas posteriores.</small>
    </section>
  );
}
