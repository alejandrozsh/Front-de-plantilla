export type Event = {
  owner: string;
  blocked_at?: string | null;
  start: string;
  end: string | null;
  parallel: boolean;
};
export type Case = {
  ref: string;
  client: string;
  cargo: string;
  operation: string;
  customs: string;
  credit: number;
  file: string;
  red: boolean;
  events: Event[];
  idx: number;
  hours: number[];
  limits: number[];
  state: string;
  eta: string | null;
  reason: string;
  free: number;
  delay: number;
  done: boolean;
  late: boolean;
};
export type Data = {
  time: string;
  demo: boolean;
  stages: string[];
  roles: string[];
  means: number[];
  bottlenecks?: {
    total: number;
    stages: {
      name: string;
      active: number;
      blocked: number;
      overdue: number;
      excess: number;
    }[];
    files: { name: string; overdue: number; excess: number }[];
  };
  rows: Case[];
};
export type View =
  | "Resumen"
  | "Expedientes"
  | "Flujo de etapas"
  | "Cumplimiento SLA"
  | "Fricciones"
  | "Histórico"
  | "Asistente AURA"
  | "Experto arancelario"
  | "Configuración";
export type Navigate = (v: View, filter?: string) => void;
export const owner = (r: Case) => r.events.at(-1)!.owner;
export const stamp = (t: string) => new Date(t).getTime();
export const date = (t: string) =>
  new Date(t).toLocaleString("es-MX", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "America/Mexico_City",
  });
export const duration = (h: number) =>
  Math.floor(Math.round(h * 60) / 60) +
  " h " +
  String(Math.round(h * 60) % 60).padStart(2, "0") +
  " min";
export const initials = (s: string) =>
  s
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("");
export const day = 86400000;
export const open = (r: Case) => !r.done;
export const risk = (r: Case) => !r.done && (r.delay > 0 || !!r.reason);
export function aggregate(
  rows: Case[],
  key: (r: Case) => string,
  value: (r: Case) => number = () => 1,
) {
  const result = new Map<string, number>();
  rows.forEach((r) => {
    const k = key(r);
    result.set(k, (result.get(k) ?? 0) + value(r));
  });
  return Array.from(result).sort((a, b) => b[1] - a[1]);
}
export function metrics(data: Data, days: number) {
  const end = stamp(data.time),
    step = days === 1 ? day / 12 : day,
    n = days === 1 ? 12 : days;
  const series = Array.from({ length: n }, (_, i) => {
    const b = end - (n - i - 1) * step,
      a = b - step;
    const label = new Date(b)
      .toLocaleString(
        "es-MX",
        days === 1
          ? {
              hour: "2-digit",
              minute: "2-digit",
              hour12: false,
              timeZone: "America/Mexico_City",
            }
          : { day: "2-digit", month: "short", timeZone: "America/Mexico_City" },
      )
      .replace(".", "");
    let created = 0,
      closed = 0,
      active = 0,
      blocked = 0,
      overdue = 0,
      compliant = 0;
    for (const r of data.rows) {
      const start = stamp(r.events[0].start);
      if (start > b) continue;
      if (start > a) created++;
      const finish = r.events.at(-1)!.end;
      if (finish && stamp(finish) <= b) {
        if (stamp(finish) > a) closed++;
        continue;
      }
      active++;
      const idx = r.events.findLastIndex((e) => stamp(e.start) <= b);
      const elapsed = (b - stamp(r.events[idx].start)) / 3600000;
      if (elapsed > r.limits[idx]) overdue++;
      const since = r.events[idx].blocked_at;
      if (since ? stamp(since) <= b : idx === r.idx && r.reason) blocked++;
      if (
        elapsed <= r.limits[idx] &&
        r.hours.slice(0, idx).every((h, j) => h <= r.limits[j])
      )
        compliant++;
    }
    return {
      label,
      created,
      closed,
      stats: [
        active,
        blocked,
        overdue,
        active ? Math.round((compliant * 1000) / active) / 10 : 0,
      ],
    };
  });
  return series;
}
export function exportCases(rows: Case[], stages: string[]) {
  const csv = [
    [
      "Referencia",
      "Cliente",
      "Archivo",
      "Responsable",
      "Etapa",
      "Estado",
      "Exceso (h)",
      "Crédito (días)",
      "Motivo",
    ],
    ...rows.map((r) => [
      r.ref,
      r.client,
      r.file,
      owner(r),
      stages[r.idx],
      r.state,
      r.delay,
      r.credit,
      r.reason,
    ]),
  ]
    .map((row) =>
      row
        .map(
          (c) =>
            '"' +
            String(c)
              .replace(/^[=+@\-\t\r]/, "'$&")
              .replaceAll('"', '""') +
            '"',
        )
        .join(","),
    )
    .join("\r\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }),
  );
  link.download = "AURA-CREA.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
}
