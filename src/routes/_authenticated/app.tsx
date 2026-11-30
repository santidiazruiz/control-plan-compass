import { createFileRoute, Outlet, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Building2, Check, ChevronsUpDown, LogOut, Moon, Sun, Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { AppSidebar } from "@/components/app/app-sidebar";
import { CreateCompany } from "@/components/app/create-company";
import { CompanyProvider, myMembershipsQuery, useCompany } from "@/lib/company";
import { applyTheme, getTheme } from "@/lib/theme";

export const Route = createFileRoute("/_authenticated/app")({
  head: () => ({ meta: [{ title: "CONTROL" }, { name: "robots", content: "noindex" }] }),
  component: AppLayout,
});

function useSignOut() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  return async () => {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  };
}

function AppLayout() {
  const q = useQuery(myMembershipsQuery);
  const signOut = useSignOut();
  const [creating, setCreating] = useState(false);

  if (q.isLoading) return <div className="space-y-4 p-8"><Skeleton className="h-10 w-64" /><Skeleton className="h-64 w-full" /></div>;
  if (q.error) return <div className="p-8 text-destructive">No se pudieron cargar tus empresas. Recargá la página.</div>;
  const { user, memberships } = q.data!;
  if (!user) return null;
  if (memberships.length === 0 || creating)
    return <CreateCompany onSignOut={creating ? () => setCreating(false) : signOut} />;

  return (
    <CompanyProvider memberships={memberships} user={user}>
      <SidebarProvider>
        <div className="flex min-h-screen w-full">
          <AppSidebar />
          <div className="flex min-w-0 flex-1 flex-col">
            <header className="sticky top-0 z-10 flex h-14 items-center gap-2 border-b bg-background/95 px-3 backdrop-blur">
              <SidebarTrigger />
              <CompanySwitcher onCreate={() => setCreating(true)} />
              <div className="ml-auto flex items-center gap-1">
                <ThemeToggle />
                <UserMenu onSignOut={signOut} />
              </div>
            </header>
            <main className="flex-1 p-4 md:p-8"><Outlet /></main>
          </div>
        </div>
      </SidebarProvider>
    </CompanyProvider>
  );
}

function CompanySwitcher({ onCreate }: { onCreate: () => void }) {
  const { memberships, active, setActive } = useCompany();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="max-w-[60vw] gap-2">
          <Building2 className="h-4 w-4 shrink-0" />
          <span className="truncate font-medium">{active.company.name}</span>
          <span className="hidden text-xs text-muted-foreground sm:inline">· {active.role.name}</span>
          <ChevronsUpDown className="h-3 w-3 opacity-60" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-64">
        <DropdownMenuLabel>Empresas</DropdownMenuLabel>
        {memberships.map((m) => (
          <DropdownMenuItem key={m.id} onClick={() => setActive(m.company_id)}>
            <Check className={`h-4 w-4 ${m.id === active.id ? "opacity-100" : "opacity-0"}`} />
            <span className="truncate">{m.company.name}</span>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={onCreate}><Plus className="h-4 w-4" />Crear otra empresa</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function ThemeToggle() {
  const [t, setT] = useState<"light" | "dark">(() => (typeof window === "undefined" ? "light" : getTheme()));
  return (
    <Button variant="ghost" size="icon" aria-label="Cambiar tema" onClick={() => { const n = t === "dark" ? "light" : "dark"; applyTheme(n); setT(n); }}>
      {t === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </Button>
  );
}

function UserMenu({ onSignOut }: { onSignOut: () => void }) {
  const { userName, userEmail } = useCompany();
  const initials = userName.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="rounded-full" aria-label="Menú de usuario">
          <span className="grid h-8 w-8 place-items-center rounded-full bg-muted text-xs font-medium">{initials}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>
          <div className="truncate">{userName}</div>
          <div className="truncate text-xs font-normal text-muted-foreground">{userEmail}</div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={onSignOut}><LogOut className="h-4 w-4" />Cerrar sesión</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
