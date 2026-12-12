// Utilidades de fechas sobre cadenas ISO (YYYY-MM-DD), sin zonas horarias.

/** Fecha de hoy en Colombia (YYYY-MM-DD), sin importar la zona horaria del servidor. */
export function hoyEnColombia(ahora: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Bogota",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(ahora);
}

/** Hora del día en Colombia (0 a 23) de un instante en milisegundos. */
export function horaEnColombia(ms: number): number {
  return Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/Bogota", hour: "numeric", hourCycle: "h23" }).format(ms));
}

const DIA_MS = 86_400_000;

export function aDia(fecha: string): number {
  const [a, m, d] = fecha.split("-").map(Number);
  return Date.UTC(a, m - 1, d) / DIA_MS;
}

export function deDia(dia: number): string {
  return new Date(dia * DIA_MS).toISOString().slice(0, 10);
}

export function sumarDias(fecha: string, dias: number): string {
  return deDia(aDia(fecha) + dias);
}

/** Nombre del día de la semana, del domingo (0) al sábado (6). */
export const NOMBRES_DIA = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"] as const;

export function diaSemana(fecha: string): number {
  return new Date(aDia(fecha) * DIA_MS).getUTCDay();
}

export function rangoFechas(desde: string, hasta: string): string[] {
  const out: string[] = [];
  for (let d = aDia(desde); d <= aDia(hasta); d++) out.push(deDia(d));
  return out;
}

export function finDeMes(anio: number, mes: number): string {
  return deDia(Date.UTC(anio, mes, 0) / DIA_MS);
}

const MESES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];
const MESES_CORTOS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

export function nombreMes(mes: number): string {
  return MESES[mes - 1];
}

export function mesCorto(mes: number): string {
  return MESES_CORTOS[mes - 1];
}

/** "22 nov" */
export function fechaCorta(fecha: string): string {
  const [, m, d] = fecha.split("-").map(Number);
  return `${d} ${mesCorto(m)}`;
}

/** "22 de noviembre de 2026" */
export function fechaLarga(fecha: string): string {
  const [a, m, d] = fecha.split("-").map(Number);
  return `${d} de ${nombreMes(m)} de ${a}`;
}

export type Periodo =
  | "quincena"
  | "quincena-anterior"
  | "mes"
  | "mes-anterior"
  | "90-dias"
  | "todo";

export const PERIODOS: { valor: Periodo; etiqueta: string }[] = [
  { valor: "quincena", etiqueta: "Quincena actual" },
  { valor: "quincena-anterior", etiqueta: "Quincena anterior" },
  { valor: "mes", etiqueta: "Este mes" },
  { valor: "mes-anterior", etiqueta: "Mes anterior" },
  { valor: "90-dias", etiqueta: "Últimos 90 días" },
  { valor: "todo", etiqueta: "Todo el histórico" },
];

/** Los valores válidos de período (para leerlos de la dirección de la página). */
export const VALORES_PERIODO: readonly Periodo[] = PERIODOS.map((p) => p.valor);

export interface Rango {
  desde: string;
  hasta: string;
}

/** Calcula el rango de fechas de un período tomando como referencia `hoy`. */
export function rangoDePeriodo(periodo: Periodo, hoy: string): Rango {
  const [a, m, d] = hoy.split("-").map(Number);
  const mm = String(m).padStart(2, "0");
  switch (periodo) {
    case "quincena":
      return d <= 15
        ? { desde: `${a}-${mm}-01`, hasta: hoy }
        : { desde: `${a}-${mm}-16`, hasta: hoy };
    case "quincena-anterior": {
      if (d > 15) return { desde: `${a}-${mm}-01`, hasta: `${a}-${mm}-15` };
      const pa = m === 1 ? a - 1 : a;
      const pm = m === 1 ? 12 : m - 1;
      const pmm = String(pm).padStart(2, "0");
      return { desde: `${pa}-${pmm}-16`, hasta: finDeMes(pa, pm) };
    }
    case "mes":
      return { desde: `${a}-${mm}-01`, hasta: hoy };
    case "mes-anterior": {
      const pa = m === 1 ? a - 1 : a;
      const pm = m === 1 ? 12 : m - 1;
      return { desde: `${pa}-${String(pm).padStart(2, "0")}-01`, hasta: finDeMes(pa, pm) };
    }
    case "90-dias":
      return { desde: sumarDias(hoy, -89), hasta: hoy };
    case "todo":
      return { desde: INICIO_HISTORICO, hasta: hoy };
  }
}

