import { useEffect, useState } from "react";
import {
  ArrowRight,
  Check,
  ExternalLink,
  Globe2,
  Route as RouteIcon,
  FileCheck2,
} from "lucide-react";
import { api } from "../services/api";
import Book from "../components/Book";
import type { Country } from "../domain/library";
type Market = {
  name: string;
  edition: string;
  system: string;
  source: string;
  count: number;
};
type Result = {
  market: Market;
  hs: string;
  lines: { code: string; path: string[]; base: string }[];
  checks: { title: string; text: string; url: string; priority: boolean }[];
};
const locations = {
  UNKNOWN: "Por confirmar",
  MX: "México",
  US: "Estados Unidos",
  ES: "España",
  CA: "Canadá",
  CN: "China",
  EU: "Otro país de la UE",
  OTHER: "Otro país",
};
const date = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "America/Mexico_City",
}).format(new Date());
const initial = {
  destination: "US",
  origin: "UNKNOWN",
  dispatch: "UNKNOWN",
  entry: date,
  viaUS: false,
  preference: false,
  proof: false,
  hs: "",
};
const examples = [
  {
    label: "México → EE. UU. · Autopartes",
    origin: "MX",
    dispatch: "MX",
    destination: "US",
    hs: "870830",
    preference: true,
  },
  {
    label: "China vía México · Acero",
    origin: "CN",
    dispatch: "MX",
    destination: "US",
    hs: "720810",
  },
  {
    label: "México → España · Café",
    origin: "MX",
    dispatch: "MX",
    destination: "ES",
    hs: "090111",
    preference: true,
  },
  {
    label: "España → México vía EE. UU.",
    origin: "ES",
    dispatch: "ES",
    destination: "MX",
    hs: "847130",
    viaUS: true,
    preference: true,
  },
];
const external = { target: "_blank", rel: "noopener noreferrer" };
export default function Markets({ seed }: { seed: string }) {
  const [form, update] = useState({ ...initial, hs: seed }),
    [book, readBook] = useState<{ country: Country; hs: string }>();
  const [markets, set] = useState<Record<string, Market>>({}),
    [error, fail] = useState(""),
    [result, show] = useState<Result>(),
    [busy, wait] = useState(false),
    [page, turn] = useState(0);
  useEffect(() => {
    api<Record<string, Market>>("markets")
      .then(set)
      .catch(() => fail("No se pudo consultar el índice de mercados."));
  }, []);
  function patch(changes: Partial<typeof form>) {
    update({ ...form, ...changes });
    show(undefined);
    turn(0);
    fail("");
  }
  async function consult() {
    wait(true);
    fail("");
    turn(0);
    try {
      show(await api<Result>("route", form));
    } catch {
      fail("Revisa el código de seis dígitos, los países y la fecha.");
    } finally {
      wait(false);
    }
  }
  return (
    <div className="markets">
      <div className="marketButtons">
        {Object.entries(markets).map(([k, v]) => (
          <button
            disabled={busy}
            key={k}
            aria-pressed={form.destination === k}
            onClick={() =>
              patch({
                destination: k,
                viaUS: false,
                proof: false,
                preference: false,
              })
            }
          >
            <i>{k}</i>
            <span>
              <b>{v.name}</b>
              <small>
                {v.system} · {v.count.toLocaleString("es-MX")} códigos
              </small>
            </span>
            {form.destination === k && <Check size={16} />}
          </button>
        ))}
      </div>
      <div className="expertgrid">
        <section className="panel pad">
          <h2>
            <RouteIcon size={18} /> Ruta de importación
          </h2>
          <p>
            Selecciona arriba el destino. Distingue el lugar de producción del
            país desde donde se envía.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              consult();
            }}
          >
            <fieldset disabled={busy}>
              <div className="routeFields">
                {(["origin", "dispatch"] as const).map((k) => (
                  <label key={k}>
                    {k === "origin" ? "Origen declarado" : "Expedición"}
                    <select
                      value={form[k]}
                      onChange={(e) =>
                        patch({ [k]: e.target.value, proof: false })
                      }
                    >
                      {Object.entries(locations).map(([v, t]) => (
                        <option key={v} value={v}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
                <label>
                  Subpartida SA · 6 dígitos
                  <input
                    required
                    pattern="[0-9]{6}"
                    placeholder="Ej. 090111"
                    value={form.hs}
                    onChange={(e) =>
                      patch({ hs: e.target.value.replace(/[^0-9]/g, "") })
                    }
                    inputMode="numeric"
                  />
                </label>
                <label>
                  Fecha de entrada
                  <input
                    type="date"
                    required
                    value={form.entry}
                    onChange={(e) => patch({ entry: e.target.value })}
                  />
                </label>
              </div>
              {form.destination !== "US" && (
                <label className="tick">
                  <input
                    type="checkbox"
                    checked={form.viaUS}
                    onChange={(e) => patch({ viaUS: e.target.checked })}
                  />{" "}
                  Tránsito aduanero por EE. UU.
                </label>
              )}
              <label className="tick">
                <input
                  type="checkbox"
                  checked={form.preference}
                  onChange={(e) =>
                    patch({ preference: e.target.checked, proof: false })
                  }
                />{" "}
                Solicitar revisión de trato preferencial
              </label>
              {form.preference && (
                <label className="tick">
                  <input
                    type="checkbox"
                    checked={form.proof}
                    onChange={(e) => patch({ proof: e.target.checked })}
                  />{" "}
                  Cuento con soporte de origen
                </label>
              )}
              <button
                className="btn primary"
                type="submit"
                disabled={busy || form.hs.length !== 6 || !form.entry}
              >
                {busy ? "Consultando…" : "Revisar ruta"}
                <ArrowRight size={16} />
              </button>
            </fieldset>
          </form>
          {error && (
            <div className="notice" role="alert">
              {error}
            </div>
          )}
          <h3>Escenarios de prueba</h3>
          {examples.map(({ label, ...v }) => (
            <button
              key={label}
              disabled={busy}
              className="option"
              onClick={() => patch({ ...initial, ...v })}
            >
              {label}
              <ArrowRight size={14} />
            </button>
          ))}
        </section>
        <section className="panel pad">
          <h2>
            <Globe2 size={18} /> {markets[form.destination]?.system} ·{" "}
            {locations[form.destination as keyof typeof locations]}
          </h2>
          <p>
            {markets[form.destination]?.edition} ·{" "}
            <a href={markets[form.destination]?.source} {...external}>
              Fuente oficial ↗
            </a>
          </p>
          {!result ? (
            <div className="marketIntro">
              <FileCheck2 size={34} />
              <h3>Verifica los códigos de destino</h3>
              <p>
                Parte de una subpartida de seis dígitos o elige un ejemplo. Cada
                mercado tiene subdivisiones propias. El sufijo nacional se
                revisa por separado.
              </p>
            </div>
          ) : (
            <>
              <div className="notice">
                SA {result.hs} · {result.lines.length} opciones nacionales. Sin
                preferencia concedida ni cálculo de pago.
              </div>
              <button className="btn" onClick={() =>
                  readBook({ country: form.destination as Country, hs: result.hs })
                }>
                Leer el capítulo {result.hs.slice(0, 2)} de{" "}
                {locations[form.destination as keyof typeof locations]}
                <ArrowRight size={15} />
              </button>
              {result.lines.slice(page * 4, page * 4 + 4).map((line) => (
                <div key={line.code} className="marketLine">
                  <b>{line.code}</b>
                  <p>{line.path.join(" › ")}</p>
                  {line.base && (
                    <small>
                      {form.destination === "US"
                        ? "Columna general HTSUS"
                        : "IGI en hoja SNICE"}{" "}
                      · {line.base} · Referencia del corte
                    </small>
                  )}
                </div>
              ))}
              {result.lines.length > 4 && (
                <footer>
                  <button disabled={!page} onClick={() => turn(page - 1)}>
                    Anterior
                  </button>
                  <span>
                    {page + 1} / {Math.ceil(result.lines.length / 4)}
                  </span>
                  <button
                    disabled={page * 4 + 4 >= result.lines.length}
                    onClick={() => turn(page + 1)}
                  >
                    Siguiente
                  </button>
                </footer>
              )}
            </>
          )}
        </section>
      </div>
      {result && (
        <section className="panel pad">
          <h2>Controles para esta operación</h2>
          <p>
            Revisa los avisos y abre la norma o herramienta oficial. Las alertas
            sectoriales son orientativas.
          </p>
          <div className="checks">
            {result.checks.map((c) => (
              <article key={c.title}>
                <b className={c.priority ? "orange" : ""}>{c.title}</b>
                <p>{c.text}</p>
                {c.url && (
                  <a {...external} href={c.url}>
                    Consultar fuente <ExternalLink size={13} />
                  </a>
                )}
              </article>
            ))}
          </div>
        </section>
      )}
      {book && (
        <Book
          country={book.country}
          chapter={book.hs.slice(0, 2)}
          focus={book.hs}
          close={() => readBook(undefined)}
        />
      )}
    </div>
  );
}
