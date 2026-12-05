"use server";
// Regalías, soportes, metas, nómina, margen y precio base.

import { z } from "zod";
import { db } from "../db";
import * as mapa from "../mapeo";
import { nombreMina } from "../actividad";
import { hoyEnColombia } from "@/lib/fechas";
import { describirCambios } from "@/lib/revisiones";
import { ETIQUETA_TIPO_CARBON } from "@/lib/regalias";
import { puedeCorregir, puedeEditar, puedeEditarMeta, puedeEditarPrecioBase, puedeGestionarNomina } from "@/lib/permisos";
import type { Resultado } from "@/lib/resultado";
import type { EntradaAjuste, EntradaMeta, EntradaNomina } from "@/lib/entradas";
import type { AjusteMargen, Mina, MetaProduccion, NominaMes, PrecioBaseRegalia, Regalia, TipoCarbon } from "@/lib/types";
import { ErrorDeAccion, conPermiso, sinRepetidos, historialDe, id, texto, motivo, entero, anioValido, mesValido, decimal, TIPOS_CARBON } from "./comun";

export async function corregirRegalia(registroId: string, cambios: { toneladasDeclaradas: number }, motivoCrudo: string): Promise<Resultado<Regalia>> {
  return conPermiso(puedeCorregir, async (u) => {
    const c = z.object({ toneladasDeclaradas: decimal("Las toneladas declaradas", 10_000_000) }).parse(cambios);
    const m = motivo.parse(motivoCrudo);
    const actual = await db.regalia.findUnique({ where: { id: registroId } });
    if (!actual) throw new ErrorDeAccion("La regalía ya no existe.");
    const detalle = describirCambios(actual, c, { toneladasDeclaradas: "Toneladas declaradas" });
    if (!detalle) throw new ErrorDeAccion("No hay cambios para guardar.");
    const revision = actual.revision + 1;
    const [fila] = await db.$transaction([
      db.regalia.update({ where: { id: registroId, revision: actual.revision }, data: { ...c, revision } }),
      db.cambioRegistro.create({
        data: { entidad: "REGALIA", registroId, revision, fecha: hoyEnColombia(), usuario: u.nombre, descripcion: `${detalle}. Motivo: ${m}` },
      }),
    ]);
    // El soporte que se muestra es el PDF guardado (no el nombre de referencia de los datos de ejemplo).
    const soporte = await db.soporteRegalia.findUnique({ where: { regaliaId: registroId }, select: { nombre: true } });
    return { ...mapa.aRegalia(fila, await historialDe("REGALIA", registroId)), soporte: soporte?.nombre };
  }, { accion: "Corrigió regalía", detalle: async (r) => `${await nombreMina(r.minaId)}, ${r.mes}/${r.anio} (revisión ${r.revision}): ${r.historial.at(-1)?.descripcion ?? ""}` });
}

// Soportes de regalías

// (Un archivo "use server" solo puede exportar funciones: el límite queda privado; la interfaz repite 5 MB.)
const MAX_SOPORTE_BYTES = 5 * 1024 * 1024;

