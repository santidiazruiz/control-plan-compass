import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OperationDialog, type Operation } from "./op-form";

const mocks = vi.hoisted(() => ({
  insert: vi.fn(),
  update: vi.fn(),
  eq: vi.fn(),
  select: vi.fn(),
  single: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => mocks } }));
vi.mock("@/lib/company", () => ({ useCompany: () => ({ company: { id: "company-a" } }) }));
vi.mock("@/lib/lookups", () => ({
  useBranches: () => ({ data: [] }),
  useStaffDirectory: () => ({ data: [] }),
}));
vi.mock("sonner", () => ({ toast: { success: mocks.success, error: mocks.error } }));

function open(op: Operation | null = null) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const invalidate = vi.spyOn(client, "invalidateQueries");
  const close = vi.fn();
  render(
    <QueryClientProvider client={client}>
      <OperationDialog op={op} onClose={close} />
    </QueryClientProvider>,
  );
  return { invalidate, close };
}

beforeEach(() => {
  vi.clearAllMocks();
  for (const fn of [mocks.insert, mocks.update, mocks.eq, mocks.select]) fn.mockReturnValue(mocks);
  mocks.single.mockResolvedValue({ data: { id: "op-a" }, error: null });
});
afterEach(cleanup);

describe("guardar operaciones", () => {
  it("crea una operación registrada en la empresa activa con monto opcional", async () => {
    const { close } = open();
    fireEvent.change(screen.getByLabelText("Tipo"), { target: { value: " Cierre de caja " } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(close).toHaveBeenCalledOnce());
    expect(mocks.insert).toHaveBeenCalledWith({
      company_id: "company-a",
      type: "Cierre de caja",
      status: "registrada",
      occurred_at: expect.any(String),
      branch_id: null,
      responsible_id: null,
      amount: null,
      notes: null,
    });
    const payload = mocks.insert.mock.calls[0]?.[0] as { occurred_at: string };
    expect(Math.abs(Date.now() - new Date(payload.occurred_at).getTime())).toBeLessThan(60000);
  });
  it("rechaza un monto negativo sin escribir datos", async () => {
    open();
    fireEvent.change(screen.getByLabelText("Tipo"), { target: { value: "Control" } });
    fireEvent.change(screen.getByLabelText("Monto (opcional)"), { target: { value: "-1" } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(mocks.error).toHaveBeenCalled());
    expect(mocks.insert).not.toHaveBeenCalled();
  });
  it("edita los datos sin cambiar el estado y actualiza el historial de la misma empresa", async () => {
    const { invalidate, close } = open({
      id: "op-a",
      type: "Entrega",
      status: "cerrada",
      occurred_at: "2026-12-07T10:00:00Z",
      branch_id: null,
      responsible_id: null,
      amount: 10,
      notes: null,
    });
    fireEvent.change(screen.getByLabelText("Monto (opcional)"), { target: { value: "25,50" } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(close).toHaveBeenCalledOnce());
    expect(mocks.update).toHaveBeenCalledWith({
      type: "Entrega",
      occurred_at: expect.any(String),
      branch_id: null,
      responsible_id: null,
      amount: 25.5,
      notes: null,
    });
    expect(mocks.eq).toHaveBeenCalledWith("company_id", "company-a");
    expect(mocks.eq).toHaveBeenCalledWith("id", "op-a");
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ["operation-history", "company-a", "op-a"],
    });
  });
  it("no cierra el formulario ni anuncia éxito si la escritura falla", async () => {
    mocks.single.mockResolvedValue({
      data: null,
      error: { code: "42501", message: "permission denied" },
    });
    const { close } = open();
    fireEvent.change(screen.getByLabelText("Tipo"), { target: { value: "Control" } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));
    await waitFor(() =>
      expect(mocks.error).toHaveBeenCalledWith("No tenés permiso para realizar esta acción"),
    );
    expect(close).not.toHaveBeenCalled();
    expect(mocks.success).not.toHaveBeenCalled();
  });
});
