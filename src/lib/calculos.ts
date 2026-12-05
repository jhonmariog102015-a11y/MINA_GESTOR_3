// Reglas de negocio puras (sin UI ni base de datos) para que sean fáciles de probar.

import { diaSemana, diasEntre, diasHabilesDelMes, enRango, finDeMes, rangoDePeriodo, sumarDias, type Rango } from "@/lib/fechas";
import type {
  AjusteMargen,
  Despacho,
  EstadoMina,
  EstadoTrabajador,
  MetaProduccion,
  PeriodoMeta,
  ProduccionTurno,
  TipoNovedad,
  Trabajador,
} from "@/lib/types";

/**
 * Estados que cuentan como "personal efectivo" para el rendimiento por hombre.
 * POR CONFIRMAR con el cliente: ¿solo bajo tierra, o bajo tierra + superficie?
 */
export const ESTADOS_EFECTIVOS: EstadoTrabajador[] = ["BAJO_TIERRA"];

export const ETIQUETA_ESTADO: Record<EstadoTrabajador, string> = {
  BAJO_TIERRA: "Bajo tierra",
  SUPERFICIE: "Superficie",
  INCAPACITADO: "Incapacitado",
  REUBICADO: "Reubicado",
  RETIRADO: "Retirado",
};

export const ORDEN_ESTADOS: EstadoTrabajador[] = [
  "BAJO_TIERRA",
  "SUPERFICIE",
  "INCAPACITADO",
  "REUBICADO",
  "RETIRADO",
];

// ── Estados de mina ───────────────────────────────────────────────────

export const ORDEN_ESTADOS_MINA: EstadoMina[] = ["ACTIVA", "MANTENIMIENTO", "CIERRE", "ABANDONO"];

export const ETIQUETA_ESTADO_MINA: Record<EstadoMina, string> = {
  ACTIVA: "Activa",
  MANTENIMIENTO: "Mantenimiento",
  CIERRE: "Cierre",
  ABANDONO: "Abandono",
};

/** Estados de mina en los que se registra producción (y se espera todos los días hábiles). */
export const ESTADOS_CON_PRODUCCION: EstadoMina[] = ["ACTIVA"];

/** Estados en los que se pueden registrar despachos: en mantenimiento o cierre se despacha lo que quedó en patio. */
export const ESTADOS_CON_DESPACHO: EstadoMina[] = ["ACTIVA", "MANTENIMIENTO", "CIERRE"];

// ── Novedades de turno ────────────────────────────────────────────────

export const ORDEN_TIPOS_NOVEDAD: TipoNovedad[] = ["SEGURIDAD", "VENTILACION", "EQUIPOS", "PERSONAL", "TERRENO", "OTRA"];

export const ETIQUETA_TIPO_NOVEDAD: Record<TipoNovedad, string> = {
  SEGURIDAD: "Seguridad o accidente",
  VENTILACION: "Gases y ventilación",
  EQUIPOS: "Equipos y maquinaria",
  PERSONAL: "Personal",
  TERRENO: "Terreno y sostenimiento",
  OTRA: "Otra",
};

/** Toneladas = coches × capacidad del coche. */
export function toneladas(coches: number, capacidadCocheTon: number): number {
  return coches * capacidadCocheTon;
}

export function filtrarPorMinasYRango<T extends { minaId: string; fecha: string }>(
  registros: T[],
  minaIds: Set<string>,
  rango: Rango,
): T[] {
  return registros.filter((r) => minaIds.has(r.minaId) && enRango(r.fecha, rango));
}

export interface TotalesProduccion {
  cochesCarbon: number;
  cochesPena: number;
  tonCarbon: number;
  tonPena: number;
  dias: number;
}

export function totalesProduccion(registros: ProduccionTurno[]): TotalesProduccion {
  const dias = new Set<string>();
  let cochesCarbon = 0, cochesPena = 0, tonCarbon = 0, tonPena = 0;
  for (const r of registros) {
    dias.add(r.fecha);
    cochesCarbon += r.cochesCarbon;
    cochesPena += r.cochesPena;
    tonCarbon += toneladas(r.cochesCarbon, r.capacidadCocheTon);
    tonPena += toneladas(r.cochesPena, r.capacidadCocheTon);
  }
  return { cochesCarbon, cochesPena, tonCarbon, tonPena, dias: dias.size };
}

export interface TotalesDespacho {
  viajes: number;
  toneladas: number;
  /** Promedio de cenizas ponderado por toneladas despachadas. */
  cenizasPct: number | null;
}

export function totalesDespacho(registros: Despacho[]): TotalesDespacho {
  let viajes = 0, ton = 0, ponderado = 0;
  for (const d of registros) {
    viajes += d.viajes;
    ton += d.toneladas;
    ponderado += d.cenizasPct * d.toneladas;
  }
  return { viajes, toneladas: ton, cenizasPct: ton > 0 ? ponderado / ton : null };
}