/** Sube (o reemplaza) el PDF que soporta la declaración de regalías de un mes. Devuelve el nombre del archivo. */
export async function subirSoporteRegalia(
  regaliaId: string,
  formulario: FormData,
): Promise<Resultado<{ regaliaId: string; nombre: string; minaId: string; periodo: string }>> {
  return conPermiso(
    puedeEditar,
    async (u) => {
      const id = z.string().min(1).parse(regaliaId);
      const archivo = formulario.get("archivo");
      if (!(archivo instanceof File) || archivo.size === 0) throw new ErrorDeAccion("Elija un archivo PDF.");
      if (archivo.size > MAX_SOPORTE_BYTES) throw new ErrorDeAccion("El PDF pesa demasiado (máximo 5 MB).");
      const datos = new Uint8Array(await archivo.arrayBuffer());
      // Se revisa el contenido, no solo el nombre: todo PDF empieza por "%PDF-".
      if (new TextDecoder().decode(datos.slice(0, 5)) !== "%PDF-") throw new ErrorDeAccion("El archivo no es un PDF.");
      const regalia = await db.regalia.findUnique({ where: { id } });
      if (!regalia) throw new ErrorDeAccion("La regalía ya no existe.");
      const nombre = (archivo.name || "soporte.pdf").replace(/[\\/\r\n"]/g, "_").slice(0, 150);
      await db.soporteRegalia.upsert({
        where: { regaliaId: id },
        create: { regaliaId: id, nombre, tamano: archivo.size, datos, subidoPor: u.nombre },
        update: { nombre, tamano: archivo.size, datos, subidoPor: u.nombre, fecha: new Date() },
      });
      return { regaliaId: id, nombre, minaId: regalia.minaId, periodo: `${regalia.mes}/${regalia.anio}` };
    },
    { accion: "Subió un soporte de regalías", detalle: async (s) => `${await nombreMina(s.minaId)}, ${s.periodo}: ${s.nombre}` },
  );
}

// Metas, nómina y margen

export async function guardarMeta(entrada: EntradaMeta): Promise<Resultado<MetaProduccion>> {
  return conPermiso(puedeEditarMeta, async (u) => {
    const d = z
      .object({
        minaId: id,
        periodo: z.enum(["DIARIA", "QUINCENAL", "MENSUAL"], "Elija el periodo de la meta."),
        toneladas: decimal("Las toneladas", 1_000_000).positive("La meta debe ser mayor que cero."),
      })
      .parse(entrada);
    const fila = await db.metaProduccion.upsert({
      where: { minaId: d.minaId },
      create: { ...d, actualizadoPor: u.nombre },
      update: { periodo: d.periodo, toneladas: d.toneladas, actualizadoPor: u.nombre },
    });
    return mapa.aMeta(fila);
  }, { accion: "Cambió la meta de producción", detalle: async (m) => `${await nombreMina(m.minaId)}: ${m.toneladas} t, ${m.periodo.toLowerCase()}` });
}

export async function subirNomina(entrada: EntradaNomina): Promise<Resultado<NominaMes>> {
  return conPermiso(puedeGestionarNomina, async (u) => {
    const d = z
      .object({
        minaId: id,
        anio: anioValido,
        mes: mesValido,
        archivo: texto("el nombre del archivo", 200),
        trabajadores: entero("El número de trabajadores", 10_000),
        totalPesos: entero("El total de la nómina", 2_000_000_000),
      })
      .parse(entrada);
    const hoy = hoyEnColombia();
    const existente = await db.nominaMes.findUnique({ where: { minaId_anio_mes: { minaId: d.minaId, anio: d.anio, mes: d.mes } } });
    const fila = existente
      ? (
          await db.$transaction([
            db.nominaMes.update({
              where: { id: existente.id, revision: existente.revision },
              data: { archivo: d.archivo, trabajadores: d.trabajadores, totalPesos: d.totalPesos, cargadoPor: u.nombre, fechaCarga: hoy, revision: existente.revision + 1 },
            }),
            db.cambioRegistro.create({
              data: { entidad: "NOMINA", registroId: existente.id, revision: existente.revision + 1, fecha: hoy, usuario: u.nombre, descripcion: `Nómina reemplazada (${d.archivo})` },
            }),
          ])
        )[0]
      : await sinRepetidos(
          () =>
            db.$transaction(async (tx) => {
              const creada = await tx.nominaMes.create({ data: { ...d, cargadoPor: u.nombre, fechaCarga: hoy } });
              await tx.cambioRegistro.create({
                data: { entidad: "NOMINA", registroId: creada.id, revision: 1, fecha: hoy, usuario: u.nombre, descripcion: `Nómina cargada (${d.archivo})` },
              });
              return creada;
            }),
          "Otra persona acaba de subir la nómina de este mes. Recargue la página para verla y vuelva a subirla si hace falta.",
        );
    return mapa.aNomina(fila, await historialDe("NOMINA", fila.id));
  }, { accion: "Cargó nómina", detalle: async (n) => `${await nombreMina(n.minaId)}, ${n.mes}/${n.anio}: ${n.trabajadores} trabajadores, $ ${n.totalPesos} (${n.archivo})` });
}

export async function cambiarPrecioTonelada(minaId: string, precio: number): Promise<Resultado<Mina>> {
  return conPermiso(puedeGestionarNomina, async () => {
    const p = entero("El precio por tonelada", 100_000_000).positive("El precio debe ser mayor que cero.").parse(precio);
    return mapa.aMina(await db.mina.update({ where: { id: minaId }, data: { precioTonelada: p } }));
  }, { accion: "Cambió el precio por tonelada", detalle: (m) => `${m.nombre}: $ ${m.precioTonelada}` });
}

export async function agregarAjuste(entrada: EntradaAjuste): Promise<Resultado<AjusteMargen>> {
  return conPermiso(puedeGestionarNomina, async () => {
    const d = z
      .object({
        minaId: id,
        anio: anioValido,
        mes: mesValido,
        concepto: texto("el concepto", 120),
        valor: z.number().int().min(-2_000_000_000).max(2_000_000_000).refine((v) => v !== 0, "El valor no puede ser cero."),
      })
      .parse(entrada);
    const a = await db.ajusteMargen.create({ data: d });
    return { id: a.id, minaId: a.minaId, anio: a.anio, mes: a.mes, concepto: a.concepto, valor: a.valor };
  }, { accion: "Agregó un ajuste al margen", detalle: async (a) => `${await nombreMina(a.minaId)}, ${a.mes}/${a.anio}: ${a.concepto}, $ ${a.valor}` });
}

export async function quitarAjuste(ajusteId: string): Promise<Resultado<string>> {
  // Lo borrado se describe antes de borrarlo, para que quede en el registro de actividad.
  let descripcion = "";
  return conPermiso(
    puedeGestionarNomina,
    async () => {
      const a = await db.ajusteMargen.delete({ where: { id: ajusteId } });
      descripcion = `${await nombreMina(a.minaId)}, ${a.mes}/${a.anio}: ${a.concepto}, $ ${a.valor}`;
      return ajusteId;
    },
    { accion: "Quitó un ajuste del margen", detalle: () => descripcion },
  );
}

// Regalías: precio base UPME

export async function cambiarPrecioBase(anio: number, trimestre: number, tipoCarbon: TipoCarbon, precio: number): Promise<Resultado<PrecioBaseRegalia>> {
  return conPermiso(puedeEditarPrecioBase, async (u) => {
    const p = decimal("El precio base", 100_000_000).positive("El precio debe ser mayor que cero.").parse(precio);
    const t = z.number("El trimestre no es válido.").int().min(1, "El trimestre no es válido.").max(4, "El trimestre no es válido.").parse(trimestre);
    const a = anioValido.parse(anio);
    const tipo = z.enum(TIPOS_CARBON).parse(tipoCarbon);
    const fuente = `Ajustado por ${u.nombre} el ${hoyEnColombia()}`;
    const fila = await db.precioBaseRegalia.upsert({
      where: { anio_trimestre_tipoCarbon: { anio: a, trimestre: t, tipoCarbon: tipo } },
      create: { anio: a, trimestre: t, tipoCarbon: tipo, precio: p, confirmado: true, fuente },
      update: { precio: p, confirmado: true, fuente },
    });
    return mapa.aPrecioBase(fila);
  }, { accion: "Cambió el precio base de regalías", detalle: (p) => `${ETIQUETA_TIPO_CARBON[p.tipoCarbon]}, trimestre ${p.trimestre} de ${p.anio}: $ ${p.precio}` });
}
