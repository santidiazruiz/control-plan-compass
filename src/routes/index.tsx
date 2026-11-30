import { createFileRoute, Link } from "@tanstack/react-router";
import { ShieldCheck, Boxes, Users, ClipboardList } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/app/logo";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "CONTROL — Control operativo y trazabilidad para tu empresa" },
      { name: "description", content: "Seguí empleados, operaciones, inventario y movimientos de dinero con auditoría completa. Multiempresa." },
      { property: "og:title", content: "CONTROL — Control operativo y trazabilidad" },
      { property: "og:description", content: "Seguí empleados, operaciones, inventario y movimientos de dinero con auditoría completa." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

const features = [
  { icon: ClipboardList, t: "Operaciones", d: "Registrá cada operación con responsable, estado e historial." },
  { icon: Users, t: "Personal", d: "Empleados por sucursal y responsabilidades claras." },
  { icon: Boxes, t: "Inventario y dinero", d: "Stock y saldos calculados desde movimientos, nunca editados." },
  { icon: ShieldCheck, t: "Auditoría", d: "Quién cambió qué y cuándo, en un registro que no se puede alterar." },
];

function Landing() {
  return (
    <div className="min-h-screen bg-background">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <Logo />
        <Button asChild variant="outline"><Link to="/auth">Iniciar sesión</Link></Button>
      </header>
      <main className="mx-auto max-w-6xl px-6 pb-20 pt-16">
        <p className="font-mono text-xs uppercase tracking-widest text-primary">Gestión · Control · Trazabilidad</p>
        <h1 className="mt-4 max-w-3xl text-4xl font-semibold leading-tight tracking-tight md:text-6xl">
          Sabé qué pasa en tu empresa, quién lo hizo y cuándo.
        </h1>
        <p className="mt-6 max-w-xl text-lg text-muted-foreground">
          CONTROL no es un sistema de facturación: es la herramienta para seguir personas, operaciones,
          inventario y dinero en todas tus empresas y sucursales.
        </p>
        <div className="mt-8 flex gap-3">
          <Button asChild size="lg"><Link to="/auth" search={{ mode: "signup" }}>Crear cuenta</Link></Button>
          <Button asChild size="lg" variant="ghost"><Link to="/auth">Ya tengo cuenta</Link></Button>
        </div>
        <div className="mt-20 grid gap-px overflow-hidden rounded-lg border bg-border sm:grid-cols-2 lg:grid-cols-4">
          {features.map((f) => (
            <div key={f.t} className="bg-card p-6">
              <f.icon className="h-5 w-5 text-primary" />
              <h3 className="mt-4 font-medium">{f.t}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{f.d}</p>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
