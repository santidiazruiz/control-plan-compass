import { pageMeta } from "@/lib/page-meta";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ClipboardList, Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EmptyState, NoAccess, PageHeader } from "@/components/app/states";
import { OperationDialog } from "@/components/operations/op-form";
import { StatusBadge } from "@/components/operations/status-badge";
import { useCompany, usePermission } from "@/lib/company";
import { useBranches, useStaffDirectory } from "@/lib/lookups";
import { errMsg, fmtDate, fmtMoney } from "@/lib/format";
import { OP_STATUSES, OP_STATUS_LABEL } from "@/lib/operations";

export const Route = createFileRoute("/_authenticated/app/operaciones/")({
  head: () =>
    pageMeta(
      "Operaciones",
      "Registro de operaciones por fecha, responsable, sucursal y estado en CONTROL.",
    ),
  component: OperationsPage,
});

const ALL = "__all";
const PAGE = 20;

function OperationsPage() {
  const { company } = useCompany();
  return <OperationsPageContent key={company.id} />;
}

function OperationsPageContent() {
  const { company, permsLoading } = useCompany();
  const canView = usePermission("operations", "view");
  const canCreate = usePermission("operations", "create");
  const navigate = useNavigate();
  const branches = useBranches(company.id);
  const staff = useStaffDirectory(company.id);
  const [status, setStatus] = useState(ALL);
  const [branch, setBranch] = useState(ALL);
  const [resp, setResp] = useState(ALL);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(0);
  const [creating, setCreating] = useState(false);
  const filters = { status, branch, resp, from, to };
  const set =
    <T,>(fn: (v: T) => void) =>
    (v: T) => {
      fn(v);
      setPage(0);
    };

  const q = useQuery({
    queryKey: ["operations", company.id, filters, page],
    enabled: canView && (!from || !to || from <= to),
    placeholderData: keepPreviousData,
    queryFn: async () => {
      let qb = supabase
        .from("operations")
        .select("id,type,status,occurred_at,branch_id,responsible_id,amount", { count: "exact" })
        .eq("company_id", company.id)
        .is("deleted_at", null);
      if (status !== ALL) qb = qb.eq("status", status);
      if (branch !== ALL) qb = qb.eq("branch_id", branch);
      if (resp !== ALL) qb = qb.eq("responsible_id", resp);
      if (from) qb = qb.gte("occurred_at", new Date(`${from}T00:00:00`).toISOString());
      if (to) qb = qb.lte("occurred_at", new Date(`${to}T23:59:59.999`).toISOString());
      const { data, error, count } = await qb
        .order("occurred_at", { ascending: false })
        .range(page * PAGE, page * PAGE + PAGE - 1);
      if (error) throw error;
      return { rows: data, count: count ?? 0 };
    },
  });

  if (permsLoading) return null;
  if (!canView) return <NoAccess />;
  const name = (
    list: { id: string | null; full_name?: string | null; name?: string }[] | undefined,
    id: string | null,
  ) => {
    const r = list?.find((x) => x.id === id);
    return r ? (r.full_name ?? r.name ?? "—") : "—";
  };
  const total = q.data?.count ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const filtered = status !== ALL || branch !== ALL || resp !== ALL || !!from || !!to;

  return (
    <>
      <PageHeader
        title="Operaciones"
        description="Registro y seguimiento de lo que pasa en la empresa."
        actions={
          canCreate && (
            <Button onClick={() => setCreating(true)}>
              <Plus className="h-4 w-4" />
              Nueva operación
            </Button>
          )
        }
      />
      <div className="mb-4 flex flex-wrap gap-2">
        <Select value={status} onValueChange={set(setStatus)}>
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Todos los estados</SelectItem>
            {OP_STATUSES.map((s) => (
              <SelectItem key={s} value={s}>
                {OP_STATUS_LABEL[s]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={branch} onValueChange={set(setBranch)}>
          <SelectTrigger className="w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Todas las sucursales</SelectItem>
            {branches.data?.map((b) => (
              <SelectItem key={b.id} value={b.id}>
                {b.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={resp} onValueChange={set(setResp)}>
          <SelectTrigger className="w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Todos los responsables</SelectItem>
            {staff.data?.flatMap((s) =>
              s.id
                ? [
                    <SelectItem key={s.id} value={s.id}>
                      {s.full_name}
                    </SelectItem>,
                  ]
                : [],
            )}
          </SelectContent>
        </Select>
        <Input
          type="date"
          aria-label="Desde"
          value={from}
          onChange={(e) => set(setFrom)(e.target.value)}
          className="w-40"
        />
        <Input
          type="date"
          aria-label="Hasta"
          value={to}
          onChange={(e) => set(setTo)(e.target.value)}
          className="w-40"
        />
      </div>
      {from && to && from > to && (
        <p role="alert" className="mb-4 text-sm text-destructive">
          La fecha desde no puede ser posterior a la fecha hasta.
        </p>
      )}
      {q.isLoading ? (
        <Skeleton className="h-64" />
      ) : q.error ? (
        <p className="text-destructive">{errMsg(q.error)}</p>
      ) : !q.data?.rows.length ? (
        <EmptyState
          icon={ClipboardList}
          title={filtered ? "Sin resultados" : "Todavía no hay operaciones"}
          description={
            filtered
              ? "Probá con otros filtros."
              : "Registrá la primera operación para empezar el seguimiento."
          }
        />
      ) : (
        <>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Fecha</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Responsable</TableHead>
                  <TableHead>Sucursal</TableHead>
                  <TableHead className="text-right">Monto</TableHead>
                  <TableHead>Estado</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {q.data.rows.map((o) => (
                  <TableRow
                    key={o.id}
                    className="cursor-pointer"
                    onClick={() => navigate({ to: "/app/operaciones/$id", params: { id: o.id } })}
                  >
                    <TableCell className="whitespace-nowrap font-mono text-xs">
                      {fmtDate(o.occurred_at, true)}
                    </TableCell>
                    <TableCell className="font-medium">
                      <Link
                        to="/app/operaciones/$id"
                        params={{ id: o.id }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        {o.type}
                      </Link>
                    </TableCell>
                    <TableCell>{name(staff.data, o.responsible_id)}</TableCell>
                    <TableCell>{name(branches.data, o.branch_id)}</TableCell>
                    <TableCell className="text-right font-mono">
                      {o.amount != null ? fmtMoney(Number(o.amount), company.currency) : "—"}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={o.status} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <div className="mt-4 flex items-center justify-between text-sm text-muted-foreground">
            <span>
              {total} operaciones · página {page + 1} de {pages}
            </span>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page === 0}
                onClick={() => setPage(page - 1)}
              >
                Anterior
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page + 1 >= pages}
                onClick={() => setPage(page + 1)}
              >
                Siguiente
              </Button>
            </div>
          </div>
        </>
      )}
      {creating && (
        <OperationDialog
          op={null}
          onClose={() => setCreating(false)}
          onSaved={(id) => navigate({ to: "/app/operaciones/$id", params: { id } })}
        />
      )}
    </>
  );
}
