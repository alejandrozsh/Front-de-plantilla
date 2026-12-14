import { useState } from "react";
import { Check, Database, FileDown, RefreshCw, TriangleAlert } from "lucide-react";
import { api } from "../services/api";
import {
  checkedAt,
  feeds,
  preparedLine,
  type Applied,
  type Country,
  type Prepared,
  type UpdateCheck,
} from "../domain/library";

type Step = "" | "buscando" | "preparando" | "aplicando" | "índice";
const status = { "al día": "Al día", nuevo: "Novedades", error: "Sin respuesta" } as const;

/**
 * Lista de fuentes para elegir qué buscar o recargar: buscar → preparar (sin escribir) →
 * aplicar a la base. El índice del asistente se puede recalcular aparte.
 */
export default function Sources({
  check,
  checked,
  done,
}: {
  check: UpdateCheck | null;
  checked: (c: UpdateCheck) => void;
  done: (message: string) => void;
}) {
  const [chosen, choose] = useState<Country[]>(["MX", "US", "ES"]),
    [step, set] = useState<Step>(""),
    [plan, keep] = useState<Prepared>(),
    [adapted, confirm] = useState(false),
    [error, fail] = useState(""),
    [rag, note] = useState("");
  const withNews = chosen.filter((c) => check?.countries[c]?.status === "nuevo"),
    usable = plan?.items.some((i) => !["error", "manual"].includes(i.kind));
  function run<T>(path: string, next: Step, body: object, then: (r: T) => void) {
    set(next);
    fail("");
    api<T>(path, body)
      .then(then)
      .catch((e: Error) => fail(e.message))
      .finally(() => set(""));
  }
  function toggle(c: Country) {
    keep(undefined);
    choose((list) => (list.includes(c) ? list.filter((x) => x !== c) : [...list, c]));
  }
  return (
    <section className="sources" aria-label="Actualizar fuentes">
      <header>
        <h2>
          <Database size={17} /> Actualizar fuentes
        </h2>
        {check && <small>Última búsqueda: {checkedAt(check.checked)}</small>}
      </header>
      <ul>
        {feeds.map((f) => {
          const found = check?.countries[f.id];
          return (
            <li key={f.id}>
              <label>
                <input type="checkbox" checked={chosen.includes(f.id)} onChange={() => toggle(f.id)} />
                <span>
                  <b>{f.name}</b> · {f.source}
                </span>
                {found && <span className={"pill " + found.status.replace(" ", "")}>{status[found.status]}</span>}
              </label>
              <details>
                <summary>Cómo funciona</summary>
                <p>{f.how}</p>
                <p>
                  Script: <code>{f.script}</code>
                </p>
              </details>
            </li>
          );
        })}
        <li>
          <div className="ragrow">
            <span>
              <b>Índice del asistente</b> · RAG
              <small>Recalcula solo lo que cambió en la base, sin buscar en internet.</small>
            </span>
            <button
              className="btn"
              disabled={step !== ""}
              onClick={() => run<{ state: string }>("library/updates/rag", "índice", {}, (r) => note(r.state))}
            >
              <RefreshCw size={15} className={step === "índice" ? "spin" : ""} />
              Recalcular
            </button>
          </div>
          {rag && <small className="green">Índice: {rag}.</small>}
        </li>
      </ul>
      <div className="caution" role="note">
        <TriangleAlert size={17} />
        <p>
          <b>Antes de ejecutar un script, adáptalo a cómo está guardada la información en el banco de datos.</b>{" "}
          Revisa nombres de campos, formato de los códigos, versiones y fechas. Esta plantilla escribe en{" "}
          <code>knowledge/</code> y <code>markets/</code> con su propio formato; si el backend de la empresa usa otro,
          ajusta el adaptador primero para no corromper lo que ya existe.
        </p>
      </div>
      <div className="actions">
        <button
          className="btn"
          disabled={step !== "" || !chosen.length}
          onClick={() =>
            run<UpdateCheck>("library/updates", "buscando", { countries: chosen }, (r) => {
              keep(undefined);
              checked(r);
            })
          }
        >
          <RefreshCw size={15} className={step === "buscando" ? "spin" : ""} />
          {step === "buscando" ? "Buscando en fuentes oficiales…" : "Buscar novedades"}
        </button>
        <button
          className="btn"
          disabled={step !== "" || !withNews.length}
          title={withNews.length ? "" : "Busca primero; solo se preparan fuentes con novedades"}
          onClick={() =>
            run<Prepared>("library/updates/prepare", "preparando", { countries: withNews }, (p) => {
              confirm(false);
              keep(p);
            })
          }
        >
          <FileDown size={15} className={step === "preparando" ? "spin" : ""} />
          {step === "preparando" ? "Descargando y comparando…" : "Preparar"}
        </button>
      </div>
      {error && (
        <p role="alert" className="small red">
          {error}
        </p>
      )}
      {plan && (
        <div className="prepare">
          <p className="small">Preparado sin escribir en la base. Revisa cada fuente antes de aplicar:</p>
          <ul>
            {plan.items.map((i) => (
              <li key={i.url + i.title}>
                <b>{i.title}.</b> {preparedLine(i)}
                {i.report?.pending?.length ? (
                  <small> Pendientes: {i.report.pending.map((p) => `${p.code} (${p.catalog} → ${p.decree})`).join(", ")}.</small>
                ) : null}
                {i.report?.files.length ? <small> Archivos: {i.report.files.join(", ")}.</small> : null}
              </li>
            ))}
          </ul>
          {usable && (
            <>
              <label className="confirm">
                <input type="checkbox" checked={adapted} onChange={(e) => confirm(e.target.checked)} />
                Confirmo que el script está adaptado al formato del banco de datos.
              </label>
              <button
                className="btn primary"
                disabled={step !== "" || !adapted}
                onClick={() =>
                  run<Applied>("library/updates/apply", "aplicando", {}, (r) => {
                    keep(undefined);
                    note(r.rag);
                    done(
                      `Aplicado a la base: ${r.applied.map((a) => a.title).join("; ")}. El índice del asistente se actualiza en segundo plano.` +
                        (r.restart ? " Reinicia AURA (Detener-AURA y después Iniciar-AURA) para que el lector use la nueva edición." : ""),
                    );
                  })
                }
              >
                <Check size={15} className={step === "aplicando" ? "spin" : ""} />
                {step === "aplicando" ? "Aplicando…" : "Aplicar a la base"}
              </button>
            </>
          )}
        </div>
      )}
    </section>
  );
}
