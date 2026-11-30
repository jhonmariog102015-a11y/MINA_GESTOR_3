import { Badge } from "@/components/ui/badge";
import type { EstadoMina } from "@/lib/types";

const ETIQUETA: Record<EstadoMina, string> = {
  ACTIVA: "Activa",
  PROYECTO: "Proyecto",
  DEPOSITO: "Depósito",
  SUSPENDIDA: "Suspendida",
};

const TONO = { ACTIVA: "exito", PROYECTO: "info", DEPOSITO: "neutro", SUSPENDIDA: "peligro" } as const;

export function EstadoMinaBadge({ estado }: { estado: EstadoMina }) {
  return <Badge tono={TONO[estado]}>{ETIQUETA[estado]}</Badge>;
}
