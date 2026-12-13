import { lazy, Suspense, useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  LayoutDashboard,
  FolderClosed,
  Workflow,
  Clock3,
  MessagesSquare,
  BookOpenCheck,
  Settings,
  PanelLeft,
  ChevronRight,
  ChevronsUpDown,
  Search,
  Bell,
  Building2,
  RefreshCw,
  TriangleAlert,
  Check,
  ArrowRight,
  History,
  MessageCircle,
  Layers3,
} from "lucide-react";
import { useOperations } from "./application/useOperations";
import {
  type Case,
  type View,
  type Navigate,
  owner,
  risk,
} from "./domain/operations";
import { Trace } from "./views/Trace";
import { Avatar, Modal, Select, Empty } from "./components/ui";
import "@fontsource-variable/inter";
import "@fontsource-variable/manrope";
import "./styles.css";
const Expert = lazy(() => import("./views/Expert")),
  Chat = lazy(() => import("./views/Chat"));
const nav = [
  ["Resumen", LayoutDashboard],
  ["Expedientes", FolderClosed],
  ["Flujo de etapas", Workflow],
  ["Cumplimiento SLA", Clock3],
  ["Fricciones", TriangleAlert],
  ["Histórico", History],
  ["Chat AURA", MessagesSquare],
  ["Experto arancelario", BookOpenCheck],
  ["Configuración", Settings],
] as const;
const intervals = ["Cada minuto", "Cada 5 minutos", "Manual"];
function App() {
  const [view, page] = useState<View>("Resumen"),
    [filter, setFilter] = useState(""),
    [ref, choose] = useState(""),
    [panel, show] = useState(""),
    [term, search] = useState(""),
    [collapsed, collapse] = useState(false),
    [period, set] = useState(
      () => localStorage.getItem("aura.refresh") || intervals[0],
    );
  const { data, error, refresh } = useOperations(
    [60, 300, 0][intervals.indexOf(period)],
  );
  const rows = data?.rows ?? [],
    selected = rows.find((r) => r.ref === ref) ?? rows.find(risk) ?? rows[0];
  const alerts = rows
    .filter((r) => risk(r) || r.state === "En riesgo")
    .sort((a, b) => b.delay - a.delay);
  const found = rows
    .filter((r) =>
      [r.ref, owner(r), r.client, r.file]
        .join(" ")
        .toLowerCase()
        .includes(term.trim().toLowerCase()),
    )
    .slice(0, 15);
  const context = view === "Flujo de etapas" ? selected?.ref : undefined;
  const top = useRef<HTMLElement>(null);
  const go: Navigate = (v, f = "") => {
    setFilter(f);
    page(v);
    show("");
    top.current?.scrollTo(0, 0);
    document.title = "AURA · " + v;
  };
  function select(r: Case) {
    choose(r.ref);
    go("Flujo de etapas");
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        search("");
        show("Buscar expediente");
      }
      if (e.key === "Escape") show("");
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  function link(i: number) {
    const [v, Icon] = nav[i];
    return (
      <button
        className={"navitem " + (view === v ? "active" : "")}
        key={v}
        title={v}
        onClick={() => go(v)}
      >
        <Icon size={18} />
        <span>{v}</span>
        {i === 4 && alerts.filter(risk).length > 0 && (
          <b>{alerts.filter(risk).length}</b>
        )}
      </button>
    );
  }
  const sidebar = (
    <>
      <div className="brand">
        <img src="/aura.svg" width="34" alt="" />
        <span>AURA</span>
      </div>
      <button
        className="space"
        title="Cambiar área"
        onClick={() => show("Áreas de trabajo")}
      >
        <i>
          <Layers3 size={18} />
        </i>
        <span>
          CREA<small>Operación aduanera</small>
        </span>
        <ChevronsUpDown size={15} />
      </button>
      <div className="group">Trazabilidad</div>
      {nav.slice(0, 6).map((_, i) => link(i))}
      <div className="group">Asistentes</div>
      {link(6)}
      {link(7)}
      <div className="push" />
      {link(8)}
      <div className="user">
        <Avatar name="Alex Rivera" />
        <span>
          Alex Rivera<small>Analista · Demo</small>
        </span>
      </div>
    </>
  );
  const settings = (
    <>
      <div className="title">
        <h1>Configuración</h1>
      </div>
      <section className="panel pad">
        <h2>Actualizaciones del tablero</h2>
        <p>
          La fuente genera un corte por minuto. Las preferencias se guardan en
          este navegador.
        </p>
        <div className="actions">
          <Select
            label="Frecuencia"
            options={intervals}
            value={period}
            onChange={(s) => {
              localStorage.setItem("aura.refresh", s);
              set(s);
            }}
          />
          <button className="btn" onClick={refresh}>
            <RefreshCw size={16} />
            Actualizar ahora
          </button>
        </div>
        <h3>Origen de datos</h3>
        <p>
          {data
            ? data.demo
              ? "Simulador local · Datos ficticios"
              : "BigQuery · Adaptador de solo lectura"
            : "Sin conexión"}
        </p>
        <p>
          Las conexiones se configuran en el backend. Consulta docs/GCP.md antes
          de integrar una fuente autorizada.
        </p>
      </section>
    </>
  );
  const loading = <Empty>Cargando vista…</Empty>;
  return (
    <div className={"shell " + (collapsed ? "collapsed" : "")}>
      <nav>{sidebar}</nav>
      <main ref={top}>
        <div className="topbar">
          <button
            title="Menú"
            onClick={() =>
              window.innerWidth <= 900 ? show("Menú") : collapse(!collapsed)
            }
          >
            <PanelLeft size={19} />
          </button>
          <span className="divider" />
          <span className="crumb">
            {view === "Configuración"
              ? "Sistema"
              : view === "Chat AURA" || view === "Experto arancelario"
                ? "Asistentes"
                : "Trazabilidad"}
            <ChevronRight size={14} />
          </span>
          <b>{view}</b>
          <div className="push" />
          <button
            className="search"
            aria-label="Buscar expediente"
            onClick={() => {
              search("");
              show("Buscar expediente");
            }}
          >
            <Search size={16} />
            <span>Buscar expediente…</span>
            <kbd>Ctrl K</kbd>
          </button>
          <button
            className="bell"
            aria-label="Alertas"
            onClick={() => show("Alertas activas")}
          >
            <Bell size={19} />
            {!!alerts.length && <i />}
          </button>
          <span className="divider" />
          <button className="live" title="Actualizar ahora" onClick={refresh}>
            <i className={error || !data ? "offline" : ""} />
            {error || !data
              ? "Sin conexión"
              : data.demo
                ? "Simulación"
                : "BigQuery"}
            <span>
              {data &&
                new Date(data.time).toLocaleTimeString("es-MX", {
                  hour: "2-digit",
                  minute: "2-digit",
                  hour12: false,
                  timeZone: "America/Mexico_City",
                })}
            </span>
          </button>
        </div>
        <div className="page">
          {error && (
            <div className="notice">
              {error}
              <button className="link" onClick={refresh}>
                Reintentar
              </button>
            </div>
          )}
          <Suspense fallback={loading}>
            {view === "Configuración" ? (
              settings
            ) : view === "Experto arancelario" ? (
              <Expert />
            ) : view === "Chat AURA" ? (
              <Chat />
            ) : data ? (
              selected || view !== "Flujo de etapas" ? (
                <Trace
                  key={view + filter}
                  selected={selected}
                  go={go}
                  data={data}
                  initial={filter}
                  view={view}
                  select={select}
                  chat={() => show("Asistente")}
                />
              ) : (
                <Empty>No hay referencias.</Empty>
              )
            ) : (
              !error && loading
            )}
          </Suspense>
        </div>
      </main>
      {view !== "Chat AURA" && (
        <button
          title="Consultar a AURA"
          className="floating"
          onClick={() => show("Asistente")}
        >
          <MessageCircle size={23} />
        </button>
      )}
      {panel && (
        <Modal
          title={panel}
          close={() => show("")}
          side={panel === "Asistente" || panel === "Alertas activas"}
        >
          {panel === "Menú" && <div className="mobilemenu">{sidebar}</div>}
          {panel === "Áreas de trabajo" && (
            <>
              <p>Área habilitada en esta plantilla</p>
              <button className="option" onClick={() => go("Resumen")}>
                <Building2 size={18} />
                CREA · Operación aduanera
                <Check size={16} />
              </button>
            </>
          )}
          {panel === "Asistente" && (
            <Suspense fallback={loading}>
              <Chat mini reference={context} />
            </Suspense>
          )}
          {panel === "Buscar expediente" && (
            <label className="input">
              <Search size={17} />
              <input
                autoFocus
                value={term}
                placeholder="Referencia, cliente, responsable o archivo"
                onChange={(e) => search(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && found[0]) select(found[0]);
                }}
              />
            </label>
          )}
          {["Buscar expediente", "Alertas activas"].includes(panel) && (
            <div className="matches">
              {(panel === "Buscar expediente" ? found : alerts).map((r) => (
                <button
                  key={r.ref}
                  className="option"
                  onClick={() => select(r)}
                >
                  <div>
                    <b>{r.ref}</b> · {r.client}
                    <small>
                      {r.reason || r.state} · {owner(r)} · {r.file}
                    </small>
                  </div>
                  <ArrowRight size={16} />
                </button>
              ))}
              {!(panel === "Buscar expediente" ? found : alerts).length && (
                <Empty>Sin resultados.</Empty>
              )}
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
