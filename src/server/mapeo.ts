import "server-only";
// Convierte las filas de la base de datos en los tipos que usa la interfaz.
// La base guarda los estados como texto; aquí se les da su tipo (ya validados al escribir).
// Estado de mina, tipo de carbón y tipo de novedad se leen con su lector: cambian con el negocio y una base
// vieja puede traer valores que ya no existen (el estado viejo se traduce; uno desconocido es un error).

import { leerEstadoMina } from "@/lib/estado-mina";
import { leerTipoCarbon } from "@/lib/regalias";
import { leerTipoNovedad } from "@/lib/tipo-novedad";
import type * as BD from "@/generated/prisma/client";
import type {
  CambioRegistro,
  CategoriaMetano,
  Despacho,
  Empresa,
  EstadoRegalia,
  EstadoRequerimiento,
  EstadoTrabajador,
  Mina,
  MetaProduccion,
  NominaMes,
  NovedadTurno,
  PeriodoMeta,
  PrecioBaseRegalia,
  ProduccionTurno,
  Regalia,
  RequerimientoANM,
  Rol,
  Titulo,
  Trabajador,
  Usuario,
} from "@/lib/types";

export type EntidadRevisable = "PRODUCCION" | "DESPACHO" | "REGALIA" | "NOMINA";
export type HistorialPorRegistro = Map<string, CambioRegistro[]>;

export const claveHistorial = (entidad: EntidadRevisable, id: string) => `${entidad}:${id}`;

export function agruparHistorial(filas: BD.CambioRegistro[]): HistorialPorRegistro {
  const mapa: HistorialPorRegistro = new Map();
  for (const f of filas) {
    const clave = claveHistorial(f.entidad as EntidadRevisable, f.registroId);
    const lista = mapa.get(clave) ?? [];
    lista.push({ revision: f.revision, fecha: f.fecha, usuario: f.usuario, descripcion: f.descripcion });
    mapa.set(clave, lista);
  }
  for (const lista of mapa.values()) lista.sort((a, b) => a.revision - b.revision);
  return mapa;
}

const historialDe = (h: HistorialPorRegistro, entidad: EntidadRevisable, id: string) => h.get(claveHistorial(entidad, id)) ?? [];

export const aEmpresa = (e: BD.Empresa): Empresa => ({
  razonSocial: e.razonSocial,
  nombreCorto: e.nombreCorto,
  nit: e.nit,
  actividad: e.actividad,
  domicilio: e.domicilio,
  representanteLegal: e.representanteLegal,
  logoUrl: e.logoUrl,
  portadaUrl: e.portadaUrl,
});

export const aTitulo = (t: BD.Titulo): Titulo => ({
  id: t.id,
  codigo: t.codigo,
  nombre: t.nombre,
  municipio: t.municipio,
  titular: t.titular,
  relacion: t.relacion as Titulo["relacion"],
  modalidad: t.modalidad,
});

export const aMina = (m: BD.Mina): Mina => ({
  id: m.id,
  tituloId: m.tituloId,
  nombre: m.nombre,
  estado: leerEstadoMina(m.estado),
  capacidadCocheTon: m.capacidadCocheTon,
  precioTonelada: m.precioTonelada,
  categoriaMetano: (m.categoriaMetano as CategoriaMetano | null) ?? null,
  tipoCarbon: leerTipoCarbon(m.tipoCarbon),
  direccion: m.direccion,
  encargado: m.encargado,
});

export const aTrabajador = (t: BD.Trabajador): Trabajador => ({
  id: t.id,
  minaId: t.minaId,
  cedula: t.cedula,
  nombre: t.nombre,
  estado: t.estado as EstadoTrabajador,
  fechaIngreso: t.fechaIngreso,
  observaciones: t.observaciones,
});

export const aProduccion = (p: BD.ProduccionTurno, h: HistorialPorRegistro): ProduccionTurno => ({
  id: p.id,
  minaId: p.minaId,
  fecha: p.fecha,
  turno: p.turno as 1 | 2 | 3,
  cochesCarbon: p.cochesCarbon,
  cochesPena: p.cochesPena,
  capacidadCocheTon: p.capacidadCocheTon,
  registradoPor: p.registradoPor,
  observaciones: p.observaciones,
  revision: p.revision,
  historial: historialDe(h, "PRODUCCION", p.id),
});

export const aDespacho = (d: BD.Despacho, h: HistorialPorRegistro): Despacho => ({
  id: d.id,
  minaId: d.minaId,
  fecha: d.fecha,
  viajes: d.viajes,
  toneladas: d.toneladas,
  cenizasPct: d.cenizasPct,
  destino: d.destino,
  placa: d.placa,
  revision: d.revision,
  historial: historialDe(h, "DESPACHO", d.id),
});

export const aNovedad = (n: BD.NovedadTurno): NovedadTurno => ({
  id: n.id,
  minaId: n.minaId,
  fecha: n.fecha,
  turno: n.turno as 1 | 2 | 3,
  tipo: leerTipoNovedad(n.tipo),
  descripcion: n.descripcion,
  registradoPor: n.registradoPor,
});

export const aRegalia = (r: BD.Regalia, h: HistorialPorRegistro): Regalia => ({
  id: r.id,
  minaId: r.minaId,
  anio: r.anio,
  mes: r.mes,
  toneladasDeclaradas: r.toneladasDeclaradas,
  estado: r.estado as EstadoRegalia,
  // El PDF real está en SoporteRegalia; quien carga los datos pone aquí su nombre si existe.
  soporte: undefined,
  revision: r.revision,
  historial: historialDe(h, "REGALIA", r.id),
});

export const aNomina = (n: BD.NominaMes, h: HistorialPorRegistro): NominaMes => ({
  id: n.id,
  minaId: n.minaId,
  anio: n.anio,
  mes: n.mes,
  archivo: n.archivo,
  trabajadores: n.trabajadores,
  totalPesos: n.totalPesos,
  cargadoPor: n.cargadoPor,
  fechaCarga: n.fechaCarga,
  revision: n.revision,
  historial: historialDe(h, "NOMINA", n.id),
});

export const aMeta = (m: BD.MetaProduccion): MetaProduccion => ({
  minaId: m.minaId,
  periodo: m.periodo as PeriodoMeta,
  toneladas: m.toneladas,
});

export const aRequerimiento = (r: BD.RequerimientoANM): RequerimientoANM => ({
  id: r.id,
  tituloId: r.tituloId,
  minaId: r.minaId ?? undefined,
  acto: r.acto,
  fecha: r.fecha,
  descripcion: r.descripcion,
  norma: r.norma ?? undefined,
  vence: r.vence ?? undefined,
  estado: r.estado as EstadoRequerimiento,
  fuente: r.fuente ?? undefined,
});

export const aPrecioBase = (p: BD.PrecioBaseRegalia): PrecioBaseRegalia => ({
  anio: p.anio,
  trimestre: p.trimestre as PrecioBaseRegalia["trimestre"],
  tipoCarbon: leerTipoCarbon(p.tipoCarbon),
  precio: p.precio,
  fuente: p.fuente,
  confirmado: p.confirmado,
});

export const aUsuario = (u: BD.Usuario): Usuario => ({
  id: u.id,
  nombre: u.nombre,
  email: u.email,
  rol: u.rol as Rol,
  cargo: u.cargo,
  minaId: u.minaId,
  activo: u.activo,
  ultimoIngreso: u.ultimoIngreso?.toISOString() ?? null,
});
