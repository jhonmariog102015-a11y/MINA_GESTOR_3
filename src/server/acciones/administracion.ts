"use server";
// Requerimientos de la ANM, empresa, títulos, minas y personal.

import { z } from "zod";
import { db } from "../db";
import * as mapa from "../mapeo";
import { nombreMina } from "../actividad";
import { ORDEN_ESTADOS_MINA } from "@/lib/estado-mina";
import { puedeEditar, puedeEditarEmpresa, puedeGestionarRequerimientos } from "@/lib/permisos";
import type { Resultado } from "@/lib/resultado";
import type { EntradaMina, EntradaRequerimiento, EntradaTitulo, EntradaTrabajador } from "@/lib/entradas";
import type { Empresa, EstadoRequerimiento, EstadoTrabajador, Mina, RequerimientoANM, Titulo, Trabajador } from "@/lib/types";
import { ErrorDeAccion, conPermiso, sinRepetidos, id, fecha, texto, decimal, TIPOS_CARBON, ESTADOS_TRABAJADOR, ESTADOS_REQUERIMIENTO } from "./comun";

// Requerimientos de la ANM

export async function agregarRequerimiento(entrada: EntradaRequerimiento): Promise<Resultado<RequerimientoANM>> {
  return conPermiso(puedeGestionarRequerimientos, async () => {
    const d = z
      .object({
        tituloId: id,
        minaId: z.string().optional(),
        acto: texto("el acto administrativo", 160),
        fecha,
        descripcion: texto("qué se exige", 1000),
        norma: z.string().trim().max(200).optional(),
        vence: fecha.optional(),
      })
      .parse(entrada);
    const fila = await db.requerimientoANM.create({
      data: { ...d, minaId: d.minaId || null, norma: d.norma || null, vence: d.vence || null, estado: "PENDIENTE" },
    });
    return mapa.aRequerimiento(fila);
  }, { accion: "Agregó un requerimiento de la ANM", detalle: (r) => `${r.acto}: ${r.descripcion}` });
}

export async function cambiarEstadoRequerimiento(requerimientoId: string, estado: EstadoRequerimiento): Promise<Resultado<RequerimientoANM>> {
  return conPermiso(puedeGestionarRequerimientos, async () => {
    const e: EstadoRequerimiento = z.enum(ESTADOS_REQUERIMIENTO).parse(estado);
    return mapa.aRequerimiento(await db.requerimientoANM.update({ where: { id: requerimientoId }, data: { estado: e } }));
  }, { accion: "Cambió el estado de un requerimiento", detalle: (r) => `${r.acto}: ${r.estado}` });
}

// Empresa

const imagen = z
  .string()
  .max(700_000, "La imagen pesa demasiado (máximo 500 KB).")
  .refine((v) => v.startsWith("data:image/") || v.startsWith("/marca/"), "El archivo no es una imagen válida.");

export async function actualizarEmpresa(cambios: Partial<Empresa>): Promise<Resultado<Empresa>> {
  return conPermiso(puedeEditarEmpresa, async () => {
    const d = z
      .object({
        razonSocial: texto("la razón social", 160),
        nombreCorto: texto("el nombre corto", 40),
        nit: z.string().trim().max(40),
        actividad: z.string().trim().max(160),
        domicilio: z.string().trim().max(200),
        representanteLegal: z.string().trim().max(120),
        logoUrl: imagen.nullable(),
        portadaUrl: imagen.nullable(),
      })
      .partial()
      .parse(cambios);
    return mapa.aEmpresa(await db.empresa.update({ where: { id: 1 }, data: d }));
  }, { accion: "Cambió los datos de la empresa", detalle: () => `Campos: ${Object.keys(cambios).join(", ")}` });
}

// Títulos, minas y personal

const esquemaTitulo = z.object({
  codigo: texto("la placa del título", 30),
  modalidad: texto("la modalidad del título", 120),
  municipio: texto("el municipio", 120),
  titular: texto("el titular", 160),
  relacion: z.enum(["TITULAR", "OPERADOR"]),
});

export async function crearTitulo(entrada: EntradaTitulo): Promise<Resultado<Titulo>> {
  return conPermiso(puedeEditar, async () => {
    const d = esquemaTitulo.parse(entrada);
    const fila = await sinRepetidos(
      () => db.titulo.create({ data: { ...d, nombre: `Título ${d.codigo}` } }),
      `Ya existe un título con la placa ${d.codigo}.`,
    );
    return mapa.aTitulo(fila);
  }, { accion: "Creó un título minero", detalle: (t) => `Título ${t.codigo} (${t.modalidad ?? "sin modalidad"}), ${t.municipio}` });
}

