"use server";
// Registro diario (producción, despachos y novedades de turno) y sus correcciones.

import { z } from "zod";
import { db } from "../db";
import * as mapa from "../mapeo";
import { nombreMina } from "../actividad";
import { fechaLarga, hoyEnColombia } from "@/lib/fechas";
import { describirCambios } from "@/lib/revisiones";
import { etiquetaEstadoMina, leerEstadoMina, permite, type Operacion } from "@/lib/estado-mina";
import { ORDEN_TIPOS_NOVEDAD } from "@/lib/tipo-novedad";
import { puedeCorregir, puedeRegistrar } from "@/lib/permisos";
import type { Resultado } from "@/lib/resultado";
import type { EntradaDespacho, EntradaNovedad, EntradaProduccion } from "@/lib/entradas";
import type { Despacho, NovedadTurno, ProduccionTurno, UsuarioSesion } from "@/lib/types";
import { ErrorDeAccion, conPermiso, sinRepetidos, reenviado, claveEnvio, yaEnviado, crearUnaVez, historialDe, id, fecha, texto, motivo, entero, decimal, validarFechaDeRegistro } from "./comun";

// Registro diario

type TipoRegistro = "produccion" | "despacho" | "novedad";

/** Qué debe permitir el estado de la mina para cada registro, y cómo se nombra en los mensajes. */
const REGISTRO: Record<TipoRegistro, { operacion: Operacion; plural: string; habilitado: string }> = {
  produccion: { operacion: "produce", plural: "la producción", habilitado: "producción habilitada" },
  despacho: { operacion: "despacha", plural: "despachos", habilitado: "despachos habilitados" },
  novedad: { operacion: "novedades", plural: "novedades de turno", habilitado: "novedades de turno habilitadas" },
};

/**
 * El encargado de mina solo registra en su mina; el de acopio (sin mina) solo despachos, de cualquier mina.
 * Va antes de todo lo demás, también antes de devolver un registro reenviado.
 */
function revisarAlcance(u: UsuarioSesion, minaId: string, registro: TipoRegistro) {
  if (u.rol !== "OPERADOR") return;
  if (!u.minaId) {
    if (registro !== "despacho") throw new ErrorDeAccion(`Los encargados de acopio registran despachos, no ${REGISTRO[registro].plural}.`);
    return;
  }
  if (u.minaId !== minaId) throw new ErrorDeAccion(`Solo puede registrar ${REGISTRO[registro].plural} de su mina.`);
}

/** La mina en la que se registra: debe existir y su estado debe permitir ese registro (src/lib/estado-mina.ts). */
async function minaParaRegistrar(minaId: string, registro: TipoRegistro) {
  const mina = await db.mina.findUnique({ where: { id: minaId } });
  if (!mina || !mina.activo) throw new ErrorDeAccion("La mina no existe.");
  const estado = leerEstadoMina(mina.estado);
  if (!permite(estado, REGISTRO[registro].operacion)) {
    throw new ErrorDeAccion(`Esta mina no tiene ${REGISTRO[registro].habilitado} (estado: ${etiquetaEstadoMina(estado)}).`);
  }
  return mina;
}

const esquemaProduccion = z.object({
  minaId: id,
  fecha,
  turno: z.union([z.literal(1), z.literal(2), z.literal(3)], "El turno debe ser 1, 2 o 3."),
  cochesCarbon: entero("Los coches de carbón", 1000),
  cochesPena: entero("Los coches de peña", 1000),
  observaciones: z.string().trim().max(500).optional(),
  clave: claveEnvio,
});

