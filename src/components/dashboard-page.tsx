import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { Bell, Boxes, ClipboardList, ScrollText, Wallet, type LucideIcon } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useCompany, usePermission } from "@/lib/company";
import { dateKey, lowStockProducts, periodBounds, readAllRows } from "@/lib/reporting";
import { ACTION_LABEL, activityEntity } from "@/lib/activity";
import { errMsg, fmtDate, fmtMoney } from "@/lib/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState, NoAccess, PageHeader } from "@/components/app/states";

type Activity = {
  id: number;
  action: string;
  entity_type: string;
  created_at: string;
  who: string;
};
type DashboardData = {
  operations: { today: number; attention: number } | null;
  finance: { income: number; expense: number } | null;
  lowStock: number | null;
  openAlerts: number | null;
  activity: Activity[] | null;
};

export function DashboardPage() {
  const { company } = useCompany();
  return <DashboardContent key={company.id} />;
}

function DashboardContent() {
  const { company, permsLoading } = useCompany();
  const canView = usePermission("dashboard", "view");
  const canOperations = usePermission("operations", "view");
  const canFinance = usePermission("finance", "view");
  const canInventory = usePermission("inventory", "view");
  const canAlerts = usePermission("alerts", "view");
  const canAudit = usePermission("audit", "view");
  const today = dateKey(new Date(), company.timezone);
  const range = periodBounds({ from: today, to: today }, company.timezone);
  const q = useQuery({
    queryKey: [
      "dashboard",
      company.id,
      today,
      canOperations,
      canFinance,
      canInventory,
      canAlerts,
      canAudit,
    ],
    enabled: canView && !permsLoading,
    queryFn: async (): Promise<DashboardData> => {
      const result: DashboardData = {
        operations: null,
        finance: null,
        lowStock: null,
        openAlerts: null,
        activity: null,
      };
      const tasks: Promise<void>[] = [];
      if (canOperations)
        tasks.push(
          (async () => {
            const data = await readAllRows((from, to) =>
              supabase
                .from("operations")
                .select("status")
                .eq("company_id", company.id)
                .is("deleted_at", null)
                .gte("occurred_at", range.start)
                .lt("occurred_at", range.end)
                .order("id")
                .range(from, to),
            );
            result.operations = {
              today: data.length,
              attention: data.filter(
                (row) => row.status === "en_revision" || row.status === "observada",
              ).length,
            };
          })(),
        );
      if (canFinance)
        tasks.push(
          (async () => {
            const data = await readAllRows((from, to) =>
              supabase
                .from("financial_movements")
                .select("kind,amount")
                .eq("company_id", company.id)
                .in("kind", ["ingreso", "egreso"])
                .gte("occurred_at", range.start)
                .lt("occurred_at", range.end)
                .order("id")
                .range(from, to),
            );
            result.finance = {
              income: data
                .filter((row) => row.kind === "ingreso")
                .reduce((sum, row) => sum + Number(row.amount), 0),
              expense: data
                .filter((row) => row.kind === "egreso")
                .reduce((sum, row) => sum + Number(row.amount), 0),
            };
          })(),
        );
      if (canInventory)
        tasks.push(
          (async () => {
            const data = await readAllRows((from, to) =>
              supabase
                .from("item_stock")
                .select("item_id,qty,min_stock")
                .eq("company_id", company.id)
                .order("item_id")
                .range(from, to),
            );
            result.lowStock = lowStockProducts(data).length;
          })(),
        );
      if (canAlerts)
        tasks.push(
          (async () => {
            const { count, error } = await supabase
              .from("alerts")
              .select("id", { count: "exact", head: true })
              .eq("company_id", company.id)
              .neq("status", "resuelta");
            if (error) throw error;
            result.openAlerts = count ?? 0;
          })(),
        );
      if (canAudit)
        tasks.push(
          (async () => {
            const { data, error } = await supabase
              .from("audit_log")
              .select("id,action,entity_type,user_id,created_at")
              .eq("company_id", company.id)
              .order("created_at", { ascending: false })
              .limit(15);
            if (error) throw error;
            const ids = [
              ...new Set(data.map((row) => row.user_id).filter((id): id is string => !!id)),
            ];
            const profiles = ids.length
              ? await supabase.from("profiles").select("user_id,full_name,email").in("user_id", ids)
              : { data: [] };
            result.activity = data.map((row) => {
              const profile = profiles.data?.find((item) => item.user_id === row.user_id);
              return {
                id: row.id,
                action: row.action,
                entity_type: row.entity_type,
                created_at: row.created_at,
                who: profile?.full_name || profile?.email || "Sistema",
              };
            });
          })(),
        );
      await Promise.all(tasks);
      return result;
    },
  });

  if (permsLoading) return null;
  if (!canView) return <NoAccess />;
  const data = q.data;
  return (
    <>
      <PageHeader title="Dashboard" description="Lo que está pasando hoy en tu empresa." />
      {q.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((item) => (
            <Skeleton key={item} className="h-36" />
          ))}
        </div>
      ) : q.error ? (
        <p className="text-destructive" role="alert">
          {errMsg(q.error)}
        </p>
      ) : (
        data && (
          <div className="space-y-8">
            <section aria-label="Indicadores" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {data.operations && (
                <MetricCard
                  icon={ClipboardList}
                  title="Operaciones de hoy"
                  value={String(data.operations.today)}
                >
                  {data.operations.attention} en revisión u observadas
                </MetricCard>
              )}
              {data.finance && (
                <MetricCard
                  icon={Wallet}
                  title="Movimientos de hoy"
                  value={fmtMoney(data.finance.income, company.currency)}
                >
                  <span className="block">Ingresos de hoy</span>
                  <span className="mt-1 block text-foreground">
                    Egresos: {fmtMoney(data.finance.expense, company.currency)}
                  </span>
                </MetricCard>
              )}
              {data.lowStock !== null && (
                <MetricCard
                  icon={Boxes}
                  title="Productos bajo mínimo"
                  value={String(data.lowStock)}
                >
                  Stock total igual o debajo del mínimo
                </MetricCard>
              )}
              {data.openAlerts !== null && (
                <MetricCard icon={Bell} title="Alertas abiertas" value={String(data.openAlerts)}>
                  Nuevas o vistas, sin resolver
                </MetricCard>
              )}
            </section>
            {canAudit && (
              <section aria-labelledby="recent-activity">
                <div className="mb-4 flex items-center gap-2">
                  <ScrollText className="h-5 w-5 text-muted-foreground" />
                  <h2 id="recent-activity" className="text-lg font-semibold">
                    Actividad reciente
                  </h2>
                </div>
                {!data.activity?.length ? (
                  <EmptyState
                    icon={ScrollText}
                    title="Sin actividad reciente"
                    description="Los últimos cambios aparecerán aquí."
                  />
                ) : (
                  <div className="divide-y border-y">
                    {data.activity.map((row) => (
                      <div
                        key={row.id}
                        className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div>
                          <p className="text-sm font-medium">
                            {ACTION_LABEL[row.action] ?? row.action} ·{" "}
                            {activityEntity(row.entity_type)}
                          </p>
                          <p className="text-xs text-muted-foreground">{row.who}</p>
                        </div>
                        <time className="whitespace-nowrap font-mono text-xs text-muted-foreground">
                          {fmtDate(row.created_at, true, company.timezone)}
                        </time>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}
          </div>
        )
      )}
    </>
  );
}

function MetricCard({
  icon: Icon,
  title,
  value,
  children,
}: {
  icon: LucideIcon;
  title: string;
  value: string;
  children: ReactNode;
}) {
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        <Icon className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        <div className="truncate text-2xl font-semibold tracking-tight" title={value}>
          {value}
        </div>
        <div className="mt-1 text-xs text-muted-foreground">{children}</div>
      </CardContent>
    </Card>
  );
}
