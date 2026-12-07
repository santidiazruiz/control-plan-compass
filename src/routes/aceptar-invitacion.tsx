import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ACTIVE_KEY } from "@/lib/company";

export const Route = createFileRoute("/aceptar-invitacion")({
  validateSearch: (s: Record<string, unknown>): { token?: string } =>
    typeof s["token"] === "string" ? { token: s["token"] } : {},
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Aceptar invitación — CONTROL" },
      { name: "description", content: "Sumate a una empresa en CONTROL." },
      { property: "og:title", content: "Aceptar invitación — CONTROL" },
      { property: "og:description", content: "Sumate a una empresa en CONTROL." },
    ],
  }),
  component: AcceptInvite,
});

function AcceptInvite() {
  const { token } = Route.useSearch();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [state, setState] = useState<"checking" | "anon" | "accepting" | "error">("checking");
  const started = useRef(false);
  const here = `/aceptar-invitacion?token=${encodeURIComponent(token ?? "")}`;

  useEffect(() => {
    if (!token) return setState("error");
    supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) return setState("anon");
      if (started.current) return;
      started.current = true;
      setState("accepting");
      const { data: companyId, error } = await supabase.rpc("accept_invitation", { p_token: token });
      if (error || !companyId) return setState("error");
      localStorage.setItem(ACTIVE_KEY, companyId);
      await qc.invalidateQueries();
      navigate({ to: "/app" });
    });
  }, [token, navigate, qc]);

  return (
    <div className="grid min-h-screen place-items-center bg-muted/40 px-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>Invitación</CardTitle>
          <CardDescription>
            {state === "anon" && "Iniciá sesión o creá tu cuenta con el email invitado para continuar."}
            {(state === "checking" || state === "accepting") && "Procesando la invitación…"}
            {state === "error" && "La invitación no es válida, venció o es para otro email."}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          {state === "anon" && (
            <>
              <Button asChild><Link to="/auth" search={{ redirect: here }}>Iniciar sesión</Link></Button>
              <Button asChild variant="outline"><Link to="/auth" search={{ redirect: here, mode: "signup" }}>Crear cuenta</Link></Button>
            </>
          )}
          {state === "error" && <Button asChild variant="outline"><Link to="/app">Ir a la app</Link></Button>}
        </CardContent>
      </Card>
    </div>
  );
}
