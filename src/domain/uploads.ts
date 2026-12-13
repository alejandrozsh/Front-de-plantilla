export const maxFiles = 4;
export const maxSize = 6 * 1024 * 1024;
export type Reading = {
  text: string;
  score: number;
  review: boolean;
  objects: string[];
  barcodes: string[];
  alternatives: string[];
  reasons: string[];
  fields?: Record<string, string>;
  format: string;
  preview: string;
};
export type Outcome =
  | { name: string; result: Reading; error?: never }
  | { name: string; error: string; result?: never };

export function checkFile(file: Pick<File, "size">) {
  if (!file.size) return "El archivo está vacío.";
  if (file.size > maxSize)
    return "Supera los 6 MB. Reduce el tamaño y vuelve a intentarlo.";
  return "";
}

export function combineReadings(text: string, files: Outcome[]) {
  const readings = files.flatMap((f) => (f.result ? [f.result] : []));
  const raw = [text.trim(), ...readings.map((r) => r.text.trim())]
    .filter(Boolean)
    .join("\n");
  const truncated = raw.length > 1500;
  const unique = (items: string[]) => [...new Set(items)];
  return {
    text: raw.slice(0, 1500),
    truncated,
    hasResults: readings.length > 0,
    review: truncated || readings.some((r) => r.review),
    codes: unique(readings.flatMap((r) => r.barcodes)),
    objects: unique(readings.flatMap((r) => r.objects)),
    alternatives: unique(readings.flatMap((r) => r.alternatives)).slice(0, 4),
  };
}
