// Modelo de dominio de Mina Gestor.
// Jerarquía: Título minero → Mina → { Producción, Despachos, Personal, Regalías }.

export type Rol = "SUPERADMIN" | "ADMIN" | "VISUALIZADOR" | "OPERADOR";

import type { EstadoMina } from "./estado-mina";
import type { TipoNovedad } from "./tipo-novedad";

// Los estados de mina y los tipos de novedad se definen con sus reglas en su propio módulo.
export type { EstadoMina, TipoNovedad };

/**
 * Clasificación de la mina según la concentración de gas metano (Decreto 1886 de 2015).
 * La categoría III obliga, entre otras cosas, a voladura en húmedo y monitoreo continuo de metano y oxígeno.
 */
export type CategoriaMetano = "I" | "II" | "III";

/**
 * Tipo de carbón para liquidar regalías. Son las tres categorías de consumo interno con que la UPME fija
 * cada trimestre el precio base de liquidación (por ejemplo, Resolución UPME 214 de 2026).
 */
export type TipoCarbon = "TERMICO" | "METALURGICO" | "ANTRACITA";

export type EstadoRequerimiento = "PENDIENTE" | "EN_CURSO" | "CUMPLIDO" | "POR_VERIFICAR";

/** Lo que exige la autoridad minera (ANM) en una visita de fiscalización o un auto. */
export interface RequerimientoANM {
  id: string;
  tituloId: string;
  /** Mina o bocamina a la que aplica; vacío si es para todo el título. */
  minaId?: string;
  /** Acto administrativo, por ejemplo "Auto GSC-ZC N.º 1269". */
  acto: string;
  fecha: string;
  descripcion: string;
  /** Norma que lo sustenta, si aplica. */
  norma?: string;
  /** Fecha límite para cumplir; vacío si no tiene plazo. */
  vence?: string;
  estado: EstadoRequerimiento;
  /** Enlace a la publicación de la ANM de donde se tomó. */
  fuente?: string;
}

/** Precio base de liquidación de regalías del carbón que fija la UPME cada trimestre ($/t). */
export interface PrecioBaseRegalia {
  anio: number;
  trimestre: 1 | 2 | 3 | 4;
  tipoCarbon: TipoCarbon;
  /** null mientras la UPME no lo publique. */
  precio: number | null;
  fuente: string;
  /** false si el valor sale de un proyecto de resolución y falta confirmarlo. */
  confirmado: boolean;
}

export interface Empresa {
  razonSocial: string;
  nombreCorto: string;
  nit: string;
  actividad: string;
  domicilio: string;
  representanteLegal: string;
  /** URL del logo (archivo en /public o elegido en el navegador). */
  logoUrl: string | null;
  /** Imagen de portada para el inicio de sesión. */
  portadaUrl: string | null;
}

export type EstadoTrabajador =
  | "BAJO_TIERRA"
  | "SUPERFICIE"
  | "INCAPACITADO"
  | "REUBICADO"
  | "RETIRADO";

export type EstadoRegalia = "DECLARADO" | "PENDIENTE";

/** Una entrada del historial de cambios de un registro. */
export interface CambioRegistro {
  revision: number;
  /** Fecha ISO YYYY-MM-DD. */
  fecha: string;
  usuario: string;
  descripcion: string;
}

/** Registros que llevan número de revisión: sube cada vez que alguien los corrige. */
export interface Revisable {
  revision: number;
  historial: CambioRegistro[];
}

export type PeriodoMeta = "DIARIA" | "QUINCENAL" | "MENSUAL";

export interface MetaProduccion {
  minaId: string;
  periodo: PeriodoMeta;
  /** Toneladas de carbón esperadas en el periodo. */
  toneladas: number;
}

export interface NominaMes extends Revisable {
  id: string;
  minaId: string;
  anio: number;
  mes: number;
  archivo: string;
  trabajadores: number;
  /** Costo total de la nómina del mes, en pesos. */
  totalPesos: number;
  cargadoPor: string;
  fechaCarga: string;
}

/** Ingreso (+) o costo (−) adicional que ajusta el margen de un mes. */
export interface AjusteMargen {
  id: string;
  minaId: string;
  anio: number;
  mes: number;
  concepto: string;
  valor: number;
}

