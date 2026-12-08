import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { MovementDialog } from "./movement-dialog";
const mocks = vi.hoisted(() => ({ insert: vi.fn(), success: vi.fn(), error: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => mocks } }));
vi.mock("@/lib/company", () => ({
  useCompany: () => ({ company: { id: "company-a", currency: "ARS" } }),
  usePermission: () => false,
}));
vi.mock("@/lib/management-data", () => ({ useOperationOptions: () => ({ data: [] }) }));
vi.mock("sonner", () => ({ toast: { success: mocks.success, error: mocks.error } }));
beforeEach(() => {
  vi.clearAllMocks();
  mocks.insert.mockResolvedValue({ error: null });
});
afterEach(cleanup);
const data = {
  accounts: [
    { id: "a", name: "Caja", kind: "caja" },
    { id: "b", name: "Banco", kind: "banco" },
  ],
  balances: [],
};
function open() {
  const close = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MovementDialog
        mode="finance"
        data={data}
        original={{
          id: "f",
          company_id: "company-a",
          account_id: "a",
          transfer_account_id: "b",
          kind: "transferencia",
          amount: 50,
          category: null,
          description: null,
          operation_id: null,
          occurred_at: "2026-12-07",
          created_at: "2026-12-07",
          updated_at: "2026-12-07",
          created_by: null,
        }}
        onClose={close}
      />
    </QueryClientProvider>,
  );
  return close;
}
describe("guardar contra-movimientos", () => {
  it("inserta una transferencia inversa sin modificar el original", async () => {
    const close = open();
    fireEvent.click(screen.getByRole("button", { name: "Registrar" }));
    await waitFor(() => expect(close).toHaveBeenCalledOnce());
    expect(mocks.insert).toHaveBeenCalledOnce();
    expect(mocks.insert).toHaveBeenCalledWith({
      company_id: "company-a",
      account_id: "b",
      transfer_account_id: "a",
      kind: "transferencia",
      amount: 50,
      category: null,
      description: "Corrección de f",
      operation_id: null,
    });
  });
  it("no cierra el formulario si la base rechaza la escritura", async () => {
    mocks.insert.mockResolvedValue({ error: { code: "42501", message: "permission denied" } });
    const close = open();
    fireEvent.click(screen.getByRole("button", { name: "Registrar" }));
    await waitFor(() =>
      expect(mocks.error).toHaveBeenCalledWith("No tenés permiso para realizar esta acción"),
    );
    expect(close).not.toHaveBeenCalled();
    expect(mocks.success).not.toHaveBeenCalled();
  });
});
