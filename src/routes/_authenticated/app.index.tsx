import { pageMeta } from "@/lib/page-meta";
import { createFileRoute } from "@tanstack/react-router";
import { DashboardPage } from "@/components/dashboard-page";

export const Route = createFileRoute("/_authenticated/app/")({
  head: () => pageMeta("Dashboard", "Resumen de actividad de la empresa en CONTROL."),
  component: DashboardPage,
});
