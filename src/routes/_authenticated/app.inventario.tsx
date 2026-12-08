import { pageMeta } from "@/lib/page-meta";
import { createFileRoute } from "@tanstack/react-router";
import { InventoryPage } from "@/components/management/inventory-page";

export const Route = createFileRoute("/_authenticated/app/inventario")({
  head: () =>
    pageMeta("Inventario", "Productos, depósitos y movimientos de inventario en CONTROL."),
  component: InventoryPage,
});
