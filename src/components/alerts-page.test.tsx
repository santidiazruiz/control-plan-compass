import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AlertsPage } from "./alerts-page";

const mocks = vi.hoisted(() => ({
  insert: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
  create: true,
}));
vi.mock("@/lib/company", () => ({
  useCompany: () => ({ company: { id: "company-a", timezone: "UTC" }, permsLoading: false }),
  usePermission: (_module: string, action: string) =>
    action === "view" || (action === "create" && mocks.create),
}));
vi.mock("sonner", () => ({ toast: { success: mocks.success, error: mocks.error } }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => {
      const chain = {
        select: () => chain,
        eq: () => chain,
        order: () => chain,
        range: () => Promise.resolve({ data: [], error: null }),
        insert: mocks.insert,
      };
      return chain;
    },
  },
}));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.create = true;
  mocks.insert.mockResolvedValue({ error: null });
});
afterEach(cleanup);

function open() {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <AlertsPage />
    </QueryClientProvider>,
  );
}

describe("alta de alertas", () => {
  it("guarda una alerta manual en la empresa activa sin crear alertas automáticas", async () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: "Nueva alerta" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Título" }), {
      target: { value: "Revisar turno" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Crear alerta" }));
    await waitFor(() => expect(mocks.success).toHaveBeenCalledWith("Alerta creada"));
    expect(mocks.insert).toHaveBeenCalledWith({
      company_id: "company-a",
      title: "Revisar turno",
      detail: null,
      severity: "media",
      kind: "manual",
      status: "nueva",
    });
  });
  it("mantiene el formulario abierto si se rechaza la escritura", async () => {
    mocks.insert.mockResolvedValue({ error: { code: "42501", message: "permission denied" } });
    open();
    fireEvent.click(screen.getByRole("button", { name: "Nueva alerta" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Título" }), {
      target: { value: "Revisar turno" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Crear alerta" }));
    await waitFor(() =>
      expect(mocks.error).toHaveBeenCalledWith("No tenés permiso para realizar esta acción"),
    );
    expect(screen.getByRole("button", { name: "Crear alerta" })).toBeDefined();
    expect(mocks.success).not.toHaveBeenCalled();
  });
  it("no permite iniciar altas sin alerts.create", () => {
    mocks.create = false;
    open();
    expect(screen.queryByRole("button", { name: "Nueva alerta" })).toBeNull();
  });
});
