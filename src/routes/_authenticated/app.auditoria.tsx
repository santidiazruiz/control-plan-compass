import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/app/coming-soon";

export const Route = createFileRoute("/_authenticated/app/auditoria")({
  head: () => ({ meta: [{ title: "Auditoría — CONTROL" }] }),
  component: () => <ComingSoon title="Auditoría" module="audit" />,
});
