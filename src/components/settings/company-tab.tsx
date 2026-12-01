import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useCompany, usePermission } from "@/lib/company";

export function CompanyTab() {
  const { company } = useCompany();
  const canEdit = usePermission("settings", "edit");
  const qc = useQueryClient();
  const [f, setF] = useState({ name: company.name, tax_id: company.tax_id ?? "", timezone: company.timezone, currency: company.currency });
  const [saving, setSaving] = useState(false);
  const save = async () => {
    if (!f.name.trim()) return void toast.error("El nombre es obligatorio");
    setSaving(true);
    const { error } = await supabase.from("companies").update({ name: f.name.trim(), tax_id: f.tax_id.trim() || null, timezone: f.timezone, currency: f.currency }).eq("id", company.id);
    setSaving(false);
    if (error) return void toast.error("No se pudo guardar");
    toast.success("Empresa actualizada");
    qc.invalidateQueries({ queryKey: ["my-memberships"] });
    return undefined;
  };
  return (
    <Card className="max-w-xl">
      <CardHeader><CardTitle>Datos de la empresa</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        {([["name", "Nombre"], ["tax_id", "CUIT / ID fiscal"], ["timezone", "Zona horaria"], ["currency", "Moneda"]] as const).map(([k, l]) => (
          <div key={k} className="space-y-1.5">
            <Label htmlFor={k}>{l}</Label>
            <Input id={k} value={f[k]} disabled={!canEdit} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
          </div>
        ))}
        {canEdit && <Button onClick={save} disabled={saving}>{saving ? "Guardando…" : "Guardar"}</Button>}
      </CardContent>
    </Card>
  );
}
