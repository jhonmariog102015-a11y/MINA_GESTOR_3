import { Pickaxe, ScrollText } from "lucide-react";
import { cn } from "@/lib/cn";

/**
 * Una sola forma de mostrar títulos y minas en toda la app, en celular y computador:
 * - el TÍTULO es una ficha oscura (carbón y dorado) con un documento y la palabra "Título";
 * - la MINA lleva un pico delante del nombre, en dorado, sin ficha.
 * Así nunca se confunden aunque estén en la misma lista.
 */

export function IconoTitulo({ className }: { className?: string }) {
  return <ScrollText className={cn("size-3.5 shrink-0", className)} aria-hidden />;
}

export function IconoMina({ className }: { className?: string }) {
  return <Pickaxe className={cn("size-3.5 shrink-0 text-marca-fuerte", className)} aria-hidden />;
}

/** Ficha del título: "Título 867T". `pequena` para cuando acompaña a una mina suelta. */
export function EtiquetaTitulo({
  codigo,
  pequena = false,
  className,
}: {
  codigo: string | undefined;
  pequena?: boolean;
  className?: string;
}) {
  if (!codigo) return null;
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-md bg-carbon font-medium whitespace-nowrap text-marca-claro",
        pequena ? "px-1.5 py-px text-[11px]" : "px-2 py-0.5 text-xs",
        className,
      )}
    >
      <IconoTitulo className={pequena ? "size-3" : undefined} />
      <span>Título</span>{" "}
      <span className={cn("font-mono font-semibold text-white", pequena ? "text-[11px]" : "text-[13px]")}>{codigo}</span>
    </span>
  );
}

/** Fondo de la fila o banda que encabeza un título dentro de una lista o tabla. */
export const BANDA_TITULO = "bg-marca-suave";
/** Borde dorado a la izquierda de esa banda (en tablas, en la primera celda). */
export const BORDE_TITULO = "border-l-[3px] border-l-marca";

/** Cuadro grande para el encabezado de la página de un título o de una mina. */
export function SelloEncabezado({ de }: { de: "titulo" | "mina" }) {
  return de === "titulo" ? (
    <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-carbon text-marca-claro">
      <IconoTitulo className="size-5" />
    </span>
  ) : (
    <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-aviso-borde bg-marca-suave">
      <IconoMina className="size-5" />
    </span>
  );
}
