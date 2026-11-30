import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/app/coming-soon";

export const Route = createFileRoute("/_authenticated/app/personal")({
  head: () => ({ meta: [{ title: "Personal — CONTROL" }] }),
  component: () => <ComingSoon title="Personal" module="staff" />,
});