export function conteoPorEstado(trabajadores: Trabajador[]): Record<EstadoTrabajador, number> {
  const c: Record<EstadoTrabajador, number> = {
    BAJO_TIERRA: 0, SUPERFICIE: 0, INCAPACITADO: 0, REUBICADO: 0, RETIRADO: 0,
  };
  for (const t of trabajadores) c[t.estado]++;
  return c;
}

export function personalEfectivo(trabajadores: Trabajador[]): number {
  return trabajadores.filter((t) => ESTADOS_EFECTIVOS.includes(t.estado)).length;
}

/** Nómina activa = todos menos los retirados. */
export function nominaActiva(trabajadores: Trabajador[]): number {
  return trabajadores.filter((t) => t.estado !== "RETIRADO").length;
}

/**
 * Rendimiento por hombre = toneladas de carbón ÷ personal efectivo.
 * Para un período se promedia por día trabajado.
 */
export function rendimientoPorHombre(tonCarbon: number, personal: number, dias = 1): number | null {
  if (personal <= 0 || dias <= 0) return null;
  return tonCarbon / personal / dias;
}

export interface PuntoDiario {
  fecha: string;
  tonCarbon: number;
  tonPena: number;
  cochesCarbon: number;
  cochesPena: number;
}

export function serieDiaria(registros: ProduccionTurno[]): PuntoDiario[] {
  const porFecha = new Map<string, PuntoDiario>();
  for (const r of registros) {
    const p = porFecha.get(r.fecha) ?? { fecha: r.fecha, tonCarbon: 0, tonPena: 0, cochesCarbon: 0, cochesPena: 0 };
    p.tonCarbon += toneladas(r.cochesCarbon, r.capacidadCocheTon);
    p.tonPena += toneladas(r.cochesPena, r.capacidadCocheTon);
    p.cochesCarbon += r.cochesCarbon;
    p.cochesPena += r.cochesPena;
    porFecha.set(r.fecha, p);
  }
  return [...porFecha.values()].sort((a, b) => a.fecha.localeCompare(b.fecha));
}

// ── Meta de producción ────────────────────────────────────────────────

export const ETIQUETA_PERIODO_META: Record<PeriodoMeta, string> = {
  DIARIA: "diaria",
  QUINCENAL: "quincenal",
  MENSUAL: "mensual",
};

export interface AvanceMeta {
  periodo: PeriodoMeta;
  /** Toneladas de la meta en su periodo. */
  meta: number;
  /** Toneladas logradas (en la meta diaria: promedio por día trabajado del mes). */
  logrado: number;
  /** logrado ÷ meta, de 0 a 1 o más. */
  avance: number;
  /** Toneladas estimadas al cierre del periodo al ritmo actual (no aplica a la meta diaria). */
  proyeccion: number | null;
  rango: Rango;
  /** true cuando, al ritmo actual, no se alcanza la meta. */
  atrasada: boolean;
}

/**
 * Avance de una meta con los registros de su mina.
 * Mensual y quincenal: producción acumulada del periodo en curso y proyección al cierre.
 * Diaria: promedio diario del mes frente a la meta diaria.
 */
export function avanceMeta(meta: MetaProduccion, registros: ProduccionTurno[], hoy: string): AvanceMeta {
  const rango = rangoDePeriodo(meta.periodo === "QUINCENAL" ? "quincena" : "mes", hoy);
  const tot = totalesProduccion(registros.filter((r) => r.minaId === meta.minaId && enRango(r.fecha, rango)));

  if (meta.periodo === "DIARIA") {
    const promedio = tot.dias > 0 ? tot.tonCarbon / tot.dias : 0;
    const avance = meta.toneladas > 0 ? promedio / meta.toneladas : 0;
    return { periodo: "DIARIA", meta: meta.toneladas, logrado: promedio, avance, proyeccion: null, rango, atrasada: avance < 1 };
  }

  const [a, m, d] = hoy.split("-").map(Number);
  const finPeriodo = meta.periodo === "QUINCENAL" && d <= 15 ? `${hoy.slice(0, 8)}15` : finDeMes(a, m);
  const transcurridos = diasEntre(rango.desde, hoy);
  const totales = diasEntre(rango.desde, finPeriodo);
  const proyeccion = transcurridos > 0 ? (tot.tonCarbon / transcurridos) * totales : 0;
  return {
    periodo: meta.periodo,
    meta: meta.toneladas,
    logrado: tot.tonCarbon,
    avance: meta.toneladas > 0 ? tot.tonCarbon / meta.toneladas : 0,
    proyeccion,
    rango,
    atrasada: proyeccion < meta.toneladas,
  };
}

/** Lleva cualquier meta a su equivalente mensual para poder sumar minas con periodos distintos. */
export function metaMensualEquivalente(meta: MetaProduccion, anio: number, mes: number): number {
  if (meta.periodo === "MENSUAL") return meta.toneladas;
  if (meta.periodo === "QUINCENAL") return meta.toneladas * 2;
  return meta.toneladas * diasHabilesDelMes(anio, mes);
}

// ── Margen ────────────────────────────────────────────────────────────

