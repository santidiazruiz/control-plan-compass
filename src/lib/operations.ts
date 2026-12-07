export const OP_STATUSES = [
  "borrador",
  "registrada",
  "en_revision",
  "observada",
  "cerrada",
  "anulada",
] as const;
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

/** An optional amount must be finite and non-negative; commas are decimal separators. */
export function parseOperationAmount(value: string): number | null {
  if (!value.trim()) return null;
  const amount = Number(value.trim().replace(",", "."));
  if (!Number.isFinite(amount) || amount < 0)
    throw new Error("El monto debe ser un número mayor o igual a 0");
  return amount;
}

export function operationDate(value: string): string {
  const date = new Date(value);
  if (!value || !Number.isFinite(date.getTime()))
    throw new Error("Ingresá una fecha y hora válidas");
  return date.toISOString();
}

/** Estados a los que se puede pasar desde `current`. Cerrar, anular y reabrir requieren operations.approve. */
export function allowedStatuses(current: OpStatus, canApprove: boolean): OpStatus[] {
  if (FINAL.includes(current)) return canApprove ? OP_STATUSES.filter((s) => s !== current) : [];
  const base = OPEN.filter((s) => s !== current);
  return canApprove ? [...base, ...FINAL] : base;
}
