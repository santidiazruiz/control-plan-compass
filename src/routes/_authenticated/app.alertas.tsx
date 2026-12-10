import { pageMeta } from "@/lib/page-meta";
import { createFileRoute } from "@tanstack/react-router";
import { AlertsPage } from "@/components/alerts-page";

export const Route = createFileRoute("/_authenticated/app/alertas")({
  head: () => pageMeta("Alertas", "Alertas y seguimiento de incidencias de la empresa en CONTROL."),
  component: AlertsPage,
});
