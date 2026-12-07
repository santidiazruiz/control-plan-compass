import { pageMeta } from "@/lib/page-meta";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ScrollText } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState, NoAccess, PageHeader } from "@/components/app/states";
import { useCompany, usePermission } from "@/lib/company";

export const Route = createFileRoute("/_authenticated/app/auditoria")({
  head: () => pageMeta("Auditoría", "Registro de actividad y cambios de la empresa en CONTROL."),
  component: AuditPage,
});

const ACTION_LABEL: Record<string, string> = { insert: "Alta", update: "Cambio", delete: "Baja", INSERT: "Alta", UPDATE: "Cambio", DELETE: "Baja" };

function AuditPage() {
  const { company, permsLoading } = useCompany();
  const canView = usePermission("audit", "view");
  const q = useQuery({
    queryKey: ["audit", company.id],
    enabled: canView,
    queryFn: async () => {
      const { data, error } = await supabase.from("audit_log").select("id,action,entity_type,entity_id,user_id,created_at").eq("company_id", company.id).order("created_at", { ascending: false }).limit(200);
      if (error) throw error;
      const ids = [...new Set(data.map((d) => d.user_id).filter((x): x is string => !!x))];
      const { data: profs } = ids.length ? await supabase.from("profiles").select("user_id,full_name,email").in("user_id", ids) : { data: [] };
      return data.map((d) => ({ ...d, who: profs?.find((p) => p.user_id === d.user_id) }));
    },
  });
  if (permsLoading) return null;
  if (!canView) return <NoAccess />;
  return (
    <>
      <PageHeader title="Auditoría" description="Registro inalterable de los últimos 200 cambios." />
      {q.isLoading ? <Skeleton className="h-64" /> : !q.data?.length ? (
        <EmptyState icon={ScrollText} title="Sin registros" description="Los cambios aparecerán aquí." />
      ) : (
        <Table>
          <TableHeader><TableRow><TableHead>Fecha</TableHead><TableHead>Usuario</TableHead><TableHead>Acción</TableHead><TableHead>Entidad</TableHead></TableRow></TableHeader>
          <TableBody>
            {q.data.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="whitespace-nowrap font-mono text-xs">{new Date(r.created_at).toLocaleString("es-AR")}</TableCell>
                <TableCell>{r.who?.full_name || r.who?.email || "Sistema"}</TableCell>
                <TableCell><Badge variant="secondary">{ACTION_LABEL[r.action] ?? r.action}</Badge></TableCell>
                <TableCell className="text-muted-foreground">{r.entity_type}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </>
  );
}