export function enRango(fecha: string, r: Rango): boolean {
  return fecha >= r.desde && fecha <= r.hasta;
}

/** Días calendario entre dos fechas, ambas incluidas. */
export function diasEntre(desde: string, hasta: string): number {
  return aDia(hasta) - aDia(desde) + 1;
}

/** Días hábiles del mes (lunes a sábado; las minas no registran los domingos). */
export function diasHabilesDelMes(anio: number, mes: number): number {
  const desde = `${anio}-${String(mes).padStart(2, "0")}-01`;
  return rangoFechas(desde, finDeMes(anio, mes)).filter((f) => diaSemana(f) !== 0).length;
}

/** Rango completo del mes. */
export function rangoDeMes(anio: number, mes: number): Rango {
  return { desde: `${anio}-${String(mes).padStart(2, "0")}-01`, hasta: finDeMes(anio, mes) };
}

export interface AnioMes {
  anio: number;
  mes: number;
}

/** Los últimos `n` meses (incluido el actual), del más reciente al más antiguo. */
export function mesesRecientes(hoy: string, n = 6): AnioMes[] {
  const [a, m] = hoy.split("-").map(Number);
  return Array.from({ length: n }, (_, i) => {
    const total = a * 12 + (m - 1) - i;
    return { anio: Math.floor(total / 12), mes: (total % 12) + 1 };
  });
}

/** Primera fecha del histórico completo ("Todo el histórico"). */
export const INICIO_HISTORICO = "2000-01-01";

/** Meses de producción y despachos que se cargan al entrar (incluido el actual): cubren todos los períodos salvo el histórico. */
export const MESES_CARGA_INICIAL = 6;

/** Día 1 del mes más antiguo de la carga inicial. */
export function inicioCargaInicial(hoy: string, meses = MESES_CARGA_INICIAL): string {
  const { anio, mes } = mesesRecientes(hoy, meses)[meses - 1];
  return `${anio}-${String(mes).padStart(2, "0")}-01`;
}

/** El mes anterior al de `hoy`: el último mes cerrado. */
export function mesAnterior(hoy: string): AnioMes {
  return mesesRecientes(hoy, 2)[1];
}

const DIAS_CORTOS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];

/** "mar 8 dic": la fecha de una fila de tabla, con el día de la semana (un domingo sin registro se entiende solo). */
export function fechaConDia(fecha: string): string {
  return `${DIAS_CORTOS[diaSemana(fecha)]} ${fechaCorta(fecha)}`;
}

/** "hoy, 7:47 a. m.", "ayer, 9:35 p. m." o "9 dic, 9:35 p. m.": cuándo pasó algo, en la hora de Colombia. */
export function momentoCorto(iso: string, hoy: string): string {
  const d = new Date(iso);
  const dia = hoyEnColombia(d);
  const hora = d.toLocaleTimeString("es-CO", { hour: "numeric", minute: "2-digit", timeZone: "America/Bogota" });
  const cuando = dia === hoy ? "hoy" : dia === sumarDias(hoy, -1) ? "ayer" : `${fechaCorta(dia)}${dia.slice(0, 4) === hoy.slice(0, 4) ? "" : ` ${dia.slice(0, 4)}`}`;
  return `${cuando}, ${hora}`;
}

/** "Hoy · jueves 10 dic", "Ayer · miércoles 9 dic" o "lunes 7 dic": encabezado de un grupo de filas por día. */
export function encabezadoDia(dia: string, hoy: string): string {
  const largo = `${["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"][diaSemana(dia)]} ${fechaCorta(dia)}`;
  return dia === hoy ? `Hoy · ${largo}` : dia === sumarDias(hoy, -1) ? `Ayer · ${largo}` : largo;
}