export async function editarTitulo(tituloId: string, entrada: EntradaTitulo): Promise<Resultado<Titulo>> {
  return conPermiso(puedeEditar, async () => {
    const d = esquemaTitulo.parse(entrada);
    const fila = await sinRepetidos(
      // El nombre se pone al crear y no se toca al editar (los títulos de ejemplo traen su propio nombre).
      () => db.titulo.update({ where: { id: tituloId }, data: d }),
      `Ya existe un título con la placa ${d.codigo}.`,
    );
    return mapa.aTitulo(fila);
  }, { accion: "Editó un título minero", detalle: (t) => `Título ${t.codigo} (${t.modalidad ?? "sin modalidad"}), ${t.municipio}` });
}

const esquemaMina = z.object({
  nombre: texto("el nombre de la mina", 120),
  estado: z.enum(ORDEN_ESTADOS_MINA),
  capacidadCocheTon: decimal("La capacidad del coche", 50).positive("La capacidad del coche debe ser mayor que cero."),
  direccion: z.string().trim().max(200),
  categoriaMetano: z.enum(["I", "II", "III"]).nullable(),
  tipoCarbon: z.enum(TIPOS_CARBON, "Elija el tipo de carbón."),
});

export async function crearMina(tituloId: string, entrada: EntradaMina): Promise<Resultado<Mina>> {
  return conPermiso(puedeEditar, async () => {
    const d = esquemaMina.parse(entrada);
    const titulo = await db.titulo.findUnique({ where: { id: tituloId } });
    if (!titulo) throw new ErrorDeAccion("El título no existe.");
    const fila = await db.mina.create({
      data: { ...d, tituloId, precioTonelada: 300_000, encargado: "Por asignar", direccion: d.direccion || "Por confirmar" },
    });
    return mapa.aMina(fila);
  }, { accion: "Creó una mina", detalle: (m) => m.nombre });
}

export async function editarMina(minaId: string, entrada: Partial<EntradaMina>): Promise<Resultado<Mina>> {
  return conPermiso(puedeEditar, async () => {
    const d = esquemaMina.partial().parse(entrada);
    // Cambiar la capacidad del coche aplica desde hoy: los registros anteriores guardan la que tenían.
    return mapa.aMina(await db.mina.update({ where: { id: minaId }, data: d }));
  }, { accion: "Editó una mina", detalle: (m) => `${m.nombre}: ${Object.keys(entrada).join(", ")}` });
}

export async function agregarTrabajador(entrada: EntradaTrabajador): Promise<Resultado<Trabajador>> {
  return conPermiso(puedeEditar, async () => {
    const d = z
      .object({
        minaId: id,
        nombre: texto("el nombre completo", 120),
        cedula: z.string().trim().regex(/^\d{5,12}$/, "La cédula debe tener solo números (5 a 12 dígitos)."),
        fechaIngreso: fecha,
        estado: z.enum(ESTADOS_TRABAJADOR),
        observaciones: observacionesTrabajador.optional(),
      })
      .parse(entrada);
    const fila = await sinRepetidos(
      () => db.trabajador.create({ data: { ...d, observaciones: d.observaciones || null } }),
      `Ya existe un trabajador con la cédula ${d.cedula}.`,
    );
    return mapa.aTrabajador(fila);
  }, { accion: "Agregó un trabajador", detalle: async (t) => `${t.nombre} (cédula ${t.cedula}), ${await nombreMina(t.minaId)}` });
}

const observacionesTrabajador = z.string().trim().max(500, "Las observaciones son demasiado largas (máximo 500 letras).");

/** Cambia (o borra, si llega vacío) las observaciones de un trabajador. */
export async function editarObservacionesTrabajador(trabajadorId: string, observaciones: string): Promise<Resultado<Trabajador>> {
  return conPermiso(puedeEditar, async () => {
    const o = observacionesTrabajador.parse(observaciones);
    return mapa.aTrabajador(await db.trabajador.update({ where: { id: trabajadorId }, data: { observaciones: o || null } }));
    // El texto no se copia en la actividad: puede tener datos de salud y allí no se borraría nunca.
  }, { accion: "Cambió las observaciones de un trabajador", detalle: (t) => `${t.nombre}${t.observaciones ? "" : " (las borró)"}` });
}

export async function cambiarEstadoTrabajador(trabajadorId: string, estado: EstadoTrabajador): Promise<Resultado<Trabajador>> {
  return conPermiso(puedeEditar, async () => {
    const e: EstadoTrabajador = z.enum(ESTADOS_TRABAJADOR).parse(estado);
    return mapa.aTrabajador(await db.trabajador.update({ where: { id: trabajadorId }, data: { estado: e } }));
  }, { accion: "Cambió el estado de un trabajador", detalle: (t) => `${t.nombre}: ${t.estado}` });
}
