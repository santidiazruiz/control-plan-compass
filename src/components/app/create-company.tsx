import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ACTIVE_KEY } from "@/lib/company";
import { errMsg } from "@/lib/format";
import { Logo } from "./logo";

export function CreateCompany({ onSignOut }: { onSignOut: () => void }) {
  const qc = useQueryClient();
  const [loading, setLoading] = useState(false);
  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const name = String(new FormData(e.currentTarget).get("name") ?? "").trim();
    if (name.length < 2 || name.length > 120) return void toast.error("El nombre debe tener entre 2 y 120 caracteres");
    setLoading(true);
    const { data, error } = await supabase.rpc("create_company", { p_name: name });
    setLoading(false);
    if (error) return void toast.error(errMsg(error));
    if (data) localStorage.setItem(ACTIVE_KEY, data);
    toast.success("Empresa creada");
    await qc.invalidateQueries({ queryKey: ["my-memberships"] });
  }
  return (
    <div className="grid min-h-screen place-items-center bg-muted/40 px-4">
      <div className="w-full max-w-md">
        <div className="mb-6 flex justify-center"><Logo /></div>
        <Card>
          <CardHeader>
            <CardTitle>Creá tu empresa</CardTitle>
            <CardDescription>Todavía no pertenecés a ninguna empresa. Creá una para empezar, o pedí una invitación.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={onSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name">Nombre de la empresa</Label>
                <Input id="name" name="name" required minLength={2} maxLength={120} placeholder="Ej.: Distribuidora del Sur" />
              </div>
              <Button className="w-full" disabled={loading}>{loading ? "Creando…" : "Crear empresa"}</Button>
              <Button type="button" variant="ghost" className="w-full" onClick={onSignOut}>Cerrar sesión</Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
