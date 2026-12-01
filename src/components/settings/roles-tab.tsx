import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useCompany, usePermission } from "@/lib/company";
import { ACTIONS, MODULES, permKey } from "@/lib/permissions";
import { useRoles } from "./use-roles";

export function RolesTab() {
  const { company, userId } = useCompany();
  const canEdit = usePermission("roles", "edit");
  const canCreate = usePermission("roles", "create");
  const qc = useQueryClient();
  const roles = useRoles();
  const [sel, setSel] = useState("");
  const roleId = sel || roles.data?.[0]?.id || "";
  const role = roles.data?.find((r) => r.id === roleId);
  const locked = !canEdit || role?.key === "owner";
  const perms = useQuery({
    queryKey: ["role-perms", company.id, roleId],
    enabled: !!roleId,
    queryFn: async () => {
      const { data, error } = await supabase.from("role_permissions").select("module,action").eq("company_id", company.id).eq("role_id", roleId);
      if (error) throw error;
      return new Set(data.map((p) => permKey(p.module, p.action)));
    },
  });
  const [newName, setNewName] = useState("");

  const toggle = async (module: string, action: string, on: boolean) => {
    const row = { company_id: company.id, role_id: roleId, module, action };
    const { error } = on
      ? await supabase.from("role_permissions").insert(row)
      : await supabase.from("role_permissions").delete().match(row);
    if (error) return void toast.error("No se pudo actualizar el permiso");
    qc.invalidateQueries({ queryKey: ["role-perms", company.id, roleId] });
    qc.invalidateQueries({ queryKey: ["perms"] });
    return undefined;
  };
  const create = async () => {
    if (!newName.trim()) return undefined;
    const { data, error } = await supabase.from("roles").insert({ company_id: company.id, name: newName.trim(), created_by: userId }).select("id").single();
    if (error) return void toast.error("No se pudo crear el rol");
    setNewName("");
    await qc.invalidateQueries({ queryKey: ["roles", company.id] });
    setSel(data.id);
    return undefined;
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Select value={roleId} onValueChange={setSel}>
          <SelectTrigger className="w-56"><SelectValue placeholder="Rol" /></SelectTrigger>
          <SelectContent>{roles.data?.map((r) => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}</SelectContent>
        </Select>
        {canCreate && (
          <>
            <Input placeholder="Nuevo rol" value={newName} onChange={(e) => setNewName(e.target.value)} className="max-w-xs" />
            <Button variant="outline" onClick={create}>Crear rol</Button>
          </>
        )}
      </div>
      {role?.key === "owner" && <p className="text-sm text-muted-foreground">El rol Dueño tiene todos los permisos y no se puede modificar.</p>}
      {perms.isLoading || roles.isLoading ? <Skeleton className="h-64" /> : (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow><TableHead>Módulo</TableHead>{ACTIONS.map((a) => <TableHead key={a.key} className="text-center">{a.label}</TableHead>)}</TableRow>
            </TableHeader>
            <TableBody>
              {MODULES.map((m) => (
                <TableRow key={m.key}>
                  <TableCell className="font-medium">{m.label}</TableCell>
                  {ACTIONS.map((a) => {
                    const on = perms.data?.has(permKey(m.key, a.key)) ?? false;
                    return (
                      <TableCell key={a.key} className="text-center">
                        <Checkbox checked={on} disabled={locked} aria-label={`${m.label} ${a.label}`} onCheckedChange={(v) => toggle(m.key, a.key, v === true)} />
                      </TableCell>
                    );
                  })}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
