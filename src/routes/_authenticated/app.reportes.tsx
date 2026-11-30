import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/app/coming-soon";

export const Route = createFileRoute("/_authenticated/app/reportes")({
  head: () => ({ meta: [{ title: "Estadísticas y reportes — CONTROL" }] }),
  component: () => <ComingSoon title="Estadísticas y reportes" module="reports" />,
});
