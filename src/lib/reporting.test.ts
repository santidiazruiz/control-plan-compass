import { describe, expect, it } from "vitest";
import {
  addDays,
  defaultPeriod,
  financeByAccount,
  lowStockProducts,
  operationsByStatus,
  periodBounds,
  toCsv,
  dateKey,
  readAllRows,
} from "./reporting";

describe("períodos", () => {
  it("usa el día anterior en Argentina antes de las 03 UTC", () =>
    expect(dateKey(new Date("2026-12-10T01:00:00Z"), "America/Argentina/Cordoba")).toBe(
      "2026-12-09",
    ));
  it("usa los últimos 30 días inclusivos", () =>
    expect(defaultPeriod(new Date("2026-12-09T12:00:00Z"), "America/Argentina/Cordoba")).toEqual({
      from: "2026-11-10",
      to: "2026-12-09",
    }));
  it("calcula el día según la zona horaria de la empresa", () =>
    expect(
      periodBounds({ from: "2026-12-09", to: "2026-12-09" }, "America/Argentina/Cordoba"),
    ).toEqual({
      start: "2026-12-09T03:00:00.000Z",
      end: "2026-12-10T03:00:00.000Z",
    }));
  it("cruza de mes correctamente", () => expect(addDays("2026-12-01", -1)).toBe("2026-11-30"));
  it("rechaza un período invertido", () =>
    expect(() => periodBounds({ from: "2026-12-10", to: "2026-12-09" }, "UTC")).toThrow(
      "La fecha desde no puede ser posterior",
    ));
  it("rechaza fechas inexistentes", () =>
    expect(() => periodBounds({ from: "2026-02-30", to: "2026-03-01" }, "UTC")).toThrow());
});

describe("resúmenes", () => {
  it("cuenta operaciones por estado e incluye estados sin movimiento", () => {
    const result = operationsByStatus([
      { status: "registrada" },
      { status: "registrada" },
      { status: "cerrada" },
    ]);
    expect(result.find((row) => row.status === "registrada")?.count).toBe(2);
    expect(result.find((row) => row.status === "anulada")?.count).toBe(0);
  });
  it("separa ingresos y egresos por cuenta y excluye transferencias", () =>
    expect(
      financeByAccount(
        [
          { account_id: "a", kind: "ingreso", amount: 100 },
          { account_id: "a", kind: "egreso", amount: 25 },
          { account_id: "a", kind: "transferencia", amount: 50 },
        ],
        [{ id: "a", name: "Caja" }],
      ),
    ).toEqual([{ id: "a", name: "Caja", ingresos: 100, egresos: 25 }]));
  it("incluye stock igual al mínimo y negativo", () =>
    expect(
      lowStockProducts([
        { id: "a", qty: 5, min_stock: 5 },
        { id: "b", qty: -1, min_stock: 0 },
        { id: "c", qty: 6, min_stock: 5 },
      ]).map((row) => row.id),
    ).toEqual(["a", "b"]));
});

describe("CSV", () => {
  it("neutraliza fórmulas en texto sin modificar números negativos", () =>
    expect(toCsv([["=1+1", " @SUM(A1)", -5]])).toBe("\uFEFF'=1+1,' @SUM(A1),-5"));
  it("escapa comas, comillas y saltos de línea", () =>
    expect(
      toCsv([
        ["Detalle", "Monto"],
        ['Caja "A", central\nTurno 2', 12.5],
      ]),
    ).toBe('\uFEFFDetalle,Monto\r\n"Caja ""A"", central\nTurno 2",12.5'));
});

describe("lectura completa", () => {
  it("incluye filas más allá de la primera página", async () => {
    const rows = Array.from({ length: 501 }, (_, id) => ({ id }));
    const result = await readAllRows(async (from, to) => ({
      data: rows.slice(from, to + 1),
      error: null,
    }));
    expect(result).toHaveLength(501);
    expect(result[500]?.id).toBe(500);
  });
  it("no devuelve totales parciales ante un error", async () => {
    await expect(
      readAllRows(async () => ({ data: null, error: new Error("No disponible") })),
    ).rejects.toThrow("No disponible");
  });
});
