import { pageMeta } from "@/lib/page-meta";
import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/app/coming-soon";

export const Route = createFileRoute("/_authenticated/app/finanzas")({
  head: () => pageMeta("Finanzas", "Cuentas y movimientos de dinero de la empresa en CONTROL."),
  component: () => <ComingSoon title="Finanzas" module="finance" />,
});
