import { OP_STATUS_CLASS, OP_STATUS_LABEL, type OpStatus } from "@/lib/operations";

export function StatusBadge({ status }: { status: string }) {
  const s = status as OpStatus;
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${OP_STATUS_CLASS[s] ?? ""}`}>{OP_STATUS_LABEL[s] ?? status}</span>;
}
