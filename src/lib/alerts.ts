import type { TablesInsert } from "@/integrations/supabase/types";

export const ALERT_STATUS = { nueva: "Nueva", vista: "Vista", resuelta: "Resuelta" } as const;
export const ALERT_SEVERITY = {
  baja: "Baja",
  media: "Media",
  alta: "Alta",
  critica: "Crítica",
} as const;
export type AlertSeverity = keyof typeof ALERT_SEVERITY;

export function manualAlertPayload(input: {
  companyId: string;
  title: string;
  detail: string;
  severity: string;
}): TablesInsert<"alerts"> {
  const title = input.title.trim();
  if (!title) throw new Error("El título es obligatorio");
  if (title.length > 200) throw new Error("El título no puede superar los 200 caracteres");
  if (!Object.hasOwn(ALERT_SEVERITY, input.severity)) throw new Error("Elegí una severidad válida");
  return {
    company_id: input.companyId,
    title,
    detail: input.detail.trim() || null,
    severity: input.severity,
    kind: "manual",
    status: "nueva",
  };
}
