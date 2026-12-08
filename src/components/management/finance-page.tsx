import { useState } from "react";
import { Wallet, Plus } from "lucide-react";
import { useCompany, usePermission } from "@/lib/company";
import { useFinanceData } from "@/lib/management-data";
import { ACCOUNT_KIND } from "@/lib/movements";
import { errMsg, fmtMoney } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Table,
  TableHeader,
  TableHead,
  TableBody,
  TableRow,
  TableCell,
} from "@/components/ui/table";
import { NoAccess, PageHeader, EmptyState } from "@/components/app/states";
import { CatalogDialog, type CatalogRecord } from "./catalog-dialog";
import { CatalogActions } from "./catalog-actions";
import { MovementDialog } from "./movement-dialog";
import { MovementList } from "./movement-list";
export function FinancePage() {
  const { company } = useCompany();
  return <FinanceContent key={company.id} />;
}
function FinanceContent() {
  const { company, permsLoading } = useCompany();
  const canView = usePermission("finance", "view"),
    canCreate = usePermission("finance", "create");
  const q = useFinanceData(company.id, canView);
  const [tab, setTab] = useState("accounts"),
    [editing, setEditing] = useState<CatalogRecord | "new" | null>(null),
    [movement, setMovement] = useState(false);
  if (permsLoading) return null;
  if (!canView) return <NoAccess />;
  const data = q.data;
  return (
    <>
      <PageHeader
        title="Finanzas"
        description="Cuentas y movimientos de dinero."
        actions={
          canCreate && (
            <Button
              disabled={!data}
              onClick={() => (tab === "accounts" ? setEditing("new") : setMovement(true))}
            >
              <Plus className="h-4 w-4" />
              {tab === "accounts" ? "Nueva cuenta" : "Nuevo movimiento"}
            </Button>
          )
        }
      />
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="mb-5">
          <TabsTrigger value="accounts">Cuentas</TabsTrigger>
          <TabsTrigger value="movements">Movimientos</TabsTrigger>
        </TabsList>
        {q.isLoading ? (
          <Skeleton className="h-64" />
        ) : q.error ? (
          <p className="text-destructive" role="alert">
            {errMsg(q.error)}
          </p>
        ) : (
          data && (
            <>
              <TabsContent value="accounts">
                {!data.accounts.length ? (
                  <EmptyState
                    icon={Wallet}
                    title="Todavía no hay cuentas"
                    description="Sin cuentas registradas."
                  />
                ) : (
                  <div className="rounded-md border">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Cuenta</TableHead>
                          <TableHead>Tipo</TableHead>
                          <TableHead className="text-right">Saldo</TableHead>
                          <TableHead />
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {data.accounts.map((a) => {
                          const balance = Number(
                            data.balances.find((b) => b.account_id === a.id)?.balance ?? 0,
                          );
                          return (
                            <TableRow key={a.id}>
                              <TableCell className="font-medium">{a.name}</TableCell>
                              <TableCell>
                                {ACCOUNT_KIND[a.kind as keyof typeof ACCOUNT_KIND] ?? a.kind}
                              </TableCell>
                              <TableCell
                                className={`text-right font-mono ${balance < 0 ? "text-destructive" : ""}`}
                              >
                                {fmtMoney(balance, company.currency)}
                              </TableCell>
                              <TableCell>
                                <CatalogActions
                                  type="accounts"
                                  id={a.id}
                                  name={a.name}
                                  onEdit={() => setEditing(a)}
                                />
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </TabsContent>
              <TabsContent value="movements">
                <MovementList mode="finance" data={data} />
              </TabsContent>
            </>
          )
        )}
      </Tabs>
      {editing && (
        <CatalogDialog
          type="accounts"
          record={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
        />
      )}{" "}
      {movement && data && (
        <MovementDialog mode="finance" data={data} onClose={() => setMovement(false)} />
      )}
    </>
  );
}
