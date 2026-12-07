import { pageMeta } from "@/lib/page-meta";
import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/app/coming-soon";

export const Route = createFileRoute("/_authenticated/app/reportes")({
  head: () => pageMeta("Estadísticas y reportes", "Estadísticas y reportes de gestión de CONTROL."),
  component: () => <ComingSoon title="Estadísticas y reportes" module="reports" />,
});
