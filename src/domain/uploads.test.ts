import { expect, it } from "vitest";
import { checkFile, combineReadings, maxSize, type Reading } from "./uploads";
const report: Reading = {
  format: "HEIF",
  preview: "",
  text: "ETIQUETA",
  objects: [],
  alternatives: [],
  review: false,
  score: 98,
  reasons: [],
  barcodes: ["12345678"],
};
it("conserva lo escrito y aprovecha los archivos legibles en el orden elegido", () => {
  const data = combineReadings("Especificación", [
    { name: "uno", result: report },
    { name: "dos", error: "dañado" },
    { name: "tres", result: { ...report, text: "MATERIAL", review: true } },
  ]);
  expect(data.text).toBe("Especificación\nETIQUETA\nMATERIAL");
  expect(data.review).toBe(true);
  expect(data.codes).toEqual(["12345678"]);
});
it("evita recortes silenciosos", () => {
  const r = combineReadings("a".repeat(1499), [{ name: "f", result: report }]);
  expect(r.truncated && r.review).toBe(true);
  expect(r.text.length).toBe(1500);
});
it("valida los límites sin filtrar por el nombre", () => {
  expect(checkFile({ size: 0 })).toContain("vacío");
  expect(checkFile({ size: maxSize })).toBe("");
  expect(checkFile({ size: maxSize + 1 })).toContain("6 MB");
});
it("una carga sin lecturas no sustituye el contenido anterior", () => {
  expect(
    combineReadings("texto", [{ name: "x", error: "inválido" }]).hasResults,
  ).toBe(false);
});
