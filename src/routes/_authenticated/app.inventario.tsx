import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/app/coming-soon";

export const Route = createFileRoute("/_authenticated/app/inventario")({
  head: () => ({ meta: [{ title: "Inventario — CONTROL" }] }),
  component: () => <ComingSoon title="Inventario" module="inventory" />,
});
