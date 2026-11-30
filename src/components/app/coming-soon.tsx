import { Hourglass } from "lucide-react";
import { useCompany } from "@/lib/company";
import { hasPerm, type ModuleKey } from "@/lib/permissions";
import { EmptyState, NoAccess, PageHeader } from "./states";

export function ComingSoon({ title, module }: { title: string; module: ModuleKey }) {
  const { perms, permsLoading } = useCompany();
  if (!permsLoading && !hasPerm(perms, module, "view")) return <NoAccess />;
  return (
    <>
      <PageHeader title={title} />
      <EmptyState icon={Hourglass} title="Próximamente" description="Este módulo se habilita en una próxima etapa." />
    </>
  );
}
