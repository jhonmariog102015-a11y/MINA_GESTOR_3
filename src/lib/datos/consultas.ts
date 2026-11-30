// Consultas sobre los datos cargados del servidor (cálculos en el navegador, sin volver a la base).

import {
  avanceMeta,
  calcularMargen,
  filtrarPorMinasYRango,
  metaMensualEquivalente,
  nominaActiva,
  personalEfectivo,
  rendimientoPorHombre,
  serieDiaria,
  totalesDespacho,
  totalesProduccion,
  type AvanceMeta,
  type Margen,
  type PuntoDiario,
  type TotalesDespacho,
  type TotalesProduccion,
} from "@/lib/calculos";
import { rangoDeMes, rangoDePeriodo, type Rango } from "@/lib/fechas";
import type { DatosApp } from "@/lib/types";

export interface Metricas {
  produccion: TotalesProduccion;
  despacho: TotalesDespacho;
  efectivo: number;
  nomina: number;
  /** Toneladas de carbón por persona efectiva y por día trabajado. */
  rendimiento: number | null;
  serie: PuntoDiario[];
}

export function metricas(datos: DatosApp, minaIds: string[], rango: Rango): Metricas {
  const ids = new Set(minaIds);
  const prod = filtrarPorMinasYRango(datos.produccion, ids, rango);
  const desp = filtrarPorMinasYRango(datos.despachos, ids, rango);
  const gente = datos.trabajadores.filter((t) => ids.has(t.minaId));
  const produccion = totalesProduccion(prod);
  const efectivo = personalEfectivo(gente);
  return {
    produccion,
    despacho: totalesDespacho(desp),
    efectivo,
    nomina: nominaActiva(gente),
    rendimiento: rendimientoPorHombre(produccion.tonCarbon, efectivo, produccion.dias),
    serie: serieDiaria(prod),
  };
}

export function idsDeMinas(minas: { id: string; tituloId: string }[], tituloId: string, minaId: string): string[] {
  if (minaId !== "todas") return [minaId];
  return minas.filter((m) => tituloId === "todos" || m.tituloId === tituloId).map((m) => m.id);
}

/** Avance de la meta de una mina en su propio periodo; null si la mina no tiene meta. */
export function avanceDeMina(datos: DatosApp, minaId: string): AvanceMeta | null {
  const meta = datos.metas.find((m) => m.minaId === minaId);
  return meta ? avanceMeta(meta, datos.produccion, datos.hoy) : null;
}

/** Meta del mes en curso sumada para varias minas (cada meta llevada a su equivalente mensual). */
export function metaDelMes(datos: DatosApp, minaIds: string[]) {
  const [anio, mes] = datos.hoy.split("-").map(Number);
  const ids = new Set(minaIds);
  const metas = datos.metas.filter((m) => ids.has(m.minaId));
  if (metas.length === 0) return null;
  const meta = metas.reduce((s, m) => s + metaMensualEquivalente(m, anio, mes), 0);
  const rango = rangoDePeriodo("mes", datos.hoy);
  const logrado = totalesProduccion(
    filtrarPorMinasYRango(datos.produccion, new Set(metas.map((m) => m.minaId)), rango),
  ).tonCarbon;
  return { meta, logrado, avance: meta > 0 ? logrado / meta : 0, minasConMeta: metas.length };
}

/** Margen de una mina en un mes: ingresos por despachos − nómina + ajustes. */
export function margenDeMina(datos: DatosApp, minaId: string, anio: number, mes: number): Margen {
  const mina = datos.minas.find((m) => m.id === minaId)!;
  const despachos = filtrarPorMinasYRango(datos.despachos, new Set([minaId]), rangoDeMes(anio, mes));
  const nomina = datos.nominas.find((n) => n.minaId === minaId && n.anio === anio && n.mes === mes);
  return calcularMargen({
    toneladasDespachadas: totalesDespacho(despachos).toneladas,
    precioTonelada: mina.precioTonelada,
    nomina: nomina?.totalPesos ?? null,
    ajustes: datos.ajustes.filter((a) => a.minaId === minaId && a.anio === anio && a.mes === mes),
  });
}
