import { pageMeta } from "@/lib/page-meta";
import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/app/coming-soon";

export const Route = createFileRoute("/_authenticated/app/inventario")({
  head: () => pageMeta("Inventario", "Productos, depósitos y movimientos de inventario en CONTROL."),
  component: () => <ComingSoon title="Inventario" module="inventory" />,
});
