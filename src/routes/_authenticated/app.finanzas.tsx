import { pageMeta } from "@/lib/page-meta";
import { createFileRoute } from "@tanstack/react-router";
import { FinancePage } from "@/components/management/finance-page";

export const Route = createFileRoute("/_authenticated/app/finanzas")({
  head: () => pageMeta("Finanzas", "Cuentas y movimientos de dinero de la empresa en CONTROL."),
  component: FinancePage,
});
