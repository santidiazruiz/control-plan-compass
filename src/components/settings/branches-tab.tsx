import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { MapPin, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState } from "@/components/app/states";
import { useCompany, usePermission } from "@/lib/company";

export function BranchesTab() {
  const { company, userId } = useCompany();
  const canCreate = usePermission("settings", "create");
  const canDelete = usePermission("settings", "delete");
  const qc = useQueryClient();
  const key = ["branches", company.id];
  const q = useQuery({
    queryKey: key,
    queryFn: async () => {
      const { data, error } = await supabase.from("branches").select("id,name,address").eq("company_id", company.id).is("deleted_at", null).order("name");
      if (error) throw error;
      return data;
    },
  });
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const add = async () => {
    if (!name.trim()) return undefined;
    const { error } = await supabase.from("branches").insert({ company_id: company.id, name: name.trim(), address: address.trim() || null, created_by: userId });
    if (error) return void toast.error("No se pudo crear la sucursal");
    setName(""); setAddress("");
    qc.invalidateQueries({ queryKey: key });
    return undefined;
  };
  const remove = async (id: string) => {
    const { error } = await supabase.from("branches").update({ deleted_at: new Date().toISOString() }).eq("id", id);
    if (error) return void toast.error("No se pudo eliminar");
    qc.invalidateQueries({ queryKey: key });
    return undefined;
  };
  return (
    <div className="space-y-4">
      {canCreate && (
        <div className="flex flex-wrap gap-2">
          <Input placeholder="Nombre" value={name} onChange={(e) => setName(e.target.value)} className="max-w-xs" />
          <Input placeholder="Dirección (opcional)" value={address} onChange={(e) => setAddress(e.target.value)} className="max-w-sm" />
          <Button onClick={add}>Agregar sucursal</Button>
        </div>
      )}
      {q.isLoading ? <Skeleton className="h-32" /> : !q.data?.length ? (
        <EmptyState icon={MapPin} title="Sin sucursales" description="Agregá la primera sucursal de la empresa." />
      ) : (
        <Table>
          <TableHeader><TableRow><TableHead>Nombre</TableHead><TableHead>Dirección</TableHead><TableHead /></TableRow></TableHeader>
          <TableBody>
            {q.data.map((b) => (
              <TableRow key={b.id}>
                <TableCell className="font-medium">{b.name}</TableCell>
                <TableCell className="text-muted-foreground">{b.address ?? "—"}</TableCell>
                <TableCell className="text-right">{canDelete && <Button variant="ghost" size="icon" aria-label="Eliminar" onClick={() => remove(b.id)}><Trash2 className="h-4 w-4" /></Button>}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
