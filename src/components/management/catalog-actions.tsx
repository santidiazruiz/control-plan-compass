import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useCompany, usePermission } from "@/lib/company";
import { errMsg } from "@/lib/format";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";
import type { CatalogType } from "./catalog-dialog";
export function CatalogActions({
  type,
  id,
  name,
  onEdit,
}: {
  type: CatalogType;
  id: string;
  name: string;
  onEdit: () => void;
}) {
  const module = type === "accounts" ? "finance" : "inventory";
  const canEdit = usePermission(module, "edit"),
    canDelete = usePermission(module, "delete");
  const { company } = useCompany();
  const qc = useQueryClient();
  const [confirm, setConfirm] = useState(false),
    [busy, setBusy] = useState(false);
  async function remove() {
    if (busy) return;
    setBusy(true);
    try {
      const { error } = await supabase
        .from(type)
        .update({ deleted_at: new Date().toISOString() })
        .eq("company_id", company.id)
        .eq("id", id)
        .is("deleted_at", null)
        .select("id")
        .single();
      if (error) throw error;
      await qc.invalidateQueries({ queryKey: [module, company.id] });
      toast.success("Registro dado de baja");
      setConfirm(false);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="flex justify-end gap-1">
      {canEdit && (
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Editar ${name}`}
          title="Editar"
          onClick={onEdit}
        >
          <Pencil className="h-4 w-4" />
        </Button>
      )}
      {canDelete && (
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Dar de baja ${name}`}
          title="Dar de baja"
          onClick={() => setConfirm(true)}
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      )}
      <AlertDialog open={confirm} onOpenChange={(o) => !busy && setConfirm(o)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Dar de baja a {name}?</AlertDialogTitle>
            <AlertDialogDescription>
              Se conservarán los movimientos registrados y su historial.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              disabled={busy}
              onClick={(e) => {
                e.preventDefault();
                void remove();
              }}
            >
              {busy ? "Guardando…" : "Dar de baja"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
