import { pageMeta } from "@/lib/page-meta";
import { createFileRoute } from "@tanstack/react-router";
import { ReportsPage } from "@/components/reports-page";

export const Route = createFileRoute("/_authenticated/app/reportes")({
  head: () => pageMeta("Estadísticas y reportes", "Estadísticas y reportes de gestión de CONTROL."),
  component: ReportsPage,
});
