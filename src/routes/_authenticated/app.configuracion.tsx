import { pageMeta } from "@/lib/page-meta";
import { createFileRoute } from "@tanstack/react-router";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { NoAccess, PageHeader } from "@/components/app/states";
import { useCompany } from "@/lib/company";
import { hasPerm } from "@/lib/permissions";
import { CompanyTab } from "@/components/settings/company-tab";
import { BranchesTab } from "@/components/settings/branches-tab";
import { UsersTab } from "@/components/settings/users-tab";
import { RolesTab } from "@/components/settings/roles-tab";

export const Route = createFileRoute("/_authenticated/app/configuracion")({
  head: () => pageMeta("Configuración", "Configuración de empresa, sucursales, usuarios y permisos en CONTROL."),
  component: SettingsPage,
});

function SettingsPage() {
  const { perms, permsLoading, company } = useCompany();
  const s = hasPerm(perms, "settings", "view");
  const u = hasPerm(perms, "users", "view");
  const r = hasPerm(perms, "roles", "view");
  if (permsLoading) return null;
  if (!s && !u && !r) return <NoAccess />;
  const first = s ? "empresa" : u ? "usuarios" : "roles";
  return (
    <>
      <PageHeader title="Configuración" description="Empresa, sucursales, usuarios y roles." />
      <Tabs defaultValue={first} key={company.id}>
        <TabsList>
          {s && <TabsTrigger value="empresa">Empresa</TabsTrigger>}
          {s && <TabsTrigger value="sucursales">Sucursales</TabsTrigger>}
          {u && <TabsTrigger value="usuarios">Usuarios</TabsTrigger>}
          {r && <TabsTrigger value="roles">Roles y permisos</TabsTrigger>}
        </TabsList>
        {s && <TabsContent value="empresa" className="mt-6"><CompanyTab /></TabsContent>}
        {s && <TabsContent value="sucursales" className="mt-6"><BranchesTab /></TabsContent>}
        {u && <TabsContent value="usuarios" className="mt-6"><UsersTab /></TabsContent>}
        {r && <TabsContent value="roles" className="mt-6"><RolesTab /></TabsContent>}
      </Tabs>
    </>
  );
}
