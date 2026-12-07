import { describe, expect, it } from "vitest";
import { allowedStatuses, operationDate, parseOperationAmount } from "./operations";

describe("allowedStatuses", () => {
  it("sin aprobar no ofrece cerrar ni anular", () => {
    expect(allowedStatuses("registrada", false)).toEqual(["borrador", "en_revision", "observada"]);
  });
  it("con aprobar ofrece cerrar y anular", () => {
    expect(allowedStatuses("registrada", true)).toContain("cerrada");
    expect(allowedStatuses("registrada", true)).toContain("anulada");
  });
  it("sin aprobar no se puede reabrir una cerrada", () => {
    expect(allowedStatuses("cerrada", false)).toEqual([]);
  });
  it("con aprobar se puede reabrir una anulada", () => {
    expect(allowedStatuses("anulada", true)).toContain("registrada");
  });
  it("sin aprobar no se puede reabrir una anulada", () => {
    expect(allowedStatuses("anulada", false)).toEqual([]);
  });
  it("con aprobar se puede reabrir una cerrada", () => {
    expect(allowedStatuses("cerrada", true)).toContain("registrada");
  });
});

describe("montos de operaciones", () => {
  it("permite omitir el monto", () => expect(parseOperationAmount(" ")).toBeNull());
  it("permite cero", () => expect(parseOperationAmount("0")).toBe(0));
  it("acepta decimales con coma", () => expect(parseOperationAmount("123,45")).toBe(123.45));
  it("rechaza montos negativos", () => expect(() => parseOperationAmount("-0.01")).toThrow());
  it("rechaza valores no finitos", () => expect(() => parseOperationAmount("Infinity")).toThrow());
  it("rechaza texto", () => expect(() => parseOperationAmount("abc")).toThrow());
});

describe("fecha de operación", () => {
  it("convierte una fecha válida", () =>
    expect(operationDate("2026-12-07T13:13:00Z")).toBe("2026-12-07T13:13:00.000Z"));
  it("rechaza una fecha vacía", () => expect(() => operationDate("")).toThrow());
  it("rechaza una fecha inválida", () => expect(() => operationDate("inválida")).toThrow());
});
