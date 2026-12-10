import { describe, expect, it } from "vitest";
import { manualAlertPayload } from "./alerts";

const input = {
  companyId: "company",
  title: " Revisar depósito ",
  detail: " Control pendiente ",
  severity: "media",
};

describe("alertas manuales", () => {
  it("crea una alerta manual nueva sin campos de autoría", () =>
    expect(manualAlertPayload(input)).toEqual({
      company_id: "company",
      title: "Revisar depósito",
      detail: "Control pendiente",
      severity: "media",
      kind: "manual",
      status: "nueva",
    }));
  it("exige un título", () => expect(() => manualAlertPayload({ ...input, title: " " })).toThrow());
  it("limita el título a 200 caracteres", () =>
    expect(() => manualAlertPayload({ ...input, title: "x".repeat(201) })).toThrow());
  it("rechaza severidades desconocidas", () =>
    expect(() => manualAlertPayload({ ...input, severity: "urgente" })).toThrow());
  it("guarda un detalle vacío como nulo", () =>
    expect(manualAlertPayload({ ...input, detail: " " }).detail).toBeNull());
});
