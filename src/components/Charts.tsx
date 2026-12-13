import { useState, useId } from "react";
import {
  ArrowUpRight,
  ArrowDownRight,
  FolderOpen,
  ShieldAlert,
  Clock3,
  ChartNoAxesCombined,
} from "lucide-react";
import {
  metrics,
  type Case,
  type Data,
  type Navigate,
} from "../domain/operations";
type Series = ReturnType<typeof metrics>;
function path(values: number[], w: number, h: number, max: number, min = 0) {
  const pts = values.map((v, i) => [
    (w * i) / Math.max(1, values.length - 1),
    h - ((v - min) / Math.max(1, max - min)) * h,
  ]);
  return pts
    .map(([x, y], i) => {
      if (!i) return "M0 " + y;
      const [px, py] = pts[i - 1],
        d = (x - px) * 0.43;
      return (
        "C" + (px + d) + " " + py + " " + (x - d) + " " + y + " " + x + " " + y
      );
    })
    .join(" ");
}
const labels = [
  "Expedientes activos",
  "Bloqueados",
  "Fuera de SLA",
  "Cumplimiento SLA",
];
const colors = ["#9981ff", "#ff7886", "#ffb35d", "#43d8b0"];
export function Cards({ series, go }: { series: Series; go: Navigate }) {
  return (
    <section className="cards">
      {[FolderOpen, ShieldAlert, Clock3, ChartNoAxesCombined].map((Icon, i) => {
        const color = colors[i],
          values = series.map((d) => d.stats[i]),
          v = values.at(-1)!,
          diff = +(v - values[0]).toFixed(1),
          good = i === 1 || i === 2 ? diff <= 0 : diff >= 0;
        const line = path(
          values,
          100,
          32,
          Math.max(...values),
          Math.min(...values),
        );
        return (
          <button
            className="panel kpi"
            key={i}
            onClick={() =>
              i === 3
                ? go("Cumplimiento SLA")
                : go("Expedientes", ["Activos", "Bloqueado", "Fuera de SLA"][i])
            }
          >
            <div className="flex">
              <i className="tile" style={{ color, background: color + "18" }}>
                <Icon size={18} />
              </i>
              {labels[i]}
            </div>
            <strong>
              {v.toLocaleString("es-MX")}
              {i === 3 ? "%" : ""}
            </strong>
            <div className="delta">
              <b className={good ? "green" : "red"}>
                {diff >= 0 ? (
                  <ArrowUpRight size={14} />
                ) : (
                  <ArrowDownRight size={14} />
                )}
                {Math.abs(diff)}
                {i === 3 ? " pp" : ""}
              </b>
              desde el inicio
            </div>
            <svg
              className="spark"
              viewBox="0 -3 100 44"
              preserveAspectRatio="none"
              aria-hidden
            >
              <defs>
                <linearGradient id={"k" + i} x2="0" y2="1">
                  <stop stopColor={color} stopOpacity=".28" />
                  <stop offset="1" stopColor={color} stopOpacity="0" />
                </linearGradient>
              </defs>
              <path d={line + " L100 40 H0Z"} fill={"url(#k" + i + ")"} />
              <path
                d={line}
                stroke={color}
                fill="none"
                strokeWidth="2"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
          </button>
        );
      })}
    </section>
  );
}
export function Activity({ series }: { series: Series }) {
  const id = useId(),
    [hover, setHover] = useState(-1),
    [show, toggle] = useState([true, true]);
  const values = [series.map((x) => x.created), series.map((x) => x.closed)];
  const max = Math.max(4, Math.ceil(Math.max(...values.flat()) / 20) * 20),
    palette = ["#9980ff", "#3ddabb"];
  const pos = (hover / (series.length - 1)) * 100;
  return (
    <section className="panel chart">
      <header>
        <h2>Flujo de expedientes</h2>
        <div className="legend">
          {["Ingresos", "Finalizados"].map((v, i) => (
            <button
              key={v}
              className={!show[i] ? "off" : ""}
              onClick={() => toggle(show.map((s, j) => (i === j ? !s : s)))}
            >
              <i style={{ background: palette[i] }} />
              {v}
            </button>
          ))}
        </div>
      </header>
      <div
        className="plot"
        onMouseLeave={() => setHover(-1)}
        onPointerMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          setHover(
            Math.round(
              Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)) *
                (series.length - 1),
            ),
          );
        }}
      >
        {[0, 1, 2, 3, 4].map((i) => (
          <div className="gridline" key={i} style={{ top: i * 25 + "%" }}>
            <span>{max - (i * max) / 4}</span>
          </div>
        ))}
        <svg
          viewBox="0 0 600 180"
          preserveAspectRatio="none"
          role="img"
          aria-label="Ingresos y finalizaciones por intervalo"
        >
          {values.map((vals, i) => {
            const line = path(vals, 600, 180, max);
            return (
              show[i] && (
                <g key={i}>
                  <defs>
                    <linearGradient id={id + i} x2="0" y2="1">
                      <stop stopColor={palette[i]} stopOpacity=".30" />
                      <stop
                        offset="1"
                        stopColor={palette[i]}
                        stopOpacity=".005"
                      />
                    </linearGradient>
                  </defs>
                  <path
                    d={line + " L600 180H0Z"}
                    fill={"url(#" + id + i + ")"}
                  />
                  <path
                    d={line}
                    stroke={palette[i]}
                    strokeWidth="2.6"
                    fill="none"
                    vectorEffect="non-scaling-stroke"
                  />
                </g>
              )
            );
          })}
        </svg>
        {series.map(
          (s, i) =>
            i % Math.ceil(series.length / 7) === 0 && (
              <span
                key={i}
                style={{ left: (i / (series.length - 1)) * 100 + "%" }}
                className="axis"
              >
                {s.label}
              </span>
            ),
        )}
        {series[hover] && (
          <div className="cursor" style={{ left: pos + "%" }}>
            <div className="tip" style={pos > 60 ? { right: 8 } : { left: 8 }}>
              <b>{series[hover].label}</b>
              <div>Ingresos · {values[0][hover]}</div>
              <div>Finalizados · {values[1][hover]}</div>
            </div>
            {values.map(
              (v, i) =>
                show[i] && (
                  <i
                    key={i}
                    style={{
                      background: palette[i],
                      top: 100 - (v[hover] / max) * 100 + "%",
                    }}
                  />
                ),
            )}
          </div>
        )}
      </div>
    </section>
  );
}
export function Donut({
  active,
  data,
  go,
}: {
  active: Case[];
  data: Data;
  go: Navigate;
}) {
  const groups = data.stages
    .map((name, i) => ({
      name,
      count: active.filter((r) => r.idx === i).length,
    }))
    .sort((a, b) => b.count - a.count);
  const segments = [
    ...groups.slice(0, 4),
    {
      name: "Otras etapas",
      count: groups.slice(4).reduce((a, b) => a + b.count, 0),
    },
  ];
  const palette = ["#9174ff", "#4ed7bc", "#6cafff", "#ffb962", "#495169"];
  let offset = 0;
  return (
    <section className="panel donut">
      <header>
        <h2>Expedientes por etapa</h2>
        <span className="small">Activos</span>
      </header>
      <div className="donutbody">
        <div className="ring">
          <svg viewBox="0 0 120 120">
            {segments.map(({ name, count }, i) => {
              const share = (100 * count) / (active.length || 1),
                start = offset;
              offset += share;
              return (
                count > 0 && (
                  <circle
                    key={i}
                    cx="60"
                    cy="60"
                    r="50"
                    pathLength="100"
                    stroke={palette[i]}
                    strokeWidth="13"
                    fill="none"
                    strokeDasharray={Math.max(0.25, share - 1) + " 100"}
                    strokeDashoffset={-start}
                    transform="rotate(-90 60 60)"
                  >
                    <title>
                      {name} · {count}
                    </title>
                  </circle>
                )
              );
            })}
          </svg>
          <div>
            <strong>{active.length}</strong>Activos
          </div>
        </div>
        <div className="breakdown">
          {segments.map(({ name, count }, i) => (
            <button key={i} onClick={() => go("Expedientes", name)}>
              <i style={{ background: palette[i] }} />
              {name}
              <b>{count}</b>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
