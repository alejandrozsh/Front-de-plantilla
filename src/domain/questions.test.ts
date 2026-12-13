import { expect, test } from "vitest";
import { question } from "./questions";
test("solicita evidencia faltante sin contradecir una descripción completa", () => {
  expect(question("Café de Veracruz", "")?.answers[0][0]).toBe("Sin tostar");
  expect(question("Café Veracruz sin tostar", "0901")?.answers[0][0]).toBe(
    "Sin descafeinar",
  );
  expect(
    question("Café Veracruz sin tostar sin descafeinar", "0901"),
  ).toBeUndefined();
  expect(question("arroz", "100640")).toBeUndefined();
});
