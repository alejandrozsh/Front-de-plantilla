import { expect, test } from "vitest";
import {
  duration,
  metrics,
  aggregate,
  risk,
  type Case,
  type Data,
} from "./operations";
const row = {
  ref: "CR-001",
  done: false,
  state: "Con retraso",
  events: [
    {
      start: "2026-01-01T01:00:00Z",
      blocked_at: "2026-01-01T10:00:00Z",
      owner: "A",
      end: null,
    },
  ],
  idx: 0,
  hours: [23],
  limits: [8],
  delay: 15,
  reason: "Revisión",
} as Case;
const data = { rows: [row], time: "2026-01-02T00:00:00Z" } as Data;
test("agrega horas y clasifica fricciones", () => {
  expect(
    aggregate(
      [row, row],
      (r) => r.ref,
      (r) => r.delay,
    ),
  ).toEqual([["CR-001", 30]]);
  expect(risk(row)).toBe(true);
  expect(risk({ ...row, done: true })).toBe(false);
});
test("un bloqueo no se cuenta antes de su inicio", () => {
  const points = metrics(data, 1);
  expect(points).toHaveLength(12);
  expect(points[0].stats).toEqual([1, 0, 0, 100]);
  expect(points.at(-1)?.stats).toEqual([1, 1, 1, 0]);
  expect(points.reduce((a, b) => a + b.created, 0)).toBe(1);
});
test("expedientes cerrados salen del inventario", () => {
  const series = metrics(
    {
      ...data,
      rows: [
        {
          ...row,
          done: true,
          events: [{ ...row.events[0], end: "2026-01-01T23:10:00Z" }],
        },
      ],
    },
    7,
  );
  expect(series.at(-1)?.closed).toBe(1);
  expect(series.at(-1)?.stats[0]).toBe(0);
});
test("redondea los minutos una vez", () =>
  expect(duration(1.999)).toBe("2 h 00 min"));
