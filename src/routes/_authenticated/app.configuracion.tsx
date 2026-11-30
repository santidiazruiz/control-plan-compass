import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/app/coming-soon";

export const Route = createFileRoute("/_authenticated/app/configuracion")({
  head: () => ({ meta: [{ title: "Configuración — CONTROL" }] }),
  component: () => <ComingSoon title="Configuración" module="settings" />,
});
