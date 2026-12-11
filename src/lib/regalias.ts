import type { TipoCarbon } from "@/lib/types";
import { mesCorto } from "@/lib/fechas";

export const ORDEN_TIPOS_CARBON: TipoCarbon[] = ["TERMICO", "METALURGICO", "ANTRACITA"];

/** Lee el tipo de carbón guardado en la base; un valor desconocido es un error de datos. */
export function leerTipoCarbon(valor: string): TipoCarbon {
  if ((ORDEN_TIPOS_CARBON as string[]).includes(valor)) return valor as TipoCarbon;
  throw new Error(`Tipo de carbón desconocido en la base: "${valor}".`);
}

export const ETIQUETA_TIPO_CARBON: Record<TipoCarbon, string> = {
  TERMICO: "Térmico",
  METALURGICO: "Metalúrgico (coquizable)",
  ANTRACITA: "Antracita",
};

/** Etiqueta corta (selectores estrechos) y la forma que va dentro de una frase ("carbón térmico"). */
export const ETIQUETA_CORTA_TIPO_CARBON: Record<TipoCarbon, string> = { TERMICO: "Térmico", METALURGICO: "Metalúrgico", ANTRACITA: "Antracita" };
export const TIPO_CARBON_EN_FRASE: Record<TipoCarbon, string> = { TERMICO: "térmico", METALURGICO: "metalúrgico (coquizable)", ANTRACITA: "antracita" };

/** Precio base de liquidación ($/t) de un trimestre y tipo de carbón; null si la UPME aún no lo publica o no está cargado. */
export function precioBaseDe(
  precios: { anio: number; trimestre: number; tipoCarbon: TipoCarbon; precio: number | null }[],
  anio: number,
  trimestre: number,
  tipo: TipoCarbon,
): number | null {
  return precios.find((p) => p.anio === anio && p.trimestre === trimestre && p.tipoCarbon === tipo)?.precio ?? null;
}

/** "1.er trimestre", "2.º trimestre": como se escriben los trimestres en los formularios. */
export function nombreTrimestre(t: 1 | 2 | 3 | 4): string {
  return `${t}.${t === 1 || t === 3 ? "er" : "º"} trimestre`;
}

/** "Ajustado por Ana el 2026-12-11" → "Ajustado por Ana el 11 dic 2026": las fechas guardadas en la fuente se leen como fecha. */
export function textoFuente(fuente: string): string {
  return fuente.replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, (_, a: string, m: string, d: string) => {
    const mes = Number(m) >= 1 && Number(m) <= 12 ? mesCorto(Number(m)) : null;
    return mes ? `${Number(d)} ${mes} ${a}` : `${a}-${m}-${d}`;
  });
}
