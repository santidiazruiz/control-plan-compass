import { describe, expect, it } from "vitest";
import { allowedStatuses } from "./operations";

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
});
