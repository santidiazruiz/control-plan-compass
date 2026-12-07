import { createFileRoute, useRouter, Link } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Logo } from "@/components/app/logo";
import { errMsg, safeRedirect } from "@/lib/format";

type Mode = "login" | "signup" | "forgot";

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): { redirect?: string; mode?: Mode } => ({
    ...(typeof s["redirect"] === "string" ? { redirect: s["redirect"] } : {}),
    ...(s["mode"] === "signup" || s["mode"] === "forgot" || s["mode"] === "login" ? { mode: s["mode"] as Mode } : {}),
  }),
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Ingresar — CONTROL" },
      { name: "description", content: "Iniciá sesión o creá tu cuenta en CONTROL." },
      { property: "og:title", content: "Ingresar — CONTROL" },
      { property: "og:description", content: "Iniciá sesión o creá tu cuenta en CONTROL." },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const search = Route.useSearch();
  const router = useRouter();
  const [mode, setMode] = useState<Mode>(search.mode ?? "login");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const dest = safeRedirect(search.redirect);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) router.history.replace(dest);
    });
  }, [dest, router]);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email") ?? "").trim();
    const password = String(f.get("password") ?? "");
    setLoading(true);
    try {
      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw new Error(error.message === "Invalid login credentials" ? "Email o contraseña incorrectos" : error.message === "Email not confirmed" ? "Todavía no confirmaste tu email" : error.message);
        router.history.replace(dest);
      } else if (mode === "signup") {
        const full_name = String(f.get("full_name") ?? "").trim();
        if (password.length < 8) throw new Error("La contraseña debe tener al menos 8 caracteres");
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { full_name }, emailRedirectTo: window.location.origin + dest },
        });
        if (error) throw error;
        if (data.session) router.history.replace(dest);
        else setSent("Revisá tu email para confirmar la cuenta. Después vas a poder iniciar sesión.");
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        setSent("Si el email está registrado, te enviamos un enlace para restablecer la contraseña.");
      }
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setLoading(false);
    }
  }

  const titles: Record<Mode, [string, string]> = {
    login: ["Iniciar sesión", "Ingresá con tu email y contraseña"],
    signup: ["Crear cuenta", "Registrate para empezar a usar CONTROL"],
    forgot: ["Recuperar contraseña", "Te enviaremos un enlace por email"],
  };

  return (
    <div className="grid min-h-screen place-items-center bg-muted/40 px-4">
      <div className="w-full max-w-sm">
        <Link to="/" className="mb-6 flex justify-center"><Logo /></Link>
        <Card>
          <CardHeader>
            <CardTitle>{titles[mode][0]}</CardTitle>
            <CardDescription>{titles[mode][1]}</CardDescription>
          </CardHeader>
          <CardContent>
            {sent ? (
              <div className="space-y-4">
                <p className="rounded-md bg-muted p-3 text-sm">{sent}</p>
                <Button variant="outline" className="w-full" onClick={() => { setSent(null); setMode("login"); }}>
                  Volver a iniciar sesión
                </Button>
              </div>
            ) : (
              <form onSubmit={onSubmit} className="space-y-4">
                {mode === "signup" && (
                  <div className="space-y-2">
                    <Label htmlFor="full_name">Nombre completo</Label>
                    <Input id="full_name" name="full_name" required minLength={2} />
                  </div>
                )}
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input id="email" name="email" type="email" required autoComplete="email" />
                </div>
                {mode !== "forgot" && (
                  <div className="space-y-2">
                    <Label htmlFor="password">Contraseña</Label>
                    <Input id="password" name="password" type="password" required autoComplete={mode === "login" ? "current-password" : "new-password"} />
                  </div>
                )}
                <Button type="submit" className="w-full" disabled={loading}>
                  {loading ? "Procesando…" : mode === "login" ? "Ingresar" : mode === "signup" ? "Crear cuenta" : "Enviar enlace"}
                </Button>
                <div className="flex flex-col gap-1 text-center text-sm">
                  {mode === "login" && (
                    <>
                      <button type="button" className="text-muted-foreground hover:text-foreground" onClick={() => setMode("forgot")}>¿Olvidaste tu contraseña?</button>
                      <button type="button" className="text-primary hover:underline" onClick={() => setMode("signup")}>¿No tenés cuenta? Registrate</button>
                    </>
                  )}
                  {mode !== "login" && (
                    <button type="button" className="text-primary hover:underline" onClick={() => setMode("login")}>Ya tengo cuenta</button>
                  )}
                </div>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
