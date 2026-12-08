import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";
export const NONE = "__none";
export const ALL = "__all";
export function TextField({
  label,
  value,
  onChange,
  required = false,
  maxLength,
  decimal = false,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  required?: boolean;
  maxLength?: number;
  decimal?: boolean;
}) {
  return (
    <div className="space-y-1.5">
      <Label>
        {label}
        <Input
          aria-label={label}
          className="mt-1.5"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          required={required}
          {...(maxLength ? { maxLength } : {})}
          {...(decimal ? { inputMode: "decimal" } : {})}
        />
      </Label>
    </div>
  );
}
export function PickField({
  label,
  value,
  onChange,
  options,
  empty,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { id: string; name: string }[];
  empty?: string;
}) {
  return (
    <div className="min-w-0 space-y-1.5">
      <Label>{label}</Label>
      <Select value={value || NONE} onValueChange={onChange}>
        <SelectTrigger aria-label={label} className="w-full">
          <SelectValue placeholder="Elegí una opción" />
        </SelectTrigger>
        <SelectContent>
          {empty && <SelectItem value={NONE}>{empty}</SelectItem>}
          {options.map((o) => (
            <SelectItem key={o.id} value={o.id}>
              {o.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
export function Pager({
  page,
  total,
  onChange,
  busy,
}: {
  page: number;
  total: number;
  onChange: (p: number) => void;
  busy: boolean;
}) {
  const pages = Math.max(1, Math.ceil(total / 20));
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
      <span>
        {total} movimientos · página {page + 1} de {pages}
      </span>
      <div className="flex gap-2">
        <Button
          variant="outline"
          size="icon"
          aria-label="Página anterior"
          disabled={busy || page === 0}
          onClick={() => onChange(page - 1)}
        >
          <ChevronLeft />
        </Button>
        <Button
          variant="outline"
          size="icon"
          aria-label="Página siguiente"
          disabled={busy || page + 1 >= pages}
          onClick={() => onChange(page + 1)}
        >
          <ChevronRight />
        </Button>
      </div>
    </div>
  );
}
