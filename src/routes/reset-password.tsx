import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { errMsg } from "@/lib/format";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Restablecer contraseña — CONTROL" },
      { name: "description", content: "Elegí una nueva contraseña para tu cuenta de CONTROL." },
      { property: "og:title", content: "Restablecer contraseña — CONTROL" },
      { property: "og:description", content: "Elegí una nueva contraseña para tu cuenta de CONTROL." },
    ],
  }),
  component: ResetPassword,
});

function ResetPassword() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const password = String(f.get("password") ?? "");
    if (password.length < 8) return void toast.error("La contraseña debe tener al menos 8 caracteres");
    if (password !== String(f.get("confirm") ?? "")) return void toast.error("Las contraseñas no coinciden");
    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (error) return void toast.error(errMsg(error));
    toast.success("Contraseña actualizada");
    navigate({ to: "/app" });
  }

  return (
    <div className="grid min-h-screen place-items-center bg-muted/40 px-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>Restablecer contraseña</CardTitle>
          <CardDescription>Ingresá tu nueva contraseña.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} className="space-y-4">
            <div className="space-y-2"><Label htmlFor="password">Nueva contraseña</Label><Input id="password" name="password" type="password" required /></div>
            <div className="space-y-2"><Label htmlFor="confirm">Repetir contraseña</Label><Input id="confirm" name="confirm" type="password" required /></div>
            <Button className="w-full" disabled={loading}>{loading ? "Guardando…" : "Guardar contraseña"}</Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