export async function registrarProduccion(entrada: EntradaProduccion): Promise<Resultado<ProduccionTurno>> {
  return conPermiso(puedeRegistrar, async (u) => {
    const d = esquemaProduccion.parse(entrada);
    revisarAlcance(u, d.minaId, "produccion");
    const buscar = (clave: string) => db.produccionTurno.findUnique({ where: { claveEnvio: clave } });
    const previa = await yaEnviado(d.clave, d.minaId, buscar);
    if (previa) return reenviado(mapa.aProduccion(previa, await historialDe("PRODUCCION", previa.id)));
    validarFechaDeRegistro(d.fecha);
    // Un turno sin producción (paro, falla…) se registra con 0 coches, pero con el motivo en observaciones.
    if (d.cochesCarbon === 0 && d.cochesPena === 0 && (d.observaciones ?? "").length < 3) {
      throw new ErrorDeAccion("Registre al menos un coche o, si el turno no tuvo producción, escriba el motivo en observaciones.");
    }
    const mina = await minaParaRegistrar(d.minaId, "produccion");
    const { fila, repetido } = await sinRepetidos(
      () =>
        crearUnaVez(d.clave, d.minaId, buscar, () =>
          db.$transaction(async (tx) => {
            const creada = await tx.produccionTurno.create({
              data: {
                minaId: d.minaId,
                fecha: d.fecha,
                turno: d.turno,
                cochesCarbon: d.cochesCarbon,
                cochesPena: d.cochesPena,
                capacidadCocheTon: mina.capacidadCocheTon,
                observaciones: d.observaciones || null,
                registradoPor: u.nombre,
                claveEnvio: d.clave ?? null,
              },
            });
            await tx.cambioRegistro.create({
              data: { entidad: "PRODUCCION", registroId: creada.id, revision: 1, fecha: hoyEnColombia(), usuario: u.nombre, descripcion: "Registro creado" },
            });
            return creada;
          }),
        ),
      `Ya hay un registro del turno ${d.turno} del ${fechaLarga(d.fecha)} en esta mina. Si tiene un error, pídale al administrador que lo corrija.`,
    );
    const p = mapa.aProduccion(fila, await historialDe("PRODUCCION", fila.id));
    return repetido ? reenviado(p) : p;
  }, { accion: "Registró producción", detalle: async (p) => `${await nombreMina(p.minaId)}, turno ${p.turno} del ${p.fecha}: ${p.cochesCarbon} coches de carbón y ${p.cochesPena} de peña` });
}

const esquemaDespacho = z.object({
  minaId: id,
  fecha,
  viajes: entero("Los viajes", 200).min(1, "Registre al menos un viaje."),
  toneladas: decimal("Las toneladas", 20_000).positive("Escriba las toneladas despachadas."),
  cenizasPct: decimal("Las cenizas", 100),
  destino: texto("el destino", 120),
  // Opcional en el servidor: los despachos guardados en el celular antes de este campo llegan sin placa.
  placa: z.string().trim().toUpperCase().max(60, "La placa es demasiado larga.").optional(),
  clave: claveEnvio,
});

export async function registrarDespacho(entrada: EntradaDespacho): Promise<Resultado<Despacho>> {
  return conPermiso(puedeRegistrar, async (u) => {
    const d = esquemaDespacho.parse(entrada);
    revisarAlcance(u, d.minaId, "despacho");
    const buscar = (clave: string) => db.despacho.findUnique({ where: { claveEnvio: clave } });
    const previo = await yaEnviado(d.clave, d.minaId, buscar);
    if (previo) return reenviado(mapa.aDespacho(previo, await historialDe("DESPACHO", previo.id)));
    validarFechaDeRegistro(d.fecha);
    await minaParaRegistrar(d.minaId, "despacho");
    const { clave, ...campos } = d;
    const { fila, repetido } = await crearUnaVez(clave, d.minaId, buscar, () =>
      db.$transaction(async (tx) => {
        const creado = await tx.despacho.create({ data: { ...campos, placa: campos.placa || null, claveEnvio: clave ?? null, registradoPor: u.nombre } });
        await tx.cambioRegistro.create({
          data: { entidad: "DESPACHO", registroId: creado.id, revision: 1, fecha: hoyEnColombia(), usuario: u.nombre, descripcion: "Registro creado" },
        });
        return creado;
      }),
    );
    const x = mapa.aDespacho(fila, await historialDe("DESPACHO", fila.id));
    return repetido ? reenviado(x) : x;
  }, { accion: "Registró despacho", detalle: async (d) => `${await nombreMina(d.minaId)}, ${d.fecha}: ${d.viajes} viajes, ${d.toneladas} t, cenizas ${d.cenizasPct} %${d.placa ? `, placa ${d.placa}` : ""}` });
}

