import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
export function useInventoryData(companyId: string, enabled: boolean) {
  return useQuery({
    queryKey: ["inventory", companyId],
    enabled,
    queryFn: async () => {
      const [items, warehouses, totals, levels] = await Promise.all([
        supabase
          .from("items")
          .select("id,name,sku,category,unit,min_stock")
          .eq("company_id", companyId)
          .is("deleted_at", null)
          .order("name"),
        supabase
          .from("warehouses")
          .select("id,name,branch_id")
          .eq("company_id", companyId)
          .is("deleted_at", null)
          .order("name"),
        supabase.from("item_stock").select("item_id,qty").eq("company_id", companyId),
        supabase
          .from("stock_levels")
          .select("item_id,warehouse_id,qty")
          .eq("company_id", companyId),
      ]);
      for (const q of [items, warehouses, totals, levels]) if (q.error) throw q.error;
      return {
        items: items.data ?? [],
        warehouses: warehouses.data ?? [],
        totals: totals.data ?? [],
        levels: levels.data ?? [],
      };
    },
  });
}
export function useFinanceData(companyId: string, enabled: boolean) {
  return useQuery({
    queryKey: ["finance", companyId],
    enabled,
    queryFn: async () => {
      const [accounts, balances] = await Promise.all([
        supabase
          .from("accounts")
          .select("id,name,kind")
          .eq("company_id", companyId)
          .is("deleted_at", null)
          .order("name"),
        supabase.from("account_balances").select("account_id,balance").eq("company_id", companyId),
      ]);
      if (accounts.error) throw accounts.error;
      if (balances.error) throw balances.error;
      return { accounts: accounts.data ?? [], balances: balances.data ?? [] };
    },
  });
}
export function useOperationOptions(companyId: string, enabled: boolean) {
  return useQuery({
    queryKey: ["operation-options", companyId],
    enabled,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("operations")
        .select("id,type,occurred_at")
        .eq("company_id", companyId)
        .is("deleted_at", null)
        .order("occurred_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}
export type InventoryData = NonNullable<ReturnType<typeof useInventoryData>["data"]>;
export type FinanceData = NonNullable<ReturnType<typeof useFinanceData>["data"]>;
