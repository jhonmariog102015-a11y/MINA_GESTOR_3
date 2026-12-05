// Tipos de novedad de turno: etiqueta y color. Única fuente para el formulario, la ficha de la mina y el servidor.

export const TIPOS_NOVEDAD = {
  SEGURIDAD: { etiqueta: "Seguridad o accidente", tono: "peligro" },
  VENTILACION: { etiqueta: "Gases y ventilación", tono: "peligro" },
  EQUIPOS: { etiqueta: "Equipos y maquinaria", tono: "acopio" },
  PERSONAL: { etiqueta: "Personal", tono: "info" },
  TERRENO: { etiqueta: "Terreno y sostenimiento", tono: "acopio" },
  OTRA: { etiqueta: "Otra", tono: "neutro" },
} as const satisfies Record<string, { etiqueta: string; tono: "peligro" | "acopio" | "info" | "neutro" }>;

export type TipoNovedad = keyof typeof TIPOS_NOVEDAD;

export const ORDEN_TIPOS_NOVEDAD = Object.keys(TIPOS_NOVEDAD) as [TipoNovedad, ...TipoNovedad[]];

export const etiquetaTipoNovedad = (tipo: TipoNovedad) => TIPOS_NOVEDAD[tipo].etiqueta;

/** Lee el tipo guardado en la base; un valor desconocido es un error de datos. */
export function leerTipoNovedad(valor: string): TipoNovedad {
  if (valor in TIPOS_NOVEDAD) return valor as TipoNovedad;
  throw new Error(`Tipo de novedad desconocido en la base: "${valor}".`);
}
