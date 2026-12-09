export function errMsg(e: unknown): string {
  const err = e as { code?: string; message?: string } | null;
  const msg = err?.message ?? "Ocurrió un error inesperado";
  if (err?.code === "42501" || /row-level security/i.test(msg)) {
    // Mensajes propios de la base (en español) se muestran tal cual
    if (err?.code === "42501" && !/row-level security|permission denied/i.test(msg)) return msg;
    return "No tenés permiso para realizar esta acción";
  }
  return msg;
}

export function fmtDate(v: string | null | undefined, withTime = false, timeZone?: string): string {
  if (!v) return "—";
  const d = new Date(v);
  return new Intl.DateTimeFormat("es-AR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
    ...(timeZone ? { timeZone } : {}),
  }).format(d);
}

export function fmtMoney(n: number, currency = "ARS"): string {
  return new Intl.NumberFormat("es-AR", { style: "currency", currency }).format(n);
}

export function safeRedirect(r: string | undefined): string {
  return r && r.startsWith("/") && !r.startsWith("//") ? r : "/app";
}