export interface Margen {
  toneladasDespachadas: number;
  precioTonelada: number;
  /** Toneladas despachadas × precio por tonelada. */
  ingresos: number;
  /** null cuando la nómina del mes aún no se ha subido. */
  nomina: number | null;
  /** Suma de ajustes: positivos suman, negativos restan. */
  ajustes: number;
  /** Ingresos − nómina + ajustes. */
  margen: number | null;
  /** Margen ÷ ingresos. */
  margenPct: number | null;
}

export function calcularMargen(params: {
  toneladasDespachadas: number;
  precioTonelada: number;
  nomina: number | null;
  ajustes: Pick<AjusteMargen, "valor">[];
}): Margen {
  const ingresos = params.toneladasDespachadas * params.precioTonelada;
  const ajustes = params.ajustes.reduce((s, a) => s + a.valor, 0);
  const margen = params.nomina === null ? null : ingresos - params.nomina + ajustes;
  return {
    toneladasDespachadas: params.toneladasDespachadas,
    precioTonelada: params.precioTonelada,
    ingresos,
    nomina: params.nomina,
    ajustes,
    margen,
    margenPct: margen === null || ingresos === 0 ? null : (margen / ingresos) * 100,
  };
}

/** Margen sumado de varias minas. Solo cuenta las minas con nómina del mes, para no inflarlo. */
export interface MargenTotal {
  /** Ingresos de todas las minas. */
  ingresos: number;
  /** Ingresos, nómina y ajustes solo de las minas con nómina cargada. */
  ingresosConNomina: number;
  nomina: number | null;
  ajustes: number;
  /** null si ninguna mina tiene nómina. */
  margen: number | null;
  margenPct: number | null;
  /** Minas sin nómina del mes: su margen no entra en el total. */
  sinNomina: number;
}

export function sumarMargenes(margenes: Margen[]): MargenTotal {
  const con = margenes.filter((m) => m.nomina !== null);
  const ingresosConNomina = con.reduce((s, m) => s + m.ingresos, 0);
  const nomina = con.length ? con.reduce((s, m) => s + (m.nomina ?? 0), 0) : null;
  const ajustes = con.reduce((s, m) => s + m.ajustes, 0);
  const margen = nomina === null ? null : ingresosConNomina - nomina + ajustes;
  return {
    ingresos: margenes.reduce((s, m) => s + m.ingresos, 0),
    ingresosConNomina,
    nomina,
    ajustes,
    margen,
    margenPct: margen === null || ingresosConNomina === 0 ? null : (margen / ingresosConNomina) * 100,
    sinNomina: margenes.length - con.length,
  };
}

/**
 * Costo de mano de obra por tonelada = nómina del mes ÷ toneladas de carbón producidas en el mes.
 * null si falta la nómina o no hubo producción.
 */
export function manoDeObraPorTonelada(nomina: number | null, toneladasCarbon: number): number | null {
  return nomina === null || toneladasCarbon <= 0 ? null : nomina / toneladasCarbon;
}

// ── Regalías en pesos ─────────────────────────────────────────────────

/** Valor de la regalía = toneladas × precio base UPME del trimestre × tasa. null si falta el precio base. */
export function valorRegalia(toneladas: number, precioBase: number | null, tasa: number): number | null {
  return precioBase === null ? null : toneladas * precioBase * tasa;
}

export function trimestreDeMes(mes: number): 1 | 2 | 3 | 4 {
  return Math.ceil(mes / 3) as 1 | 2 | 3 | 4;
}

// ── Registro diario pendiente ─────────────────────────────────────────

/** Minas que deberían registrar producción y no tienen ningún turno en esa fecha. */
export function minasSinRegistro<M extends { id: string; estado: EstadoMina }>(
  minas: M[],
  produccion: Pick<ProduccionTurno, "minaId" | "fecha">[],
  fecha: string,
): M[] {
  const conRegistro = new Set(produccion.filter((p) => p.fecha === fecha).map((p) => p.minaId));
  return minas.filter((m) => ESTADOS_CON_PRODUCCION.includes(m.estado) && !conRegistro.has(m.id));
}

/** Último día hábil antes de `hoy` (las minas no registran los domingos: el lunes mira el sábado). */
export function diaHabilAnterior(hoy: string): string {
  const ayer = sumarDias(hoy, -1);
  return diaSemana(ayer) === 0 ? sumarDias(hoy, -2) : ayer;
}

// ── Plazos de requerimientos ──────────────────────────────────────────

export type SituacionPlazo = "VENCIDO" | "POR_VENCER" | "AL_DIA" | "SIN_PLAZO" | "CERRADO";

/** Situación del plazo de un requerimiento: "por vencer" son los próximos 15 días. */
export function situacionPlazo(
  r: { vence?: string; estado: "PENDIENTE" | "EN_CURSO" | "CUMPLIDO" | "POR_VERIFICAR" },
  hoy: string,
): SituacionPlazo {
  if (r.estado === "CUMPLIDO") return "CERRADO";
  if (!r.vence || r.estado === "POR_VERIFICAR") return "SIN_PLAZO";
  const dias = diasEntre(hoy, r.vence) - 1;
  if (dias < 0) return "VENCIDO";
  return dias <= 15 ? "POR_VENCER" : "AL_DIA";
}
