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
  Route,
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
/** Vistas del módulo Trazabilidad: pestañas de la barra superior. [vista, ícono, etiqueta] */
const views = [
  ["Resumen", LayoutDashboard, "Resumen"],
  ["Expedientes", FolderClosed, "Expedientes"],
  ["Flujo de etapas", Workflow, "Flujo"],
  ["Cumplimiento SLA", Clock3, "Cumplimiento SLA"],
  ["Fricciones", TriangleAlert, "Fricciones"],
  ["Histórico", History, "Histórico"],
] as const;
/** Menú lateral: módulos grandes (departamentos). [nombre, ícono, vista que abre] */
const modules = [
  ["Trazabilidad", Route, "Resumen"],
  ["Asistente AURA", MessagesSquare, "Asistente AURA"],
  ["Experto arancelario", BookOpenCheck, "Experto arancelario"],
  ["Configuración", Settings, "Configuración"],
] as const;
const traceViews: readonly View[] = views.map(([v]) => v);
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
        show("Buscar referencia");
      }
      if (e.key === "Escape") show("");
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  const trace = traceViews.includes(view),
    blocked = alerts.filter(risk).length,
    module = trace ? "Trazabilidad" : view;
  function link(i: number) {
    const [name, Icon, opens] = modules[i];
    return (
      <button
        className={"navitem " + (module === name ? "active" : "")}
        key={name}
        title={name}
        onClick={() => go(opens)}
      >
        <Icon size={18} />
        <span>{name}</span>
        {name === "Trazabilidad" && blocked > 0 && <b>{blocked}</b>}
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
      <div className="group">Módulos</div>
      {link(0)}
      <div className="group">Asistentes</div>
      {link(1)}
      {link(2)}
      <div className="push" />
      {link(3)}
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
          {trace ? (
            <b>Trazabilidad</b>
          ) : (
            <>
              <span className="crumb">
                {view === "Configuración" ? "Sistema" : "Asistentes"}
                <ChevronRight size={14} />
              </span>
              <b>{view}</b>
            </>
          )}
          <div className="push" />
          {trace && (
            <div className="views" role="tablist" aria-label="Vistas de Trazabilidad">
              {views.map(([v, Icon, label]) => (
                <button
                  key={v}
                  role="tab"
                  aria-selected={view === v}
                  className={view === v ? "active" : ""}
                  onClick={() => go(v)}
                >
                  <Icon size={15} />
                  {label}
                  {v === "Fricciones" && blocked > 0 && <b>{blocked}</b>}
                </button>
              ))}
            </div>
          )}
          <button
            className="search"
            aria-label="Buscar referencia"
            onClick={() => {
              search("");
              show("Buscar referencia");
            }}
          >
            <Search size={16} />
            <span>Buscar referencia…</span>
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
            ) : view === "Asistente AURA" ? (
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
                  chat={() => show("Asistente AURA")}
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
      {view !== "Asistente AURA" && (
        <button
          title="Asistente AURA"
          className="floating"
          onClick={() => show("Asistente AURA")}
        >
          <MessageCircle size={23} />
        </button>
      )}
      {panel && (
        <Modal
          title={panel}
          close={() => show("")}
          side={panel === "Asistente AURA" || panel === "Alertas activas"}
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
          {panel === "Asistente AURA" && (
            <Suspense fallback={loading}>
              <Chat mini reference={context} />
            </Suspense>
          )}
          {panel === "Buscar referencia" && (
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
          {["Buscar referencia", "Alertas activas"].includes(panel) && (
            <div className="matches">
              {(panel === "Buscar referencia" ? found : alerts).map((r) => (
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
              {!(panel === "Buscar referencia" ? found : alerts).length && (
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
