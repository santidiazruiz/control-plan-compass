import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/app/coming-soon";

export const Route = createFileRoute("/_authenticated/app/alertas")({
  head: () => ({ meta: [{ title: "Alertas — CONTROL" }] }),
  component: () => <ComingSoon title="Alertas" module="alerts" />,
});
