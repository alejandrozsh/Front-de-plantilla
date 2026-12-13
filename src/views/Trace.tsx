import { useState, useMemo } from "react";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  FileText,
  FileSpreadsheet,
  FileCode2,
  CalendarDays,
  Download,
  SlidersHorizontal,
  Search,
  Check,
  Clock3,
  MessagesSquare,
  TriangleAlert,
} from "lucide-react";
import { Status, Avatar, Select, Empty, Modal } from "../components/ui";
import { Activity, Cards, Donut } from "../components/Charts";
import {
  type Case,
  type Data,
  type Navigate,
  type View,
  owner,
  open,
  risk,
  metrics,
  aggregate,
  exportCases,
  duration,
  date,
  day,
  stamp,
} from "../domain/operations";

type Props = {
  data: Data;
  go: Navigate;
  select: (r: Case) => void;
  selected: Case;
  view: View;
  initial: string;
  chat: () => void;
};
const issues = (rows: Case[]) =>
  rows.filter(risk).sort((a, b) => b.delay - a.delay);
function FileIcon({ file }: { file: string }) {
  return file.endsWith("xlsx") ? (
    <FileSpreadsheet size={16} className="green" />
  ) : file.endsWith("xml") ? (
    <FileCode2 size={16} className="blue" />
  ) : (
    <FileText size={16} className="red" />
  );
}
function Table({
  rows,
  data,
  select,
  short = false,
}: {
  rows: Case[];
  data: Data;
  select: (r: Case) => void;
  short?: boolean;
}) {
  const [page, setPage] = useState(0);
  const n = short ? 6 : 12,
    index = Math.min(page, Math.max(0, Math.ceil(rows.length / n) - 1));
  if (!rows.length) return <Empty>Sin expedientes para estos filtros.</Empty>;
  return (
    <>
      <div className="tablewrap">
        <table>
          <thead>
            <tr>
              {[
                "Referencia",
                "Archivo",
                "Responsable",
                "Etapa",
                "Retraso",
                "Estado",
                "",
              ].map((k) => (
                <th key={k}>{k}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.slice(index * n, (index + 1) * n).map((r) => (
              <tr key={r.ref} onClick={() => select(r)}>
                <td>
                  <button className="ref">{r.ref}</button>
                </td>
                <td>
                  <span className="flex">
                    <FileIcon file={r.file} />
                    {r.file}
                  </span>
                </td>
                <td>
                  <span className="flex">
                    <Avatar name={owner(r)} />
                    {owner(r)}
                  </span>
                </td>
                <td>{data.stages[r.idx]}</td>
                <td className={r.delay ? "orange" : "muted"}>
                  {r.delay ? duration(r.delay) : "—"}
                </td>
                <td>
                  <Status value={r.state} />
                </td>
                <td>
                  <ChevronRight size={16} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!short && (
        <footer>
          <span>
            {index * n + 1}–{Math.min((index + 1) * n, rows.length)} de{" "}
            {rows.length} expedientes
          </span>
          <button disabled={!index} onClick={() => setPage(index - 1)}>
            <ChevronLeft />
          </button>
          <button
            disabled={(index + 1) * n >= rows.length}
            onClick={() => setPage(index + 1)}
          >
            <ChevronRight />
          </button>
        </footer>
      )}
    </>
  );
}
const ranges = [
  "Últimas 24 horas",
  "Últimos 7 días",
  "Últimos 14 días",
  "Últimos 30 días",
];
export function Trace(props: Props) {
  const { data, view, go, select, initial, selected } = props;
  const [period, setPeriod] = useState(ranges[2]),
    [filter, setFilter] = useState(initial || "Activos"),
    [term, setTerm] = useState(""),
    [by, setBy] = useState("Expedientes");
  const days = [1, 7, 14, 30][ranges.indexOf(period)];
  const series = useMemo(() => metrics(data, days), [data, days]);
  const active = data.rows.filter(open),
    blocked = issues(active);
  const stages = data.stages;
  const top = stages
    .slice()
    .sort(
      (a, b) =>
        active.filter((r) => stages[r.idx] === b).length -
        active.filter((r) => stages[r.idx] === a).length,
    )
    .slice(0, 4);
  const archive = data.rows.filter(
    (r) =>
      r.done && stamp(r.events.at(-1)!.end!) >= stamp(data.time) - days * day,
  );
  const list = (
    view === "Fricciones"
      ? blocked
      : view === "Histórico"
        ? archive
        : view === "Resumen" || view === "Cumplimiento SLA"
          ? active
          : data.rows.filter(
              (r) =>
                filter === "Todos" ||
                (filter === "Activos" && !r.done) ||
                (filter === "Fuera de SLA" && !r.done && r.delay > 0) ||
                (filter === "Incidencias" && risk(r)) ||
                r.state === filter ||
                (!r.done &&
                  (stages[r.idx] === filter ||
                    (filter === "Otras etapas" &&
                      !top.includes(stages[r.idx])))),
            )
  ).filter((r) =>
    [r.client, r.ref, r.file, owner(r), r.reason]
      .join(" ")
      .toLowerCase()
      .includes(term.toLowerCase()),
  );
  const range = (
    <Select
      label="Periodo de análisis"
      icon={<CalendarDays size={16} />}
      options={ranges}
      value={period}
      onChange={setPeriod}
    />
  );
  const heading = (title: string, caption: string) => (
    <div className="title">
      <div>
        <h1>{title}</h1>
        <p>{caption}</p>
      </div>
      <div className="actions">
        {["Resumen", "Histórico"].includes(view) && range}
        <button
          className="btn"
          onClick={() => exportCases(list, stages)}
          disabled={!list.length}
        >
          <Download size={16} />
          Exportar
        </button>
      </div>
    </div>
  );
  const search = (
    <label className="input">
      <Search size={16} />
      <input
        aria-label="Buscar en la tabla"
        placeholder="Referencia, archivo o responsable"
        value={term}
        onChange={(e) => setTerm(e.target.value)}
      />
    </label>
  );
  const table = (
    <Table key={filter + term} rows={list} data={data} select={select} />
  );
  if (view === "Resumen")
    return (
      <>
        {heading(
          "Resumen operativo",
          "Actividad de CREA y seguimiento de expedientes.",
        )}
        <Cards series={series} go={go} />
        <div className="charts">
          <Activity series={series} />
          <Donut active={active} data={data} go={go} />
        </div>
        <section className="panel">
          <header>
            <h2>
              Cuellos de botella <span className="badge">{blocked.length}</span>
            </h2>
            <button className="link" onClick={() => go("Fricciones")}>
              Ver todos <ArrowRight size={15} />
            </button>
          </header>
          <Table rows={blocked} data={data} select={select} short />
        </section>
      </>
    );
  if (view === "Expedientes")
    return (
      <>
        {heading(
          "Expedientes",
          "Busca por referencia, archivo, cliente o responsable actual.",
        )}
        <section className="panel">
          <header>
            {search}
            <Select
              label="Filtro de expedientes"
              value={filter}
              onChange={setFilter}
              icon={<SlidersHorizontal size={15} />}
              options={[
                "Todos",
                "Activos",
                "En tiempo",
                "En riesgo",
                "Bloqueado",
                "Con retraso",
                "Fuera de SLA",
                "Incidencias",
                "Finalizado",
                ...stages,
                "Otras etapas",
              ]}
            />
          </header>
          {table}
        </section>
      </>
    );
  if (view === "Flujo de etapas") return <Flow {...props} key={selected.ref} />;
  if (view === "Cumplimiento SLA")
    return (
      <>
        {heading(
          view,
          "Plazos por etapa de los expedientes abiertos. Selecciona una etapa para ver sus referencias.",
        )}
        <section className="panel">
          <header>
            <h2>Control por etapa</h2>
            <span>Dentro del plazo actual</span>
          </header>
          {stages.map((s, i) => {
            const group = active.filter((r) => r.idx === i),
              ok = group.filter((r) => !r.delay).length;
            return (
              <button
                key={s}
                className="stagebar"
                onClick={() => go("Expedientes", s)}
              >
                <b>{s}</b>
                <span>
                  {i === 4
                    ? "30 d imp. / 7 d exp."
                    : (data.rows[0]?.limits[i] ?? "—") + " h"}
                </span>
                <meter min="0" max={group.length || 1} value={ok} />
                <span>
                  {ok} / {group.length}
                </span>
                <ChevronRight size={16} />
              </button>
            );
          })}
        </section>
        <section className="panel">
          <header>
            <h2>Alertas de crédito y días libres</h2>
          </header>
          <Table
            rows={active.filter(
              (r) => r.credit <= 0 || (r.free <= 1 && r.idx <= 4),
            )}
            data={data}
            select={select}
          />
        </section>
      </>
    );
  const summary = data.bottlenecks,
    lead = summary?.stages[0],
    file = summary?.files[0];
  if (view === "Fricciones")
    return (
      <>
        {heading(
          "Fricciones de CREA",
          "Horas que superan el SLA actual. La asignación indica quién lleva el expediente.",
        )}
        {summary && lead && (
          <section className="panel pad">
            <h2>
              {summary.total > 0
                ? "Mayor retraso · " + lead.name
                : "Sin plazos vencidos"}
            </h2>
            {summary.total > 0 && (
              <p>
                {lead.excess.toFixed(2)} h de {summary.total.toFixed(2)} h
                acumuladas en CREA (
                {((100 * lead.excess) / summary.total).toFixed(1)} %).{" "}
                {lead.overdue} de {lead.active} expedientes en {lead.name}{" "}
                superan su plazo. {lead.blocked} tienen bloqueo, incluidos los
                que aún están a tiempo.
              </p>
            )}
            {file && (
              <p>
                Archivo con más horas fuera de plazo en toda el área ·{" "}
                <b>{file.name}</b> · {file.excess.toFixed(2)} h en{" "}
                {file.overdue} expedientes.
              </p>
            )}
            <div className="actions">
              {summary.total > 0 && (
                <button
                  className="btn"
                  onClick={() => go("Expedientes", lead.name)}
                >
                  Abrir {lead.name}
                  <ArrowRight size={15} />
                </button>
              )}
              {file && (
                <button
                  className="btn"
                  onClick={() => {
                    setBy("Expedientes");
                    setTerm(term === file.name ? "" : file.name);
                  }}
                >
                  {term === file.name
                    ? "Quitar filtro de archivo"
                    : "Filtrar por archivo"}
                </button>
              )}
            </div>
          </section>
        )}
        <div className="pair">
          <Bars title="Retraso por responsable" rows={list} group={owner} />
          <Bars title="Retraso por archivo" rows={list} group={(r) => r.file} />
        </div>
        <section className="panel">
          <header>
            {search}
            <Select
              label="Agrupación"
              value={by}
              onChange={setBy}
              options={["Expedientes", "Causas"]}
            />
          </header>
          {by === "Expedientes" ? (
            table
          ) : (
            <Bars
              title="Motivos de bloqueo"
              rows={list}
              group={(r) => r.reason || "Plazo vencido"}
            />
          )}
        </section>
      </>
    );
  return (
    <>
      {heading(
        "Histórico",
        "Incidencias de expedientes finalizados en el periodo. El semáforo muestra revisiones registradas.",
      )}
      <div className="pair">
        {[
          "Mayor atraso por expediente",
          "Cliente",
          "Semáforo aduanal",
          "Mercancía",
        ].map((label, i) => (
          <Bars
            key={label}
            title={label}
            rows={i === 2 ? list : list.filter((r) => r.late)}
            group={
              [
                (r: Case) => {
                  const delays = r.hours.map((h, i) => h - r.limits[i]);
                  return r.events[delays.indexOf(Math.max(...delays))].owner;
                },
                (r: Case) => r.client,
                (r: Case) => r.customs + " · " + (r.red ? "Rojo" : "Verde"),
                (r: Case) => r.cargo,
              ][i]
            }
            count
          />
        ))}
      </div>
      <section className="panel">
        <header>
          <h2>Finalizados</h2>
          {search}
        </header>
        {table}
      </section>
    </>
  );
}
function Bars({
  rows,
  group,
  title,
  count = false,
}: {
  rows: Case[];
  group: (r: Case) => string;
  title: string;
  count?: boolean;
}) {
  const sorted = aggregate(rows, group, (r) => (count ? 1 : r.delay));
  return (
    <section className="panel bars">
      <header>
        <h2>{title}</h2>
        <small>{count ? "Expedientes" : "Horas"}</small>
      </header>
      {sorted.length ? (
        sorted.map(([key, value]) => (
          <div key={key}>
            <span>{key}</span>
            <meter min={0} max={sorted[0][1] || 1} value={value} />
            <b>{count ? value : Math.round(value * 10) / 10 + " h"}</b>
          </div>
        ))
      ) : (
        <Empty>Sin incidencias.</Empty>
      )}
    </section>
  );
}
function Flow({ selected: r, data, go, chat }: Props) {
  const [stage, set] = useState(r.idx),
    [detail, show] = useState(false);
  const event = r.events[stage];
  const avg = useMemo(() => {
    const past = data.rows.filter((c) => c.done && c.operation === r.operation);
    return past.length
      ? past.reduce((a, c) => a + c.hours[stage], 0) / past.length
      : 0;
  }, [stage, data, r]);
  const facts = (
    <dl>
      {Object.entries({
        Responsable: event?.owner ?? "Por asignar",
        Puesto: data.roles[stage],
        Inicio: event ? date(event.start) : "Pendiente",
        Fin: event?.end ? date(event.end) : "Pendiente",
        Duración: event ? duration(r.hours[stage]) : "—",
        "Límite de SLA": r.limits[stage] + " h",
        "Promedio histórico": avg ? duration(avg) : "Sin muestra",
        Archivo: r.file,
        "Días de crédito": r.credit,
        "Días libres": r.done ? "Cerrado" : r.free,
        "Fin estimado": r.eta ? date(r.eta) : "Finalizado",
        Mercancía: r.cargo,
      }).map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
  const log = (
    <div className="log">
      {r.events.map((e, i) => (
        <button key={i} onClick={() => set(i)}>
          <Clock3 size={15} />
          <span>
            <b>{data.stages[i]}</b> · {e.owner}
            <small>
              {date(e.start)} · {e.end ? "Completada" : "En curso"}{" "}
              {e.parallel ? " · En paralelo" : ""}
            </small>
          </span>
        </button>
      ))}
    </div>
  );
  return (
    <>
      <div className="title">
        <div>
          <h1>{r.ref}</h1>
          <p>
            {r.client} · {r.operation} · {r.customs}
          </p>
        </div>
        <div className="actions">
          <button className="btn" onClick={() => go("Expedientes")}>
            Cambiar expediente
          </button>
          <button className="btn primary" onClick={chat}>
            <MessagesSquare size={16} />
            Consultar a AURA
          </button>
        </div>
      </div>
      <section className="panel">
        <header>
          <h2>Flujo de etapas</h2>
          <Status value={r.state} />
        </header>
        <div className="steps">
          {data.stages.map((s, i) => (
            <button
              key={s}
              className={
                (r.hours[i] > r.limits[i] || (i === r.idx && r.reason)
                  ? "bad"
                  : r.events[i]?.end
                    ? "done"
                    : i === r.idx
                      ? "now"
                      : "") + (stage === i ? " chosen" : "")
              }
              title={r.events[i]?.owner}
              onClick={() => set(i)}
            >
              <i>{r.events[i]?.end ? <Check size={17} /> : i + 1}</i>
              <b>{s}</b>
              <small>
                {r.events[i]?.parallel
                  ? "En paralelo"
                  : r.hours[i] != null
                    ? duration(r.hours[i])
                    : "Pendiente"}
              </small>
            </button>
          ))}
        </div>
      </section>
      {risk(r) && (
        <div className="notice">
          <TriangleAlert size={17} />
          {r.reason || "Plazo vencido"} · {r.file} · {duration(r.delay)} fuera
          del plazo
        </div>
      )}
      <div className="charts">
        <section className="panel">
          <header>
            <h2>{data.stages[stage]}</h2>
            <button className="link" onClick={() => show(true)}>
              Ver detalle <ArrowRight size={15} />
            </button>
          </header>
          {facts}
        </section>
        <section className="panel">
          <header>
            <h2>Bitácora</h2>
          </header>
          {log}
        </section>
      </div>
      {detail && (
        <Modal
          title={data.stages[stage] + " · " + r.ref}
          side
          close={() => show(false)}
        >
          {event?.blocked_at && (
            <p>
              Bloqueo registrado el {date(event.blocked_at)} ·{" "}
              {duration(
                (stamp(event.end || data.time) - stamp(event.blocked_at)) /
                  3600000,
              )}{" "}
              hasta el cierre de etapa o el corte.
            </p>
          )}
          <p>
            {!event
              ? "Etapa pendiente."
              : r.hours[stage] > r.limits[stage]
                ? "Se superó el plazo por " +
                  duration(r.hours[stage] - r.limits[stage])
                : "Dentro del plazo de esta etapa."}
          </p>
          {facts}
          {log}
        </Modal>
      )}
    </>
  );
}
