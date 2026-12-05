import { Badge } from "@/components/ui/badge";
import { ETIQUETA_ESTADO_MINA } from "@/lib/calculos";
import type { EstadoMina } from "@/lib/types";

const TONO = { ACTIVA: "exito", MANTENIMIENTO: "acopio", CIERRE: "neutro", ABANDONO: "peligro" } as const;

export function EstadoMinaBadge({ estado }: { estado: EstadoMina }) {
  return <Badge tono={TONO[estado]}>{ETIQUETA_ESTADO_MINA[estado]}</Badge>;
}
