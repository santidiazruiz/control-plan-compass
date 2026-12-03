export const OP_STATUSES = ["borrador", "registrada", "en_revision", "observada", "cerrada", "anulada"] as const;
export type OpStatus = (typeof OP_STATUSES)[number];

export const OP_STATUS_LABEL: Record<OpStatus, string> = {
  borrador: "Borrador",
  registrada: "Registrada",
  en_revision: "En revisión",
  observada: "Observada",
  cerrada: "Cerrada",
  anulada: "Anulada",
};

export const OP_STATUS_CLASS: Record<OpStatus, string> = {
  borrador: "bg-muted text-muted-foreground",
  registrada: "bg-primary/15 text-primary",
  en_revision: "bg-accent text-accent-foreground",
  observada: "bg-destructive/15 text-destructive",
  cerrada: "bg-secondary text-secondary-foreground border border-border",
  anulada: "bg-muted text-muted-foreground line-through",
};

const FINAL: OpStatus[] = ["cerrada", "anulada"];
const OPEN: OpStatus[] = ["borrador", "registrada", "en_revision", "observada"];

/** Estados a los que se puede pasar desde `current`. Cerrar, anular y reabrir requieren operations.approve. */
export function allowedStatuses(current: OpStatus, canApprove: boolean): OpStatus[] {
  if (FINAL.includes(current)) return canApprove ? OP_STATUSES.filter((s) => s !== current) : [];
  const base = OPEN.filter((s) => s !== current);
  return canApprove ? [...base, ...FINAL] : base;
}
