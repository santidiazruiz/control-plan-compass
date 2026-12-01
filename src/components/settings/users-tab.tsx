import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useCompany, usePermission } from "@/lib/company";
import { useRoles } from "./use-roles";

export function UsersTab() {
  const { company, userId } = useCompany();
  const canCreate = usePermission("users", "create");
  const canEdit = usePermission("users", "edit");
  const qc = useQueryClient();
  const roles = useRoles();
  const members = useQuery({
    queryKey: ["members", company.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("memberships").select("id,user_id,role_id,status").eq("company_id", company.id).order("created_at");
      if (error) throw error;
      const ids = data.map((m) => m.user_id);
      const { data: profs } = await supabase.from("profiles").select("user_id,full_name,email").in("user_id", ids);
      return data.map((m) => ({ ...m, profile: profs?.find((p) => p.user_id === m.user_id) }));
    },
  });
  const invites = useQuery({
    queryKey: ["invites", company.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("invitations").select("id,email,role_id,token,expires_at").eq("company_id", company.id).is("accepted_at", null).order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  const [email, setEmail] = useState("");
  const [roleId, setRoleId] = useState("");
  const roleName = (id: string) => roles.data?.find((r) => r.id === id)?.name ?? "—";
  const link = (token: string) => `${window.location.origin}/aceptar-invitacion?token=${token}`;

  const invite = async () => {
    if (!/^\S+@\S+\.\S+$/.test(email) || !roleId) return void toast.error("Completá email y rol");
    const { data, error } = await supabase.from("invitations").insert({ company_id: company.id, email: email.trim().toLowerCase(), role_id: roleId, created_by: userId }).select("token").single();
    if (error) return void toast.error("No se pudo crear la invitación");
    await navigator.clipboard?.writeText(link(data.token)).catch(() => {});
    toast.success("Invitación creada. Link copiado para compartir.");
    setEmail("");
    qc.invalidateQueries({ queryKey: ["invites", company.id] });
    return undefined;
  };
  const update = async (id: string, patch: { role_id?: string; status?: string }) => {
    const { error } = await supabase.from("memberships").update(patch).eq("id", id);
    if (error) return void toast.error("No se pudo actualizar");
    qc.invalidateQueries({ queryKey: ["members", company.id] });
    return undefined;
  };
  const cancelInvite = async (id: string) => {
    const { error } = await supabase.from("invitations").delete().eq("id", id);
    if (error) return void toast.error("No se pudo cancelar");
    qc.invalidateQueries({ queryKey: ["invites", company.id] });
    return undefined;
  };

  return (
    <div className="space-y-8">
      {canCreate && (
        <div className="flex flex-wrap gap-2">
          <Input type="email" placeholder="email@empresa.com" value={email} onChange={(e) => setEmail(e.target.value)} className="max-w-xs" />
          <Select value={roleId} onValueChange={setRoleId}>
            <SelectTrigger className="w-48"><SelectValue placeholder="Rol" /></SelectTrigger>
            <SelectContent>{roles.data?.map((r) => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}</SelectContent>
          </Select>
          <Button onClick={invite}>Invitar</Button>
        </div>
      )}
      <section>
        <h3 className="mb-2 font-medium">Miembros</h3>
        {members.isLoading ? <Skeleton className="h-32" /> : (
          <Table>
            <TableHeader><TableRow><TableHead>Usuario</TableHead><TableHead>Rol</TableHead><TableHead>Estado</TableHead></TableRow></TableHeader>
            <TableBody>
              {members.data?.map((m) => {
                const editable = canEdit && m.user_id !== userId;
                return (
                  <TableRow key={m.id}>
                    <TableCell>
                      <div className="font-medium">{m.profile?.full_name || m.profile?.email || "Usuario"}</div>
                      <div className="text-xs text-muted-foreground">{m.profile?.email}</div>
                    </TableCell>
                    <TableCell>
                      {editable ? (
                        <Select value={m.role_id} onValueChange={(v) => update(m.id, { role_id: v })}>
                          <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
                          <SelectContent>{roles.data?.map((r) => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}</SelectContent>
                        </Select>
                      ) : roleName(m.role_id)}
                    </TableCell>
                    <TableCell>
                      {editable ? (
                        <Button variant="outline" size="sm" onClick={() => update(m.id, { status: m.status === "active" ? "suspended" : "active" })}>
                          {m.status === "active" ? "Suspender" : "Reactivar"}
                        </Button>
                      ) : <Badge variant={m.status === "active" ? "secondary" : "outline"}>{m.status === "active" ? "Activo" : "Suspendido"}</Badge>}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </section>
      {!!invites.data?.length && (
        <section>
          <h3 className="mb-2 font-medium">Invitaciones pendientes</h3>
          <Table>
            <TableHeader><TableRow><TableHead>Email</TableHead><TableHead>Rol</TableHead><TableHead>Vence</TableHead><TableHead /></TableRow></TableHeader>
            <TableBody>
              {invites.data.map((i) => (
                <TableRow key={i.id}>
                  <TableCell>{i.email}</TableCell>
                  <TableCell>{roleName(i.role_id)}</TableCell>
                  <TableCell className="text-muted-foreground">{new Date(i.expires_at).toLocaleDateString("es-AR")}</TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="icon" aria-label="Copiar link" onClick={() => { navigator.clipboard?.writeText(link(i.token)); toast.success("Link copiado"); }}><Copy className="h-4 w-4" /></Button>
                    {canCreate && <Button variant="ghost" size="icon" aria-label="Cancelar" onClick={() => cancelInvite(i.id)}><X className="h-4 w-4" /></Button>}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </section>
      )}
    </div>
  );
}
