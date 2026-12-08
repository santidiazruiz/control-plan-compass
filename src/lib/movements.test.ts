import { describe, it, expect } from "vitest";
import { numericValue, lowStock, stockPayload, financePayload, correction } from "./movements";
const stock = {
  companyId: "a",
  itemId: "item",
  warehouseId: "origin",
  destinationId: "destination",
  kind: "entrada" as const,
  quantity: "2,5",
  reason: "",
  operationId: null,
};
const finance = {
  companyId: "a",
  accountId: "origin",
  destinationId: "destination",
  kind: "ingreso" as const,
  amount: "100,50",
  category: "",
  description: "",
  operationId: null,
};
describe("cantidades", () => {
  it("permite decimales con coma", () => expect(numericValue("2,5")).toBe(2.5));
  it("rechaza cantidades cero", () => expect(() => numericValue("0")).toThrow());
  it("rechaza negativos", () => expect(() => numericValue("-1")).toThrow());
  it("rechaza valores no finitos", () => expect(() => numericValue("Infinity")).toThrow());
  it("permite mínimo cero", () => expect(numericValue("0", true)).toBe(0));
  it("rechaza mínimo negativo", () => expect(() => numericValue("-1", true)).toThrow());
});
describe("alerta de stock", () => {
  it("marca stock negativo aunque el mínimo sea cero", () => expect(lowStock(-1, 0)).toBe(true));
  it("marca cantidad igual al mínimo positivo", () => expect(lowStock(5, 5)).toBe(true));
  it("marca cantidad debajo del mínimo positivo", () => expect(lowStock(4, 5)).toBe(true));
  it("no marca cero cuando el mínimo es cero", () => expect(lowStock(0, 0)).toBe(false));
  it("no marca stock superior al mínimo", () => expect(lowStock(6, 5)).toBe(false));
});
describe("movimientos de inventario", () => {
  it("crea una entrada sin datos de autoría", () =>
    expect(stockPayload(stock, "g")).toEqual([
      {
        company_id: "a",
        item_id: "item",
        warehouse_id: "origin",
        kind: "entrada",
        quantity: 2.5,
        reason: null,
        operation_id: null,
      },
    ]));
  it("exige motivo para ajuste positivo", () =>
    expect(() => stockPayload({ ...stock, kind: "ajuste_positivo" }, "g")).toThrow());
  it("exige motivo para ajuste negativo", () =>
    expect(() => stockPayload({ ...stock, kind: "ajuste_negativo", reason: " " }, "g")).toThrow());
  it("crea dos filas de transferencia con el mismo grupo y cantidad", () =>
    expect(stockPayload({ ...stock, kind: "transferencia" }, "g")).toEqual([
      {
        company_id: "a",
        item_id: "item",
        warehouse_id: "origin",
        kind: "transferencia_out",
        quantity: 2.5,
        reason: null,
        operation_id: null,
        transfer_group_id: "g",
      },
      {
        company_id: "a",
        item_id: "item",
        warehouse_id: "destination",
        kind: "transferencia_in",
        quantity: 2.5,
        reason: null,
        operation_id: null,
        transfer_group_id: "g",
      },
    ]));
  it("rechaza transferencia al mismo depósito", () =>
    expect(() =>
      stockPayload({ ...stock, kind: "transferencia", destinationId: "origin" }, "g"),
    ).toThrow());
  it("rechaza cantidad cero", () =>
    expect(() => stockPayload({ ...stock, quantity: "0" }, "g")).toThrow());
});
describe("movimientos financieros", () => {
  it("exige monto mayor que cero", () =>
    expect(() => financePayload({ ...finance, amount: "0" })).toThrow());
  it("crea una transferencia única entre cuentas distintas", () =>
    expect(financePayload({ ...finance, kind: "transferencia" })).toEqual({
      company_id: "a",
      account_id: "origin",
      transfer_account_id: "destination",
      kind: "transferencia",
      amount: 100.5,
      category: null,
      description: null,
      operation_id: null,
    }));
  it("rechaza transferencia a la misma cuenta", () =>
    expect(() =>
      financePayload({ ...finance, kind: "transferencia", destinationId: "origin" }),
    ).toThrow());
  it("no asigna destino a un ingreso", () =>
    expect(financePayload(finance).transfer_account_id).toBeNull());
});
const original = {
  id: "f1",
  account_id: "a",
  transfer_account_id: null,
  kind: "ingreso",
  amount: 50,
  category: "Ventas",
  operation_id: "op",
};
describe("correcciones", () => {
  it("invierte un ingreso conservando el importe y operación", () =>
    expect(correction(original)).toEqual({
      accountId: "a",
      destinationId: "",
      kind: "egreso",
      amount: "50",
      category: "Ventas",
      description: "Corrección de f1",
      operationId: "op",
    }));
  it("invierte un egreso", () =>
    expect(correction({ ...original, kind: "egreso" }).kind).toBe("ingreso"));
  it("invierte origen y destino de una transferencia", () =>
    expect(correction({ ...original, kind: "transferencia", transfer_account_id: "b" })).toEqual({
      accountId: "b",
      destinationId: "a",
      kind: "transferencia",
      amount: "50",
      category: "Ventas",
      description: "Corrección de f1",
      operationId: "op",
    }));
  it("no modifica el registro original", () => {
    const copy = { ...original };
    correction(original);
    expect(original).toEqual(copy);
  });
});
