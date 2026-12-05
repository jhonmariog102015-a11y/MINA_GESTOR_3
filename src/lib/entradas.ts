// Formas de los datos que la interfaz envía a las acciones del servidor.
// El servidor las vuelve a validar con zod: estos tipos ayudan al editor, no reemplazan la validación.

import type { CategoriaMetano, EstadoMina, EstadoTrabajador, PeriodoMeta, Rol, TipoCarbon, TipoNovedad } from "@/lib/types";

export interface EntradaProduccion {
  minaId: string;
  fecha: string;
  turno: 1 | 2 | 3;
  cochesCarbon: number;
  cochesPena: number;
  observaciones?: string;
  /** Clave del envío (la pone el celular): un reenvío con la misma clave no crea un registro nuevo. */
  clave?: string;
}

export interface EntradaDespacho {
  minaId: string;
  fecha: string;
  viajes: number;
  toneladas: number;
  cenizasPct: number;
  destino: string;
  placa?: string;
  /** Clave del envío (la pone el celular): un reenvío con la misma clave no crea un registro nuevo. */
  clave?: string;
}

export interface EntradaNovedad {
  minaId: string;
  fecha: string;
  turno: 1 | 2 | 3;
  tipo: TipoNovedad;
  descripcion: string;
  /** Clave del envío (la pone el celular): un reenvío con la misma clave no crea un registro nuevo. */
  clave?: string;
}

export interface EntradaMeta {
  minaId: string;
  periodo: PeriodoMeta;
  toneladas: number;
}

export interface EntradaNomina {
  minaId: string;
  anio: number;
  mes: number;
  archivo: string;
  trabajadores: number;
  totalPesos: number;
}

export interface EntradaAjuste {
  minaId: string;
  anio: number;
  mes: number;
  concepto: string;
  valor: number;
}

export interface EntradaRequerimiento {
  tituloId: string;
  minaId?: string;
  acto: string;
  fecha: string;
  descripcion: string;
  norma?: string;
  vence?: string;
}

export interface EntradaTitulo {
  /** Placa del título. */
  codigo: string;
  modalidad: string;
  municipio: string;
  titular: string;
  relacion: "TITULAR" | "OPERADOR";
}

export interface EntradaMina {
  nombre: string;
  estado: EstadoMina;
  capacidadCocheTon: number;
  direccion: string;
  categoriaMetano: CategoriaMetano | null;
  tipoCarbon: TipoCarbon;
}

export interface EntradaTrabajador {
  minaId: string;
  nombre: string;
  cedula: string;
  fechaIngreso: string;
  estado: EstadoTrabajador;
  observaciones?: string;
}

export interface EntradaUsuario {
  nombre: string;
  email: string;
  rol: Rol;
  cargo: string;
  minaId?: string;
  password: string;
}