export interface Titulo {
  id: string;
  /** Placa del título (en la base, la columna "codigo"). */
  codigo: string;
  nombre: string;
  municipio: string;
  /** Titular del contrato de concesión ante la ANM. */
  titular: string;
  /** Si la empresa es la titular o solo opera minas dentro del título. */
  relacion: "TITULAR" | "OPERADOR";
  /** Modalidad del título (contrato de concesión, licencia de explotación…); null si no se ha registrado. */
  modalidad: string | null;
}

export interface Mina {
  id: string;
  tituloId: string;
  nombre: string;
  estado: EstadoMina;
  /** Toneladas que carga un coche en esta mina. */
  capacidadCocheTon: number;
  /** Precio de venta por tonelada despachada, en pesos. Lo ajusta el administrador. */
  precioTonelada: number;
  /** null mientras no se conozca la clasificación de la mina. */
  categoriaMetano: CategoriaMetano | null;
  /** Tipo de carbón que explota la mina: define el precio base de sus regalías. */
  tipoCarbon: TipoCarbon;
  direccion: string;
  encargado: string;
}

export interface ProduccionTurno extends Revisable {
  id: string;
  minaId: string;
  /** Fecha ISO YYYY-MM-DD. */
  fecha: string;
  turno: 1 | 2 | 3;
  cochesCarbon: number;
  cochesPena: number;
  /** Capacidad del coche congelada el día del registro. */
  capacidadCocheTon: number;
  registradoPor: string;
  /** Lo que anotó el encargado; en un turno sin producción, el motivo. */
  observaciones: string | null;
}

export interface Despacho extends Revisable {
  id: string;
  minaId: string;
  fecha: string;
  viajes: number;
  toneladas: number;
  cenizasPct: number;
  destino: string;
  /** Placa del carro; null en despachos registrados antes de pedirla. */
  placa: string | null;
}

/** Novedad de un turno en una mina. Se registra aparte de la producción. */
export interface NovedadTurno {
  id: string;
  minaId: string;
  /** Fecha ISO YYYY-MM-DD. */
  fecha: string;
  turno: 1 | 2 | 3;
  tipo: TipoNovedad;
  descripcion: string;
  registradoPor: string;
}

export interface Trabajador {
  id: string;
  minaId: string;
  cedula: string;
  nombre: string;
  estado: EstadoTrabajador;
  fechaIngreso: string;
  /** Observaciones sobre el trabajador; null si no tiene. */
  observaciones: string | null;
}

export interface Regalia extends Revisable {
  id: string;
  minaId: string;
  anio: number;
  /** 1 a 12. */
  mes: number;
  toneladasDeclaradas: number;
  estado: EstadoRegalia;
  soporte?: string;
}

/** Usuario tal como lo ve la aplicación (nunca incluye la contraseña). */
export interface Usuario {
  id: string;
  nombre: string;
  email: string;
  rol: Rol;
  cargo: string;
  minaId: string | null;
  activo: boolean;
  /** Fecha ISO del último ingreso, o null si nunca ha entrado. */
  ultimoIngreso: string | null;
}

/** Usuario de la sesión actual. */
export type UsuarioSesion = Pick<Usuario, "id" | "nombre" | "email" | "rol" | "cargo" | "minaId">;

/** Todo lo que la aplicación carga del servidor para el usuario que inició sesión. */
export interface DatosApp {
  /** Fecha de hoy en Colombia (YYYY-MM-DD) según el servidor. */
  hoy: string;
  /**
   * Cuándo armó el servidor estos datos (milisegundos). La página arranca con esta hora como "actualizado"
   * para que el servidor y el navegador pinten lo mismo (la hora de la campana, por ejemplo).
   */
  generadoEn: number;
  /**
   * Primera fecha de producción y despachos cargada. Al entrar se cargan solo los últimos meses;
   * el histórico anterior se pide al servidor cuando alguien elige un período más largo.
   */
  cargadoDesde: string;
  empresa: Empresa;
  titulos: Titulo[];
  minas: Mina[];
  trabajadores: Trabajador[];
  produccion: ProduccionTurno[];
  despachos: Despacho[];
  novedades: NovedadTurno[];
  regalias: Regalia[];
  metas: MetaProduccion[];
  nominas: NominaMes[];
  ajustes: AjusteMargen[];
  requerimientos: RequerimientoANM[];
  preciosBase: PrecioBaseRegalia[];
  /** Solo para quien puede gestionar usuarios; vacío para los demás. */
  usuarios: Usuario[];
}
