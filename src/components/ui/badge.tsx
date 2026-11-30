import { cn } from "@/lib/cn";

type Tono = "neutro" | "marca" | "acopio" | "peligro" | "info" | "exito";

const TONOS: Record<Tono, string> = {
  neutro: "bg-stone-100 text-stone-700",
  marca: "bg-marca-suave text-marca-fuerte",
  acopio: "bg-acopio-suave text-amber-800",
  peligro: "bg-rose-50 text-rose-700",
  info: "bg-sky-50 text-sky-700",
  exito: "bg-emerald-50 text-emerald-700",
};

export function Badge({ tono = "neutro", className, ...props }: React.HTMLAttributes<HTMLSpanElement> & { tono?: Tono }) {
  return (
    <span
      className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap", TONOS[tono], className)}
      {...props}
    />
  );
}
