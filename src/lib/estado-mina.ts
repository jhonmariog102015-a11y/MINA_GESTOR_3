// Estados de una mina y lo que permite cada uno. Es la única fuente de estas reglas: el servidor, las
// pantallas y los cálculos preguntan con permite(estado, …) en vez de comparar estados sueltos.

/** Color de la etiqueta del estado (los tonos de Badge). */
type Tono = "exito" | "acopio" | "neutro" | "peligro";

interface DefinicionEstado {
  etiqueta: string;
  tono: Tono;
  /** Se registra producción (y se espera todos los días hábiles). */
  produce: boolean;
  /** Se registran despachos: en mantenimiento o cierre se despacha lo que quedó en patio. */
  despacha: boolean;
  /** Se registran novedades de turno. */
  novedades: boolean;
  /** Entra en el resumen y margen por mina. */
  enMargen: boolean;
  /** Aviso en la ficha de la mina, para los estados que no son de operación normal. */
  aviso: { titulo: string; texto: string; grave: boolean } | null;
}

export const ESTADOS_MINA = {
  ACTIVA: { etiqueta: "Activa", tono: "exito", produce: true, despacha: true, novedades: true, enMargen: true, aviso: null },
  MANTENIMIENTO: {
    etiqueta: "Mantenimiento",
    tono: "acopio",
    produce: false,
    despacha: true,
    novedades: true,
    enMargen: true,
    aviso: {
      titulo: "Mina en mantenimiento.",
      texto: "No se registra producción mientras dure. Los despachos del carbón que quedó en patio sí se pueden registrar.",
      grave: false,
    },
  },
  CIERRE: {
    etiqueta: "Cierre",
    tono: "neutro",
    produce: false,
    despacha: true,
    novedades: true,
    enMargen: true,
    aviso: {
      titulo: "Mina en cierre.",
      texto: "No se registra producción. Se pueden registrar los despachos del carbón que quede en patio.",
      grave: false,
    },
  },
  ABANDONO: {
    etiqueta: "Abandono",
    tono: "peligro",
    produce: false,
    despacha: false,
    novedades: false,
    enMargen: false,
    aviso: {
      titulo: "Mina abandonada.",
      texto: "No se registran producción, despachos ni novedades. Los datos anteriores se conservan para consulta.",
      grave: true,
    },
  },
} as const satisfies Record<string, DefinicionEstado>;

/**
 * Activa: produce y despacha. Mantenimiento: sin producción por un tiempo; puede despachar lo que hay en patio.
 * Cierre: en proceso de cierre; sin producción, puede despachar lo que queda. Abandono: sin producción ni despachos.
 */
export type EstadoMina = keyof typeof ESTADOS_MINA;

export const ORDEN_ESTADOS_MINA = Object.keys(ESTADOS_MINA) as [EstadoMina, ...EstadoMina[]];

export type Operacion = "produce" | "despacha" | "novedades" | "enMargen";

/** ¿El estado permite esta operación? */
export const permite = (estado: EstadoMina, operacion: Operacion): boolean => ESTADOS_MINA[estado][operacion];

export const etiquetaEstadoMina = (estado: EstadoMina) => ESTADOS_MINA[estado].etiqueta;

/**
 * Estados de versiones anteriores, por si llegan de una base que no se convirtió (la conversión está en la
 * migración 20261201022847 de SQLite, que no pasa sola a MySQL).
 */
const ESTADOS_VIEJOS: Record<string, EstadoMina> = { PROYECTO: "ACTIVA", SUSPENDIDA: "MANTENIMIENTO", DEPOSITO: "MANTENIMIENTO" };

/** Lee el estado guardado en la base. Un valor desconocido es un error de datos, no algo que se tape. */
export function leerEstadoMina(valor: string): EstadoMina {
  if (valor in ESTADOS_MINA) return valor as EstadoMina;
  const nuevo = ESTADOS_VIEJOS[valor];
  if (nuevo) return nuevo;
  throw new Error(`Estado de mina desconocido en la base: "${valor}".`);
}
