import { lowStock } from "@/lib/movements";

export const OPERATION_STATUS = {
  borrador: "Borrador",
  registrada: "Registrada",
  en_revision: "En revisión",
  observada: "Observada",
  cerrada: "Cerrada",
  anulada: "Anulada",
} as const;

export type Period = { from: string; to: string };

type Dated = { occurred_at: string };

export function dateKey(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

function validDateKey(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const year = Number(value.slice(0, 4)),
    month = Number(value.slice(5, 7)),
    day = Number(value.slice(8, 10));
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

export function addDays(value: string, days: number): string {
  if (!validDateKey(value)) throw new Error("Ingresá una fecha válida");
  const year = Number(value.slice(0, 4)),
    month = Number(value.slice(5, 7)),
    day = Number(value.slice(8, 10));
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return date.toISOString().slice(0, 10);
}

function zoneOffset(instant: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(instant);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value);
  const asUtc = Date.UTC(
    get("year"),
    get("month") - 1,
    get("day"),
    get("hour"),
    get("minute"),
    get("second"),
  );
  return asUtc - Math.floor(instant.getTime() / 1000) * 1000;
}

function zonedStart(value: string, timeZone: string): Date {
  const year = Number(value.slice(0, 4)),
    month = Number(value.slice(5, 7)),
    day = Number(value.slice(8, 10));
  const target = Date.UTC(year, month - 1, day);
  let instant = new Date(target);
  for (let i = 0; i < 2; i += 1) {
    instant = new Date(target - zoneOffset(instant, timeZone));
  }
  return instant;
}

export function defaultPeriod(now: Date, timeZone: string): Period {
  const to = dateKey(now, timeZone);
  return { from: addDays(to, -29), to };
}

export function periodBounds(period: Period, timeZone: string) {
  if (!validDateKey(period.from) || !validDateKey(period.to))
    throw new Error("Ingresá fechas válidas");
  if (period.from > period.to)
    throw new Error("La fecha desde no puede ser posterior a la fecha hasta");
  return {
    start: zonedStart(period.from, timeZone).toISOString(),
    end: zonedStart(addDays(period.to, 1), timeZone).toISOString(),
  };
}

export function inPeriod<T extends Dated>(rows: T[], period: Period, timeZone: string): T[] {
  const { start, end } = periodBounds(period, timeZone);
  return rows.filter((row) => row.occurred_at >= start && row.occurred_at < end);
}

export function operationsByStatus(rows: { status: string }[]) {
  return Object.entries(OPERATION_STATUS).map(([status, label]) => ({
    status,
    label,
    count: rows.filter((row) => row.status === status).length,
  }));
}

export function financeByAccount(
  rows: { account_id: string; kind: string; amount: number }[],
  accounts: { id: string; name: string }[],
) {
  const ids = [
    ...new Set([...accounts.map((account) => account.id), ...rows.map((row) => row.account_id)]),
  ];
  return ids.map((id) => {
    const own = rows.filter((row) => row.account_id === id);
    return {
      id,
      name: accounts.find((account) => account.id === id)?.name ?? "Cuenta dada de baja",
      ingresos: own
        .filter((row) => row.kind === "ingreso")
        .reduce((sum, row) => sum + Number(row.amount), 0),
      egresos: own
        .filter((row) => row.kind === "egreso")
        .reduce((sum, row) => sum + Number(row.amount), 0),
    };
  });
}

export function lowStockProducts<T extends { qty: number | null; min_stock: number | null }>(
  rows: T[],
): T[] {
  return rows.filter((row) => lowStock(Number(row.qty), Number(row.min_stock)));
}

export function toCsv(rows: (string | number | null)[][]): string {
  const cell = (value: string | number | null) => {
    const raw = value === null ? "" : String(value);
    const text = typeof value === "string" && /^[\s]*[=+@-]/.test(raw) ? `'${raw}` : raw;
    return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  return `\uFEFF${rows.map((row) => row.map(cell).join(",")).join("\r\n")}`;
}

// Read complete datasets in stable batches rather than silently hitting the API row limit.
export async function readAllRows<T>(
  readPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
): Promise<T[]> {
  const result: T[] = [];
  const size = 500;
  for (let offset = 0; ; offset += size) {
    const { data, error } = await readPage(offset, offset + size - 1);
    if (error) throw error;
    result.push(...(data ?? []));
    if (!data || data.length < size) return result;
  }
}
