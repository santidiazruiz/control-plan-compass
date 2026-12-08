import { useState } from "react";
import { Boxes, Plus } from "lucide-react";
import { useCompany, usePermission } from "@/lib/company";
import { useBranches } from "@/lib/lookups";
import { useInventoryData } from "@/lib/management-data";
import { lowStock } from "@/lib/movements";
import { errMsg } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { CatalogDialog, type CatalogRecord, type CatalogType } from "./catalog-dialog";
import { CatalogActions } from "./catalog-actions";
import { MovementDialog } from "./movement-dialog";
import { MovementList } from "./movement-list";
import { ALL, PickField } from "./fields";
export function InventoryPage() {
  const { company } = useCompany();
  return <InventoryContent key={company.id} />;
}
function InventoryContent() {
  const { company, permsLoading } = useCompany();
  const canView = usePermission("inventory", "view"),
    canCreate = usePermission("inventory", "create");
  const q = useInventoryData(company.id, canView),
    branches = useBranches(company.id);
  const [tab, setTab] = useState("items"),
    [search, setSearch] = useState(""),
    [stockWarehouse, setStockWarehouse] = useState(ALL),
    [editor, setEditor] = useState<{ type: CatalogType; record: CatalogRecord | null } | null>(
      null,
    ),
    [movement, setMovement] = useState(false);
  if (permsLoading) return null;
  if (!canView) return <NoAccess />;
  const data = q.data;
  const quantity = (n: number) =>
    new Intl.NumberFormat("es-AR", { maximumFractionDigits: 3 }).format(n);
  return (
    <>
      <PageHeader
        title="Inventario"
        description="Productos, depósitos y movimientos."
        actions={
          canCreate &&
          tab !== "stock" && (
            <Button
              disabled={!data}
              onClick={() =>
                tab === "movements"
                  ? setMovement(true)
                  : setEditor({ type: tab === "warehouses" ? "warehouses" : "items", record: null })
              }
            >
              <Plus className="h-4 w-4" />
              {tab === "items"
                ? "Nuevo producto"
                : tab === "warehouses"
                  ? "Nuevo depósito"
                  : "Nuevo movimiento"}
            </Button>
          )
        }
      />
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="mb-5 flex h-auto w-full flex-wrap justify-start sm:w-fit">
          <TabsTrigger value="items">Productos</TabsTrigger>
          <TabsTrigger value="warehouses">Depósitos</TabsTrigger>
          <TabsTrigger value="movements">Movimientos</TabsTrigger>
          <TabsTrigger value="stock">Stock</TabsTrigger>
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
              <TabsContent value="items">
                <Input
                  aria-label="Buscar producto"
                  placeholder="Buscar por producto, SKU o categoría"
                  className="mb-4 sm:max-w-sm"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                {!data.items.length ? (
                  <EmptyState
                    icon={Boxes}
                    title="Todavía no hay productos"
                    description="Sin productos registrados."
                  />
                ) : (
                  <div className="rounded-md border">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Producto</TableHead>
                          <TableHead>SKU</TableHead>
                          <TableHead>Categoría</TableHead>
                          <TableHead>Unidad</TableHead>
                          <TableHead className="text-right">Stock</TableHead>
                          <TableHead className="text-right">Mínimo</TableHead>
                          <TableHead />
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {data.items
                          .filter((i) =>
                            `${i.name} ${i.sku ?? ""} ${i.category ?? ""}`
                              .toLowerCase()
                              .includes(search.toLowerCase()),
                          )
                          .map((i) => {
                            const qty = Number(
                              data.totals.find((s) => s.item_id === i.id)?.qty ?? 0,
                            );
                            return (
                              <TableRow key={i.id}>
                                <TableCell className="font-medium">{i.name}</TableCell>
                                <TableCell className="font-mono text-xs">{i.sku || "—"}</TableCell>
                                <TableCell>{i.category || "—"}</TableCell>
                                <TableCell>{i.unit}</TableCell>
                                <TableCell
                                  className={`text-right font-mono ${lowStock(qty, i.min_stock) ? "text-destructive font-semibold" : ""}`}
                                >
                                  {quantity(qty)}
                                </TableCell>
                                <TableCell className="text-right font-mono">
                                  {quantity(i.min_stock)}
                                </TableCell>
                                <TableCell>
                                  <CatalogActions
                                    type="items"
                                    id={i.id}
                                    name={i.name}
                                    onEdit={() => setEditor({ type: "items", record: i })}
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
              <TabsContent value="warehouses">
                {!data.warehouses.length ? (
                  <EmptyState
                    icon={Boxes}
                    title="Todavía no hay depósitos"
                    description="Sin depósitos registrados."
                  />
                ) : (
                  <div className="rounded-md border">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Depósito</TableHead>
                          <TableHead>Sucursal</TableHead>
                          <TableHead />
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {data.warehouses.map((w) => (
                          <TableRow key={w.id}>
                            <TableCell className="font-medium">{w.name}</TableCell>
                            <TableCell>
                              {branches.data?.find((b) => b.id === w.branch_id)?.name ?? "—"}
                            </TableCell>
                            <TableCell>
                              <CatalogActions
                                type="warehouses"
                                id={w.id}
                                name={w.name}
                                onEdit={() => setEditor({ type: "warehouses", record: w })}
                              />
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </TabsContent>
              <TabsContent value="movements">
                <MovementList mode="inventory" data={data} />
              </TabsContent>
              <TabsContent value="stock">
                <div className="mb-4 max-w-xs">
                  <PickField
                    label="Depósito"
                    value={stockWarehouse}
                    onChange={setStockWarehouse}
                    options={[{ id: ALL, name: "Todos los depósitos" }, ...data.warehouses]}
                  />
                </div>
                {!data.levels.length ? (
                  <EmptyState
                    icon={Boxes}
                    title="Sin stock registrado"
                    description="Sin movimientos de stock."
                  />
                ) : (
                  <div className="rounded-md border">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Producto</TableHead>
                          <TableHead>Depósito</TableHead>
                          <TableHead>Unidad</TableHead>
                          <TableHead className="text-right">Cantidad</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {data.levels
                          .filter(
                            (l) => stockWarehouse === ALL || l.warehouse_id === stockWarehouse,
                          )
                          .map((l) => {
                            const item = data.items.find((i) => i.id === l.item_id);
                            return (
                              <TableRow key={`${l.item_id}:${l.warehouse_id}`}>
                                <TableCell>{item?.name ?? "Producto dado de baja"}</TableCell>
                                <TableCell>
                                  {data.warehouses.find((w) => w.id === l.warehouse_id)?.name ??
                                    "Depósito dado de baja"}
                                </TableCell>
                                <TableCell>{item?.unit ?? "—"}</TableCell>
                                <TableCell
                                  className={`text-right font-mono ${Number(l.qty) < 0 ? "text-destructive" : ""}`}
                                >
                                  {quantity(Number(l.qty ?? 0))}
                                </TableCell>
                              </TableRow>
                            );
                          })}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </TabsContent>
            </>
          )
        )}
      </Tabs>
      {editor && (
        <CatalogDialog type={editor.type} record={editor.record} onClose={() => setEditor(null)} />
      )}{" "}
      {movement && data && (
        <MovementDialog mode="inventory" data={data} onClose={() => setMovement(false)} />
      )}
    </>
  );
}
