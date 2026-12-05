import type { TipoCarbon } from "@/lib/types";

/**
 * Regalía del carbón: 5 % del valor de la producción en boca de mina para explotaciones de menos de
 * 3 millones de toneladas al año (Ley 756 de 2002, art. 16; 10 % si es mayor).
 */
export const TASA_REGALIA_CARBON = 0.05;

export const ORDEN_TIPOS_CARBON: TipoCarbon[] = ["TERMICO", "METALURGICO", "ANTRACITA"];

export const ETIQUETA_TIPO_CARBON: Record<TipoCarbon, string> = {
  TERMICO: "Térmico",
  METALURGICO: "Metalúrgico (coquizable)",
  ANTRACITA: "Antracita",
};

/** Precio base de liquidación ($/t) de un trimestre y tipo de carbón; null si la UPME aún no lo publica o no está cargado. */
export function precioBaseDe(
  precios: { anio: number; trimestre: number; tipoCarbon: TipoCarbon; precio: number | null }[],
  anio: number,
  trimestre: number,
  tipo: TipoCarbon,
): number | null {
  return precios.find((p) => p.anio === anio && p.trimestre === trimestre && p.tipoCarbon === tipo)?.precio ?? null;
}
