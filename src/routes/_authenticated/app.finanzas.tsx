import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/app/coming-soon";

export const Route = createFileRoute("/_authenticated/app/finanzas")({
  head: () => ({ meta: [{ title: "Finanzas — CONTROL" }] }),
  component: () => <ComingSoon title="Finanzas" module="finance" />,
});
