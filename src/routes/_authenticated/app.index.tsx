import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/app/coming-soon";

export const Route = createFileRoute("/_authenticated/app/")({
  head: () => ({ meta: [{ title: "Dashboard — CONTROL" }] }),
  component: () => <ComingSoon title="Dashboard" module="dashboard" />,
});
