import { cn } from "@/lib/cn";

type Tono = "neutro" | "marca" | "acopio" | "peligro" | "info" | "exito";

/**
 * Cuatro tonos con significado y nada más: neutro (roles, relaciones, tipos), bien (verde), aviso (ámbar sobre crema)
 * y error (rojo óxido, solo para errores y riesgos). "info" se ve como neutro: un dato no es una alerta.
 */
const TONOS: Record<Tono, string> = {
  neutro: "border border-[#d9d2c3] bg-panel text-[#4a4540]",
  marca: "bg-marca-suave text-marca-fuerte",
  acopio: "bg-[#f3ead3] text-[#8a5a12]",
  peligro: "bg-[#f8e7e3] text-[#9b2c1f]",
  info: "border border-[#d9d2c3] bg-panel text-[#4a4540]",
  exito: "bg-[#e6f0e7] text-[#2f6b3a]",
};

export function Badge({ tono = "neutro", className, ...props }: React.HTMLAttributes<HTMLSpanElement> & { tono?: Tono }) {
  return (
    <span
      className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap", TONOS[tono], className)}
      {...props}
    />
  );
}
