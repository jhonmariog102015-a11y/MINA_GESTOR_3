import { textoFalta, type Falta } from "@/components/layout/campana-registro";
import { cn } from "@/lib/cn";

/**
 * Estado del registro de la mina, con texto y color: "Falta lun 7" (rojo), "Sin registro de hoy" (ámbar, desde la hora de cierre),
 * "Sin registro aún" (gris, antes del cierre: los turnos siguen abiertos) o "Al día" (verde).
 */
export function EstadoRegistro({ falta, anterior, hoyCuenta, activa }: { falta?: Falta; anterior: string; hoyCuenta: boolean; activa: boolean }) {
  // Mantenimiento, cierre o abandono: no se espera registro, y se dice (una línea vacía no deja saber si está al día).
  if (!activa) return <span className="mt-0.5 block text-[13px] text-tinta-suave">No lleva registro diario</span>;
  const tono = falta ? (falta.anterior ? "rojo" : hoyCuenta ? "ambar" : "neutro") : "ok";
  return (
    <span
      className={cn(
        "mt-0.5 flex items-center gap-1.5 text-[13px]",
        tono === "rojo" ? "font-semibold text-error" : tono === "ambar" ? "font-semibold text-aviso" : tono === "neutro" ? "text-tinta-suave" : "font-semibold text-bien",
      )}
    >
      <span aria-hidden className={cn("size-2 rounded-full", tono === "rojo" ? "bg-error" : tono === "ambar" ? "bg-aviso-punto" : tono === "neutro" ? "bg-stone-400" : "bg-bien")} />
      {falta ? textoFalta(falta, anterior, hoyCuenta) : "Al día"}
    </span>
  );
}

