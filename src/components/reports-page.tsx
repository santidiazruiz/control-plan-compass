import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { BarChart3, Boxes, ClipboardList, Clock, Download, Wallet } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useCompany, usePermission } from "@/lib/company";
import {
  defaultPeriod,
  financeByAccount,
  lowStockProducts,
  operationsByStatus,
  periodBounds,
  toCsv,
  readAllRows,
} from "@/lib/reporting";
import { errMsg, fmtMoney } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { EmptyState, NoAccess, PageHeader } from "@/components/app/states";

type ReportTab = "operations" | "finance" | "stock";
type ReportData = {
  operations: { status: string }[] | null;
  finance: {
    rows: { account_id: string; kind: string; amount: number }[];
    accounts: { id: string; name: string }[];
  } | null;
  stock: { item_id: string; name: string; unit: string; qty: number; min_stock: number }[] | null;
};

const operationConfig = { count: { label: "Operaciones", color: "var(--chart-1)" } };
const financeConfig = {
  ingresos: { label: "Ingresos", color: "var(--chart-2)" },
  egresos: { label: "Egresos", color: "var(--chart-1)" },
};
const stockConfig = {
  qty: { label: "Stock actual", color: "var(--chart-2)" },
  min_stock: { label: "Stock mínimo", color: "var(--chart-4)" },
};

export function ReportsPage() {
  const { company } = useCompany();
  return <ReportsContent key={company.id} />;
}

