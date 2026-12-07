import { Badge } from "@/components/ui/badge";
import { ESTADOS_MINA, type EstadoMina } from "@/lib/estado-mina";

export function EstadoMinaBadge({ estado }: { estado: EstadoMina }) {
  return <Badge tono={ESTADOS_MINA[estado].tono}>{ESTADOS_MINA[estado].etiqueta}</Badge>;
}