// Novedades de turno

const esquemaNovedad = z.object({
  minaId: id,
  fecha,
  turno: z.union([z.literal(1), z.literal(2), z.literal(3)], "El turno debe ser 1, 2 o 3."),
  tipo: z.enum(ORDEN_TIPOS_NOVEDAD, "Elija el tipo de novedad."),
  descripcion: texto("la novedad", 1000),
  clave: claveEnvio,
});

/** Novedad de un turno (seguridad, gases, equipos…). La registra el encargado de la mina o la administración. */
export async function registrarNovedad(entrada: EntradaNovedad): Promise<Resultado<NovedadTurno>> {
  return conPermiso(puedeRegistrar, async (u) => {
    const d = esquemaNovedad.parse(entrada);
    revisarAlcance(u, d.minaId, "novedad");
    const buscar = (clave: string) => db.novedadTurno.findUnique({ where: { claveEnvio: clave } });
    const previa = await yaEnviado(d.clave, d.minaId, buscar);
    if (previa) return reenviado(mapa.aNovedad(previa));
    validarFechaDeRegistro(d.fecha);
    // Antes el servidor aceptaba novedades en minas abandonadas aunque la pantalla no las ofreciera (Q5).
    await minaParaRegistrar(d.minaId, "novedad");
    const { clave, ...campos } = d;
    const { fila, repetido } = await crearUnaVez(clave, d.minaId, buscar, () =>
      db.novedadTurno.create({ data: { ...campos, claveEnvio: clave ?? null, registradoPor: u.nombre } }),
    );
    const n = mapa.aNovedad(fila);
    return repetido ? reenviado(n) : n;
  }, { accion: "Registró una novedad de turno", detalle: async (n) => `${await nombreMina(n.minaId)}, turno ${n.turno} del ${n.fecha}: ${n.descripcion}` });
}

/** Qué se puede cambiar de una novedad ya registrada (por ejemplo, si quedó en la mina o el turno equivocados). */
const esquemaCorreccionNovedad = esquemaNovedad.pick({ minaId: true, fecha: true, turno: true, tipo: true, descripcion: true });

/** Describe una novedad para el registro de actividad. */
async function textoNovedad(n: { minaId: string; fecha: string; turno: number; tipo: string; descripcion: string }) {
  return `${await nombreMina(n.minaId)}, turno ${n.turno} del ${n.fecha} (${n.tipo}): ${n.descripcion}`;
}

/** Corrige una novedad de turno. Queda en el registro de actividad con lo que había antes y el motivo. */
export async function corregirNovedad(
  registroId: string,
  cambios: Pick<EntradaNovedad, "minaId" | "fecha" | "turno" | "tipo" | "descripcion">,
  motivoCrudo: string,
): Promise<Resultado<NovedadTurno>> {
  let antes = "";
  let motivoGuardado = "";
  return conPermiso(puedeCorregir, async () => {
    const c = esquemaCorreccionNovedad.parse(cambios);
    motivoGuardado = motivo.parse(motivoCrudo);
    const actual = await db.novedadTurno.findUnique({ where: { id: registroId } });
    if (!actual) throw new ErrorDeAccion("La novedad ya no existe.");
    if (c.minaId !== actual.minaId) await minaParaRegistrar(c.minaId, "novedad");
    const igual = (["minaId", "fecha", "turno", "tipo", "descripcion"] as const).every((k) => actual[k] === c[k]);
    if (igual) throw new ErrorDeAccion("No hay cambios para guardar.");
    antes = await textoNovedad(actual);
    return mapa.aNovedad(await db.novedadTurno.update({ where: { id: registroId }, data: c }));
  }, { accion: "Corrigió una novedad de turno", detalle: async (n) => `Antes: ${antes}. Ahora: ${await textoNovedad(n)}. Motivo: ${motivoGuardado}` });
}

