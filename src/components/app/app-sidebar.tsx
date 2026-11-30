import { Link, useRouterState } from "@tanstack/react-router";
import { LayoutDashboard, ClipboardList, Users, Boxes, Wallet, BarChart3, ScrollText, Bell, Settings } from "lucide-react";
import {
  Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarHeader,
  SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar,
} from "@/components/ui/sidebar";
import { useCompany } from "@/lib/company";
import { hasPerm } from "@/lib/permissions";
import { Logo } from "./logo";

const items = [
  { title: "Dashboard", url: "/app", icon: LayoutDashboard, mod: "dashboard" },
  { title: "Operaciones", url: "/app/operaciones", icon: ClipboardList, mod: "operations" },
  { title: "Personal", url: "/app/personal", icon: Users, mod: "staff" },
  { title: "Inventario", url: "/app/inventario", icon: Boxes, mod: "inventory" },
  { title: "Finanzas", url: "/app/finanzas", icon: Wallet, mod: "finance" },
  { title: "Estadísticas y reportes", url: "/app/reportes", icon: BarChart3, mod: "reports" },
  { title: "Auditoría", url: "/app/auditoria", icon: ScrollText, mod: "audit" },
  { title: "Alertas", url: "/app/alertas", icon: Bell, mod: "alerts" },
  { title: "Configuración", url: "/app/configuracion", icon: Settings, mod: "settings" },
] as const;

export function AppSidebar() {
  const { perms } = useCompany();
  const { state, setOpenMobile } = useSidebar();
  const path = useRouterState({ select: (r) => r.location.pathname });
  const visible = items.filter((i) =>
    i.mod === "settings"
      ? hasPerm(perms, "settings", "view") || hasPerm(perms, "users", "view") || hasPerm(perms, "roles", "view")
      : hasPerm(perms, i.mod, "view"),
  );
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="h-14 justify-center px-3">
        {state === "collapsed" ? <span className="grid h-7 w-7 place-items-center rounded-md bg-primary font-mono text-xs text-primary-foreground">C</span> : <Logo />}
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {visible.map((i) => {
                const active = i.url === "/app" ? path === "/app" || path === "/app/" : path.startsWith(i.url);
                return (
                  <SidebarMenuItem key={i.url}>
                    <SidebarMenuButton asChild isActive={active} tooltip={i.title}>
                      <Link to={i.url} onClick={() => setOpenMobile(false)}>
                        <i.icon className="h-4 w-4" />
                        <span>{i.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}
