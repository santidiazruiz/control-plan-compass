import { pageMeta } from "@/lib/page-meta";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Pencil, Plus, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EmptyState, NoAccess, PageHeader } from "@/components/app/states";
import { useCompany, usePermission } from "@/lib/company";
import { useBranches, useMembersWithNames } from "@/lib/lookups";
import { errMsg } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/app/personal")({
  head: () =>
    pageMeta("Personal", "Empleados, puestos, sucursales y usuarios vinculados en CONTROL."),
  component: StaffPage,
});

type Employee = {
  id: string;
  full_name: string;
  job_title: string | null;
  branch_id: string | null;
  membership_id: string | null;
  status: string;
  notes: string | null;
};

const NONE = "__none";
const ALL = "__all";

function StaffPage() {
  const { company } = useCompany();
  return <StaffPageContent key={company.id} />;
}

function StaffPageContent() {
  const { company, permsLoading } = useCompany();
  const canView = usePermission("staff", "view");
  const canCreate = usePermission("staff", "create");
  const canEdit = usePermission("staff", "edit");
  const canDelete = usePermission("staff", "delete");
  const qc = useQueryClient();
  const branches = useBranches(company.id);
  const [search, setSearch] = useState("");
  const [branch, setBranch] = useState(ALL);
  const [status, setStatus] = useState("active");
  const [editing, setEditing] = useState<Employee | "new" | null>(null);

  const q = useQuery({
    queryKey: ["employees", company.id],
    enabled: canView,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("employees")
        .select("id,full_name,job_title,branch_id,membership_id,status,notes")
        .eq("company_id", company.id)
        .is("deleted_at", null)
        .order("full_name");
      if (error) throw error;
      return data as Employee[];
    },
  });

  const rows = useMemo(
    () =>
      (q.data ?? []).filter(
        (e) =>
          (status === ALL || e.status === status) &&
          (branch === ALL || e.branch_id === branch) &&
          (!search ||
            `${e.full_name} ${e.job_title ?? ""}`.toLowerCase().includes(search.toLowerCase())),
      ),
    [q.data, status, branch, search],
  );

  const branchName = (id: string | null) => branches.data?.find((b) => b.id === id)?.name ?? "—";

  async function remove(e: Employee) {
    if (!confirm(`¿Dar de baja a ${e.full_name}?`)) return;
    const { error } = await supabase
      .from("employees")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", e.id)
      .eq("company_id", company.id);
    if (error) return void toast.error(errMsg(error));
    toast.success("Empleado dado de baja");
    qc.invalidateQueries({ queryKey: ["employees", company.id] });
    qc.invalidateQueries({ queryKey: ["staff-directory", company.id] });
  }

  if (permsLoading) return null;
  if (!canView) return <NoAccess />;

  return (
    <>
      <PageHeader
        title="Personal"
        description="Empleados de la empresa y su sucursal."
        actions={
          canCreate && (
            <Button onClick={() => setEditing("new")}>
              <Plus className="h-4 w-4" />
              Nuevo empleado
            </Button>
          )
        }
      />
      <div className="mb-4 flex flex-wrap gap-2">
        <Input
          placeholder="Buscar por nombre o puesto"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full sm:w-64"
        />
        <Select value={branch} onValueChange={setBranch}>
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
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-36">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Todos</SelectItem>
            <SelectItem value="active">Activos</SelectItem>
            <SelectItem value="inactive">Inactivos</SelectItem>
          </SelectContent>
        </Select>
      </div>
      {q.isLoading ? (
        <Skeleton className="h-64" />
      ) : q.error ? (
        <p className="text-destructive">{errMsg(q.error)}</p>
      ) : !rows.length ? (
        <EmptyState
          icon={Users}
          title={q.data?.length ? "Sin resultados" : "Todavía no hay empleados"}
          description={
            q.data?.length
              ? "Probá con otros filtros."
              : "Cargá el primer empleado para asignarle operaciones."
          }
        />
      ) : (
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nombre</TableHead>
                <TableHead>Puesto</TableHead>
                <TableHead>Sucursal</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="w-24" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((e) => (
                <TableRow key={e.id}>
                  <TableCell className="font-medium">{e.full_name}</TableCell>
                  <TableCell>{e.job_title || "—"}</TableCell>
                  <TableCell>{branchName(e.branch_id)}</TableCell>
                  <TableCell>
                    <Badge variant={e.status === "active" ? "default" : "secondary"}>
                      {e.status === "active" ? "Activo" : "Inactivo"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    {canEdit && (
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Editar"
                        onClick={() => setEditing(e)}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                    )}
                    {canDelete && (
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Dar de baja"
                        onClick={() => remove(e)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      {editing && (
        <EmployeeDialog
          employee={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}

function EmployeeDialog({ employee, onClose }: { employee: Employee | null; onClose: () => void }) {
  const { company } = useCompany();
  const qc = useQueryClient();
  const branches = useBranches(company.id);
  const members = useMembersWithNames(company.id);
  const [f, setF] = useState({
    full_name: employee?.full_name ?? "",
    job_title: employee?.job_title ?? "",
    branch_id: employee?.branch_id ?? NONE,
    membership_id: employee?.membership_id ?? NONE,
    status: employee?.status ?? "active",
    notes: employee?.notes ?? "",
  });
  const [saving, setSaving] = useState(false);

  async function save(ev: React.FormEvent) {
    ev.preventDefault();
    if (!f.full_name.trim()) return void toast.error("El nombre es obligatorio");
    if (saving) return;
    setSaving(true);
    try {
      const payload = {
        full_name: f.full_name.trim(),
        job_title: f.job_title.trim() || null,
        branch_id: f.branch_id === NONE ? null : f.branch_id,
        membership_id: f.membership_id === NONE ? null : f.membership_id,
        status: f.status,
        notes: f.notes.trim() || null,
      };
      const { error } = employee
        ? await supabase
            .from("employees")
            .update(payload)
            .eq("id", employee.id)
            .eq("company_id", company.id)
            .is("deleted_at", null)
            .select("id")
            .single()
        : await supabase.from("employees").insert({ ...payload, company_id: company.id });
      if (error) throw error;
      toast.success(employee ? "Empleado actualizado" : "Empleado creado");
      qc.invalidateQueries({ queryKey: ["employees", company.id] });
      qc.invalidateQueries({ queryKey: ["staff-directory", company.id] });
      onClose();
    } catch (error) {
      const code = (error as { code?: string } | null)?.code;
      toast.error(
        code === "23505" ? "Ese usuario ya está vinculado a otro empleado" : errMsg(error),
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{employee ? "Editar empleado" : "Nuevo empleado"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={save} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="fn">Nombre completo</Label>
            <Input
              id="fn"
              required
              value={f.full_name}
              maxLength={160}
              onChange={(e) => setF({ ...f, full_name: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="jt">Puesto</Label>
            <Input
              id="jt"
              value={f.job_title}
              onChange={(e) => setF({ ...f, job_title: e.target.value })}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Sucursal</Label>
              <Select value={f.branch_id} onValueChange={(v) => setF({ ...f, branch_id: v })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>Sin sucursal</SelectItem>
                  {branches.data?.map((b) => (
                    <SelectItem key={b.id} value={b.id}>
                      {b.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Estado</Label>
              <Select value={f.status} onValueChange={(v) => setF({ ...f, status: v })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Activo</SelectItem>
                  <SelectItem value="inactive">Inactivo</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Usuario vinculado (opcional)</Label>
            <Select value={f.membership_id} onValueChange={(v) => setF({ ...f, membership_id: v })}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE}>Ninguno</SelectItem>
                {members.data?.map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    {m.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="nt">Notas</Label>
            <Textarea
              id="nt"
              value={f.notes}
              onChange={(e) => setF({ ...f, notes: e.target.value })}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Guardando…" : "Guardar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
