export type Country = "MX" | "ES" | "US";
export type Source = { label: string; url: string };
export type Publication = {
  date: string;
  title: string;
  body: string;
  links: Source[];
  loaded: boolean;
};
export type Edition = {
  name: string;
  system: string;
  edition: string;
  cut: string;
  source: string;
  chapters: { id: string; title: string; n: number }[];
  events: Publication[];
};
export type Library = { checked: string; countries: Record<Country, Edition> };
export type Page = {
  chapter: string;
  title: string;
  edition: string;
  country: Country;
  prev: string | null;
  next: string | null;
  links: Source[];
  rows: {
    code: string;
    path: string[];
    url?: string;
    nico?: Record<string, string>;
    mentions?: { date: string; url: string }[];
  }[];
};
export const countries: [Country, string][] = [
  ["MX", "México"],
  ["ES", "España"],
  ["US", "Estados Unidos"],
];

/** Publicaciones oficiales posteriores a la edición que usa AURA. */
export function newer(events: Publication[]) {
  const i = events.findIndex((e) => e.loaded);
  return i < 0 ? [] : events.slice(0, i).filter((e) => e.date > events[i].date);
}

export function longDate(iso: string) {
  return new Date(iso + "T12:00:00").toLocaleDateString("es-MX", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

/** Da formato legible al código según el país. */
export function showCode(country: Country, code: string) {
  if (country === "MX") return code;
  const d = code.replace(/\D/g, "");
  if (country === "ES") return [d.slice(0, 4), d.slice(4, 6), d.slice(6, 8)].filter(Boolean).join(" ");
  return [d.slice(0, 4), d.slice(4, 6), d.slice(6, 8), d.slice(8, 10)].filter(Boolean).join(".");
}

/** Normaliza un código para comparar el seleccionado con las filas del capítulo. */
export function sameHeading(a: string, b: string, digits = 6) {
  return a.replace(/\D/g, "").slice(0, digits) === b.replace(/\D/g, "").slice(0, digits);
}

export type Affected = {
  code: string;
  page: number;
  description: string;
  igi: string | null;
  known: boolean;
};
export type Found = {
  date: string;
  title: string;
  url: string;
  /** Script equivalente para la terminal (EE. UU.). */
  command?: string;
  /** Archivo estructurado que se descarga al preparar (EE. UU. y España). */
  file?: string;
  error?: string;
  fracciones: Affected[];
};
export type CountryCheck = {
  source: string;
  url: string;
  status: "al día" | "nuevo" | "error";
  loaded?: string;
  latest?: string;
  error?: string;
  new: Found[];
};
export type UpdateCheck = { checked: string; countries: Record<Country, CountryCheck> };

/** Resumen de una búsqueda de actualizaciones para el país visible. */
export function checkSummary(check: CountryCheck) {
  if (check.status === "error") return `No se pudo consultar ${check.source}. Revisa la fuente oficial.`;
  if (!check.new.length) return `Al día: ${check.source} no muestra publicaciones posteriores a ${check.loaded}.`;
  const n = check.new.length,
    codes = check.new.reduce((t, f) => t + f.fracciones.length, 0);
  return (
    `${n === 1 ? "Hay una publicación nueva" : `Hay ${n} publicaciones nuevas`} en ${check.source}` +
    (codes ? ` que ${n === 1 ? "menciona" : "mencionan"} ${codes === 1 ? "una fracción" : codes + " fracciones"}.` : ".")
  );
}

/** Fecha y hora local de la última búsqueda. */
export function checkedAt(iso: string) {
  return new Date(iso).toLocaleString("es-MX", { dateStyle: "long", timeStyle: "short" });
}

export type PreparedItem = {
  country: Country;
  date: string;
  title: string;
  url: string;
  kind: "snice" | "dof" | "hts" | "nc" | "manual" | "error";
  error?: string;
  fractions?: number;
  pages?: number;
  report?: {
    title?: string;
    regime?: "tarifa" | "otro";
    effective?: string;
    mentions?: number;
    notes?: string[];
    pending?: { code: string; catalog: string; decree: string }[];
    discrepancies?: { code: string; catalog: string; decree: string }[];
    unknown?: string[];
    version?: string;
    added?: string[];
    removed?: string[];
    changed?: { code: string; field: string; before: unknown; after: unknown }[];
    changedCount?: number;
    codes?: number;
    addedCount?: number;
    removedCount?: number;
    files: string[];
  };
};
export type Prepared = { prepared: string; items: PreparedItem[] };
export type Applied = { applied: { title: string; kind: string }[]; restart: boolean; rag: string };

/** Fuentes que se pueden buscar y recargar, con lo que hace cada script. */
export const feeds: { id: Country; name: string; source: string; how: string; script: string }[] = [
  {
    id: "MX",
    name: "México",
    source: "DOF y SNICE",
    how: "Excel del SNICE → catálogo por capítulo. PDF del DOF → Markdown limpio → registro del decreto, menciones y notas. El Excel manda; el PDF no cambia aranceles.",
    script: "scripts/import_snice.py · dof_to_md.py · apply_dof.py",
  },
  {
    id: "US",
    name: "Estados Unidos",
    source: "HTS · USITC",
    how: "Descarga el JSON de la revisión más reciente del HTS, exige al menos 9 000 códigos y lo compara con el índice actual. Al aplicar guarda el anterior como US.previous.jsonl.",
    script: "Actualizar-HTS.bat <revisión> <fecha> · scripts/update_hts.py",
  },
  {
    id: "ES",
    name: "España",
    source: "NC · AEAT",
    how: "Cuando la nueva Nomenclatura Combinada ya se aplica (1 de enero), descarga su Excel de estructura, lo valida y lo compara. Los reglamentos de clasificación no traen archivo: se revisan en el enlace oficial.",
    script: "app/ingest/markets.py (mismo proceso que el botón)",
  },
];

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Una línea por archivo preparado: qué cambiaría en AURA al aplicarlo. */
export function preparedLine(item: PreparedItem) {
  const r = item.report;
  if (item.kind === "manual") return item.error ?? "Sin archivo estructurado: revísalo en la fuente.";
  if (item.kind === "error" || !r) return `No se pudo preparar: ${item.error ?? "sin detalle"}.`;
  if (item.kind === "hts" || item.kind === "nc")
    return `${(r.codes ?? 0).toLocaleString("es-MX")} códigos: ${plural(r.addedCount ?? 0, "nuevo", "nuevos")}, ${plural(r.removedCount ?? 0, "eliminado", "eliminados")} y ${plural(r.changedCount ?? 0, "con cambios", "con cambios")} frente al índice actual.`;
  if (item.kind === "snice")
    return `Excel ${r.version}: ${plural(r.added?.length ?? 0, "fracción nueva", "fracciones nuevas")}, ${plural(r.removed?.length ?? 0, "eliminada", "eliminadas")} y ${plural(r.changedCount ?? 0, "cambio", "cambios")}.`;
  const parts = [
    `${plural(item.fractions ?? 0, "fracción", "fracciones")} en la tabla (${plural(item.pages ?? 0, "página", "páginas")})`,
    r.regime === "otro" ? "modifica otro decreto, no la tarifa general" : "modifica la tarifa",
    r.effective ? `vigente desde el ${longDate(r.effective)}` : "vigencia sin fecha legible",
  ];
  if (r.notes?.length) parts.push(`notas: ${r.notes.join(", ")}`);
  if (r.pending?.length) parts.push(`${plural(r.pending.length, "arancel queda", "aranceles quedan")} pendiente del Excel del SNICE`);
  if (r.discrepancies?.length) parts.push(`${plural(r.discrepancies.length, "diferencia", "diferencias")} con el Excel vigente`);
  return parts.join(" · ") + ".";
}