function ReportsContent() {
  const { company, permsLoading } = useCompany();
  const canView = usePermission("reports", "view");
  const canExport = usePermission("reports", "export");
  const canOperations = usePermission("operations", "view");
  const canFinance = usePermission("finance", "view");
  const canInventory = usePermission("inventory", "view");
  const [period, setPeriod] = useState(() => defaultPeriod(new Date(), company.timezone));
  const [tab, setTab] = useState<ReportTab>("operations");
  let bounds: { start: string; end: string } | null = null;
  let periodError = "";
  try {
    bounds = periodBounds(period, company.timezone);
  } catch (error) {
    periodError = errMsg(error);
  }
  const anyDataPermission = canOperations || canFinance || canInventory;
  const q = useQuery({
    queryKey: [
      "reports",
      company.id,
      period.from,
      period.to,
      canOperations,
      canFinance,
      canInventory,
    ],
    enabled: canView && anyDataPermission && !!bounds,
    queryFn: async (): Promise<ReportData> => {
      if (!bounds) throw new Error(periodError);
      const result: ReportData = { operations: null, finance: null, stock: null };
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
                .gte("occurred_at", bounds.start)
                .lt("occurred_at", bounds.end)
                .order("id")
                .range(from, to),
            );
            result.operations = data;
          })(),
        );
      if (canFinance)
        tasks.push(
          (async () => {
            const [movements, accounts] = await Promise.all([
              readAllRows((from, to) =>
                supabase
                  .from("financial_movements")
                  .select("account_id,kind,amount")
                  .eq("company_id", company.id)
                  .in("kind", ["ingreso", "egreso"])
                  .gte("occurred_at", bounds.start)
                  .lt("occurred_at", bounds.end)
                  .order("id")
                  .range(from, to),
              ),
              readAllRows((from, to) =>
                supabase
                  .from("accounts")
                  .select("id,name")
                  .eq("company_id", company.id)
                  .order("id")
                  .range(from, to),
              ),
            ]);
            result.finance = { rows: movements, accounts };
          })(),
        );
      if (canInventory)
        tasks.push(
          (async () => {
            const data = await readAllRows((from, to) =>
              supabase
                .from("item_stock")
                .select("item_id,name,unit,qty,min_stock")
                .eq("company_id", company.id)
                .order("item_id")
                .range(from, to),
            );
            result.stock = data.flatMap((row) =>
              row.item_id
                ? [
                    {
                      item_id: row.item_id,
                      name: row.name ?? "Producto",
                      unit: row.unit ?? "—",
                      qty: Number(row.qty ?? 0),
                      min_stock: Number(row.min_stock ?? 0),
                    },
                  ]
                : [],
            );
          })(),
        );
      await Promise.all(tasks);
      return result;
    },
  });

  if (permsLoading) return null;
  if (!canView) return <NoAccess />;

  const firstTab: ReportTab = canOperations ? "operations" : canFinance ? "finance" : "stock";
  const activeTab: ReportTab =
    (tab === "operations" && canOperations) ||
    (tab === "finance" && canFinance) ||
    (tab === "stock" && canInventory)
      ? tab
      : firstTab;
  const operationRows = operationsByStatus(q.data?.operations ?? []);
  const financeRows = financeByAccount(
    q.data?.finance?.rows ?? [],
    q.data?.finance?.accounts ?? [],
  );
  const stockRows = lowStockProducts(q.data?.stock ?? []);

  function exportCurrent() {
    const rows: (string | number | null)[][] =
      activeTab === "operations"
        ? [["Estado", "Cantidad"], ...operationRows.map((row) => [row.label, row.count])]
        : activeTab === "finance"
          ? [
              ["Cuenta", "Ingresos", "Egresos"],
              ...financeRows.map((row) => [row.name, row.ingresos, row.egresos]),
            ]
          : [
              ["Producto", "Unidad", "Stock actual", "Stock mínimo"],
              ...stockRows.map((row) => [row.name, row.unit, row.qty, row.min_stock]),
            ];
    const blob = new Blob([toCsv(rows)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `control-${activeTab}-${period.from}-${period.to}.csv`;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <>
      <PageHeader
        title="Estadísticas y reportes"
        description="Una lectura simple de operaciones, dinero y stock."
        actions={
          canExport && (
            <Button
              variant="outline"
              disabled={!q.data || q.isFetching || !!periodError || !!q.error}
              onClick={exportCurrent}
            >
              <Download className="h-4 w-4" />
              Exportar CSV
            </Button>
          )
        }
      />
      {!anyDataPermission ? (
        <EmptyState
          icon={BarChart3}
          title="Sin reportes disponibles"
          description="Tu rol no tiene acceso a los datos necesarios."
        />
      ) : (
        <>
          <div className="mb-6 grid max-w-xl gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="report-from">Desde</Label>
              <Input
                id="report-from"
                type="date"
                value={period.from}
                onChange={(event) => setPeriod((old) => ({ ...old, from: event.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="report-to">Hasta</Label>
              <Input
                id="report-to"
                type="date"
                value={period.to}
                onChange={(event) => setPeriod((old) => ({ ...old, to: event.target.value }))}
              />
            </div>
          </div>
          {periodError ? (
            <p className="text-destructive" role="alert">
              {periodError}
            </p>
          ) : q.isLoading ? (
            <Skeleton className="h-96" />
          ) : q.error ? (
            <p className="text-destructive" role="alert">
              {errMsg(q.error)}
            </p>
          ) : (
            q.data && (
              <>
                <Tabs value={activeTab} onValueChange={(value) => setTab(value as ReportTab)}>
                  <TabsList className="mb-5 flex h-auto flex-wrap justify-start">
                    {canOperations && <TabsTrigger value="operations">Operaciones</TabsTrigger>}
                    {canFinance && <TabsTrigger value="finance">Ingresos y egresos</TabsTrigger>}
                    {canInventory && <TabsTrigger value="stock">Stock actual</TabsTrigger>}
                  </TabsList>
                  {canOperations && (
                    <TabsContent value="operations">
                      <ReportSection
                        title="Operaciones por estado"
                        icon={ClipboardList}
                        empty={!q.data.operations?.length}
                        emptyText="No hay operaciones en este período."
                      >
                        <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-2">
                          <ChartContainer config={operationConfig} className="h-64 w-full min-w-0">
                            <BarChart data={operationRows} accessibilityLayer>
                              <CartesianGrid vertical={false} />
                              <XAxis
                                dataKey="label"
                                tickLine={false}
                                axisLine={false}
                                interval={0}
                                angle={-20}
                                textAnchor="end"
                                height={70}
                              />
                              <YAxis allowDecimals={false} tickLine={false} axisLine={false} />
                              <ChartTooltip content={<ChartTooltipContent />} />
                              <Bar
                                dataKey="count"
                                fill="var(--color-count)"
                                radius={[4, 4, 0, 0]}
                              />
                            </BarChart>
                          </ChartContainer>
                          <div className="min-w-0 overflow-x-auto rounded-md border">
                            <Table>
                              <TableHeader>
                                <TableRow>
                                  <TableHead>Estado</TableHead>
                                  <TableHead className="text-right">Cantidad</TableHead>
                                </TableRow>
                              </TableHeader>
                              <TableBody>
                                {operationRows.map((row) => (
                                  <TableRow key={row.status}>
                                    <TableCell>{row.label}</TableCell>
                                    <TableCell className="text-right font-mono">
                                      {row.count}
                                    </TableCell>
                                  </TableRow>
                                ))}
                              </TableBody>
                            </Table>
                          </div>
                        </div>
                      </ReportSection>
                    </TabsContent>
                  )}
                  {canFinance && (
                    <TabsContent value="finance">
                      <ReportSection
                        title="Ingresos y egresos por cuenta"
                        icon={Wallet}
                        empty={!financeRows.length}
                        emptyText="No hay cuentas ni movimientos en este período."
                      >
                        <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-2">
                          <ChartContainer config={financeConfig} className="h-64 w-full min-w-0">
                            <BarChart data={financeRows} accessibilityLayer>
                              <CartesianGrid vertical={false} />
                              <XAxis dataKey="name" tickLine={false} axisLine={false} />
                              <YAxis tickLine={false} axisLine={false} />
                              <ChartTooltip content={<ChartTooltipContent />} />
                              <Bar
                                dataKey="ingresos"
                                fill="var(--color-ingresos)"
                                radius={[4, 4, 0, 0]}
                              />
                              <Bar
                                dataKey="egresos"
                                fill="var(--color-egresos)"
                                radius={[4, 4, 0, 0]}
                              />
                            </BarChart>
                          </ChartContainer>
                          <div className="min-w-0 overflow-x-auto rounded-md border">
                            <Table>
                              <TableHeader>
                                <TableRow>
                                  <TableHead>Cuenta</TableHead>
                                  <TableHead className="text-right">Ingresos</TableHead>
                                  <TableHead className="text-right">Egresos</TableHead>
                                </TableRow>
                              </TableHeader>
                              <TableBody>
                                {financeRows.map((row) => (
                                  <TableRow key={row.id}>
                                    <TableCell>{row.name}</TableCell>
                                    <TableCell className="text-right font-mono">
                                      {fmtMoney(row.ingresos, company.currency)}
                                    </TableCell>
                                    <TableCell className="text-right font-mono">
                                      {fmtMoney(row.egresos, company.currency)}
                                    </TableCell>
                                  </TableRow>
                                ))}
                              </TableBody>
                            </Table>
                          </div>
                        </div>
                      </ReportSection>
                    </TabsContent>
                  )}
                  {canInventory && (
                    <TabsContent value="stock">
                      <ReportSection
                        title="Productos bajo mínimo"
                        icon={Boxes}
                        empty={!stockRows.length}
                        emptyText="No hay productos en mínimo o por debajo."
                      >
                        <p className="mb-4 text-sm text-muted-foreground">
                          Este reporte muestra el stock actual; no depende del período seleccionado.
                        </p>
                        <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-2">
                          <ChartContainer config={stockConfig} className="h-64 w-full min-w-0">
                            <BarChart data={stockRows} accessibilityLayer>
                              <CartesianGrid vertical={false} />
                              <XAxis dataKey="name" tickLine={false} axisLine={false} />
                              <YAxis tickLine={false} axisLine={false} />
                              <ChartTooltip content={<ChartTooltipContent />} />
                              <Bar dataKey="qty" fill="var(--color-qty)" radius={[4, 4, 0, 0]} />
                              <Bar
                                dataKey="min_stock"
                                fill="var(--color-min_stock)"
                                radius={[4, 4, 0, 0]}
                              />
                            </BarChart>
                          </ChartContainer>
                          <div className="min-w-0 overflow-x-auto rounded-md border">
                            <Table>
                              <TableHeader>
                                <TableRow>
                                  <TableHead>Producto</TableHead>
                                  <TableHead>Unidad</TableHead>
                                  <TableHead className="text-right">Actual</TableHead>
                                  <TableHead className="text-right">Mínimo</TableHead>
                                </TableRow>
                              </TableHeader>
                              <TableBody>
                                {stockRows.map((row) => (
                                  <TableRow key={row.item_id}>
                                    <TableCell>{row.name}</TableCell>
                                    <TableCell>{row.unit}</TableCell>
                                    <TableCell className="text-right font-mono text-destructive">
                                      {row.qty}
                                    </TableCell>
                                    <TableCell className="text-right font-mono">
                                      {row.min_stock}
                                    </TableCell>
                                  </TableRow>
                                ))}
                              </TableBody>
                            </Table>
                          </div>
                        </div>
                      </ReportSection>
                    </TabsContent>
                  )}
                </Tabs>
                <section className="mt-10" aria-labelledby="upcoming-reports">
                  <h2 id="upcoming-reports" className="mb-4 text-lg font-semibold">
                    Más reportes
                  </h2>
                  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                    {[
                      "Por empleado",
                      "Por sucursal",
                      "Diferencias de inventario",
                      "Arqueos de caja",
                    ].map((name) => (
                      <Card key={name} className="border-dashed shadow-none">
                        <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0 p-4">
                          <div className="flex items-center gap-2">
                            <Clock className="h-4 w-4 text-muted-foreground" />
                            <CardTitle className="text-sm">{name}</CardTitle>
                          </div>
                          <Badge variant="secondary">Próximamente</Badge>
                        </CardHeader>
                      </Card>
                    ))}
                  </div>
                </section>
              </>
            )
          )}
        </>
      )}
    </>
  );
}

function ReportSection({
  title,
  icon: Icon,
  empty,
  emptyText,
  children,
}: {
  title: string;
  icon: typeof Boxes;
  empty: boolean;
  emptyText: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <div className="mb-4 flex items-center gap-2">
        <Icon className="h-5 w-5 text-muted-foreground" />
        <h2 className="text-lg font-semibold">{title}</h2>
      </div>
      {empty ? <EmptyState icon={Icon} title="Sin datos" description={emptyText} /> : children}
    </section>
  );
}
