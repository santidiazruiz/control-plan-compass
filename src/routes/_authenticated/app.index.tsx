import { pageMeta } from "@/lib/page-meta";
import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/app/coming-soon";

export const Route = createFileRoute("/_authenticated/app/")({
  head: () => pageMeta("Dashboard", "Resumen de actividad de la empresa en CONTROL."),
  component: () => <ComingSoon title="Dashboard" module="dashboard" />,
});
