import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/app/coming-soon";

export const Route = createFileRoute("/_authenticated/app/operaciones")({
  head: () => ({ meta: [{ title: "Operaciones — CONTROL" }] }),
  component: () => <ComingSoon title="Operaciones" module="operations" />,
});