/** Borra una novedad registrada por error. El texto completo y el motivo quedan en el registro de actividad. */
export async function borrarNovedad(registroId: string, motivoCrudo: string): Promise<Resultado<string>> {
  let detalle = "";
  return conPermiso(puedeCorregir, async () => {
    const m = motivo.parse(motivoCrudo);
    const actual = await db.novedadTurno.findUnique({ where: { id: registroId } });
    if (!actual) throw new ErrorDeAccion("La novedad ya no existe.");
    detalle = `${await textoNovedad(actual)}. Motivo: ${m}`;
    await db.novedadTurno.delete({ where: { id: registroId } });
    return registroId;
  }, { accion: "Borró una novedad de turno", detalle: () => detalle });
}

// Correcciones (suben el número de revisión)

export async function corregirProduccion(registroId: string, cambios: { cochesCarbon: number; cochesPena: number }, motivoCrudo: string): Promise<Resultado<ProduccionTurno>> {
  return conPermiso(puedeCorregir, async (u) => {
    const c = z.object({ cochesCarbon: entero("Los coches de carbón", 1000), cochesPena: entero("Los coches de peña", 1000) }).parse(cambios);
    const m = motivo.parse(motivoCrudo);
    const actual = await db.produccionTurno.findUnique({ where: { id: registroId } });
    if (!actual) throw new ErrorDeAccion("El registro ya no existe.");
    const detalle = describirCambios(actual, c, { cochesCarbon: "Coches de carbón", cochesPena: "Coches de peña" });
    if (!detalle) throw new ErrorDeAccion("No hay cambios para guardar.");
    const revision = actual.revision + 1;
    const [fila] = await db.$transaction([
      db.produccionTurno.update({ where: { id: registroId, revision: actual.revision }, data: { ...c, revision } }),
      db.cambioRegistro.create({
        data: { entidad: "PRODUCCION", registroId, revision, fecha: hoyEnColombia(), usuario: u.nombre, descripcion: `${detalle}. Motivo: ${m}` },
      }),
    ]);
    return mapa.aProduccion(fila, await historialDe("PRODUCCION", registroId));
  }, { accion: "Corrigió producción", detalle: async (p) => `${await nombreMina(p.minaId)}, turno ${p.turno} del ${p.fecha} (revisión ${p.revision}): ${p.historial.at(-1)?.descripcion ?? ""}` });
}

export async function corregirDespacho(
  registroId: string,
  cambios: { viajes: number; toneladas: number; cenizasPct: number; placa?: string },
  motivoCrudo: string,
): Promise<Resultado<Despacho>> {
  return conPermiso(puedeCorregir, async (u) => {
    const c = z
      .object({
        viajes: entero("Los viajes", 200),
        toneladas: decimal("Las toneladas", 20_000),
        cenizasPct: decimal("Las cenizas", 100),
        placa: z.string().trim().toUpperCase().max(60, "La placa es demasiado larga.").optional(),
      })
      .transform((x) => ({ ...x, placa: x.placa === undefined ? undefined : x.placa || null }))
      .parse(cambios);
    const m = motivo.parse(motivoCrudo);
    const actual = await db.despacho.findUnique({ where: { id: registroId } });
    if (!actual) throw new ErrorDeAccion("El despacho ya no existe.");
    const detalle = describirCambios(actual, c, { viajes: "Viajes", toneladas: "Toneladas", cenizasPct: "Cenizas %", placa: "Placa" });
    if (!detalle) throw new ErrorDeAccion("No hay cambios para guardar.");
    const revision = actual.revision + 1;
    const [fila] = await db.$transaction([
      db.despacho.update({ where: { id: registroId, revision: actual.revision }, data: { ...c, revision } }),
      db.cambioRegistro.create({
        data: { entidad: "DESPACHO", registroId, revision, fecha: hoyEnColombia(), usuario: u.nombre, descripcion: `${detalle}. Motivo: ${m}` },
      }),
    ]);
    return mapa.aDespacho(fila, await historialDe("DESPACHO", registroId));
  }, { accion: "Corrigió despacho", detalle: async (d) => `${await nombreMina(d.minaId)}, ${d.fecha} (revisión ${d.revision}): ${d.historial.at(-1)?.descripcion ?? ""}` });
}
