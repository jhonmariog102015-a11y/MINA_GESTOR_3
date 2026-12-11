"use server";
// Acciones del servidor: todo lo que modifica datos pasa por aquí.
// Cada acción (1) revisa la sesión, (2) revisa el permiso del rol, (3) valida los datos con zod
// y (4) guarda. Nunca se confía en lo que la interfaz oculta o muestra.

import { z } from "zod";
import { db } from "./db";
import { cambiarContrasenaPropia, hashPassword, obtenerUsuarioActual } from "./auth";
import * as mapa from "./mapeo";
import { cargarDatos, cargarHistoricoAntesDe, type Historico } from "./cargar-datos";
import { anotar, nombreMina } from "./actividad";
import { fechaLarga, hoyEnColombia } from "@/lib/fechas";
import { describirCambios } from "@/lib/revisiones";
import { ETIQUETA_TIPO_CARBON, ORDEN_TIPOS_CARBON } from "@/lib/regalias";
import { ORDEN_ESTADOS_MINA, etiquetaEstadoMina, leerEstadoMina, permite, type Operacion } from "@/lib/estado-mina";
import { ORDEN_TIPOS_NOVEDAD } from "@/lib/tipo-novedad";
import {
  puedeConsultar,
  puedeCorregir,
  puedeEditar,
  puedeEditarEmpresa,
  puedeEditarMeta,
  puedeEditarPrecioBase,
  puedeGestionarNomina,
  puedeGestionarRequerimientos,
  puedeGestionarUsuarios,
  puedeRegistrar,
} from "@/lib/permisos";
import type { Resultado } from "@/lib/resultado";
import type {
  EntradaAjuste,
  EntradaDespacho,
  EntradaMeta,
  EntradaMina,
  EntradaNomina,
  EntradaNovedad,
  EntradaProduccion,
  EntradaRequerimiento,
  EntradaTitulo,
  EntradaTrabajador,
  EntradaUsuario,
} from "@/lib/entradas";
import type {
  AjusteMargen,
  DatosApp,
  Despacho,
  Empresa,
  EstadoRequerimiento,
  EstadoTrabajador,
  Mina,
  MetaProduccion,
  NominaMes,
  NovedadTurno,
  PrecioBaseRegalia,
  ProduccionTurno,
  Regalia,
  RequerimientoANM,
  Rol,
  TipoCarbon,
  Titulo,
  Trabajador,
  Usuario,
  UsuarioSesion,
} from "@/lib/types";

// Infraestructura

class ErrorDeAccion extends Error {}

function codigoPrisma(e: unknown): string | undefined {
  return typeof e === "object" && e !== null && "code" in e ? String((e as { code: unknown }).code) : undefined;
}

/** Qué anotar en el registro de actividad cuando la acción sale bien. */
interface Nota<T> {
  accion: string;
  detalle?: (dato: T) => string | Promise<string>;
}

async function conPermiso<T>(
  permiso: (rol: Rol) => boolean,
  fn: (u: UsuarioSesion) => Promise<T>,
  nota?: Nota<T>,
): Promise<Resultado<T>> {
  try {
    const usuario = await obtenerUsuarioActual();
    if (!usuario) return { ok: false, error: "Su sesión terminó. Vuelva a iniciar sesión." };
    if (!permiso(usuario.rol)) return { ok: false, error: "Su usuario no tiene permiso para esta acción." };
    const dato = await fn(usuario);
    if (nota && !(typeof dato === "object" && dato !== null && reenviados.has(dato))) {
      // El cambio ya quedó guardado: un fallo al describirlo no debe convertirse en un error para el usuario.
      let detalle = "";
      try {
        detalle = nota.detalle ? await nota.detalle(dato) : "";
      } catch (e) {
        console.error("[actividad]", e);
      }
      await anotar(usuario, nota.accion, detalle);
    }
    return { ok: true, dato };
  } catch (e) {
    if (e instanceof ErrorDeAccion) return { ok: false, error: e.message };
    if (e instanceof z.ZodError) return { ok: false, error: e.issues[0]?.message ?? "Revise los datos del formulario." };
    if (codigoPrisma(e) === "P2025") {
      // Pasa si otra persona lo cambió mientras se editaba (revisión distinta) o si ya no existe.
      return { ok: false, error: "El registro cambió o ya no existe. Recargue la página e intente de nuevo." };
    }
    console.error("[acción]", e);
    return { ok: false, error: "No se pudo guardar. Intente de nuevo." };
  }
}

/** Ejecuta una escritura y traduce el error de "valor repetido" a un mensaje claro. */
async function sinRepetidos<T>(escritura: () => Promise<T>, mensaje: string): Promise<T> {
  try {
    return await escritura();
  } catch (e) {
    if (codigoPrisma(e) === "P2002") throw new ErrorDeAccion(mensaje);
    throw e;
  }
}

// Registros enviados desde el celular
// Cada registro del formulario diario lleva una clave (claveEnvio) que pone el celular. Si la señal se cae
// después de que el servidor guardó, el celular lo reenvía con la misma clave: se devuelve el que ya existe
// en vez de crear otro. Así no se duplican despachos ni novedades.

/** Registros devueltos porque ya existían: no se vuelven a anotar en la actividad. */
const reenviados = new WeakSet<object>();
function reenviado<T extends object>(dato: T): T {
  reenviados.add(dato);
  return dato;
}

const claveEnvio = z.string().trim().min(8, "La clave del envío no es válida.").max(64, "La clave del envío no es válida.").optional();

/** El registro que ya se guardó con esta clave, o null. Debe ser de la misma mina. */
async function yaEnviado<F extends { minaId: string }>(clave: string | undefined, minaId: string, buscar: (clave: string) => Promise<F | null>) {
  if (!clave) return null;
  const fila = await buscar(clave);
  if (fila && fila.minaId !== minaId) throw new ErrorDeAccion("Este envío no coincide con el registro que ya se había guardado.");
  return fila;
}

/** Crea el registro; si otro envío con la misma clave se guardó al mismo tiempo, devuelve ese. */
async function crearUnaVez<F extends { minaId: string }>(
  clave: string | undefined,
  minaId: string,
  buscar: (clave: string) => Promise<F | null>,
  crear: () => Promise<F>,
): Promise<{ fila: F; repetido: boolean }> {
  try {
    return { fila: await crear(), repetido: false };
  } catch (e) {
    if (codigoPrisma(e) !== "P2002") throw e;
    const previa = await yaEnviado(clave, minaId, buscar);
    if (previa) return { fila: previa, repetido: true };
    throw e;
  }
}

async function historialDe(entidad: mapa.EntidadRevisable, registroId: string) {
  return mapa.agruparHistorial(await db.cambioRegistro.findMany({ where: { entidad, registroId } }));
}

// Validaciones comunes

const id = z.string().min(1, "Falta el identificador.");
const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "La fecha no es válida.");
const texto = (etiqueta: string, max = 200) =>
  z.string().trim().min(1, `Escriba ${etiqueta}.`).max(max, `${etiqueta} es demasiado largo.`);
const motivo = z.string().trim().min(3, "Escriba el motivo de la corrección (mínimo 3 letras).").max(500);
const entero = (etiqueta: string, max: number) =>
  z.number().int(`${etiqueta} debe ser un número entero.`).min(0, `${etiqueta} no puede ser negativo.`).max(max, `${etiqueta} es demasiado alto.`);
const anioValido = z.number("El año no es válido.").int("El año no es válido.").min(2000, "El año no es válido.").max(2100, "El año no es válido.");
const mesValido = z.number("El mes no es válido.").int("El mes no es válido.").min(1, "El mes no es válido.").max(12, "El mes no es válido.");
const decimal = (etiqueta: string, max: number) =>
  z.number().min(0, `${etiqueta} no puede ser negativo.`).max(max, `${etiqueta} es demasiado alto.`);

const TIPOS_CARBON = ORDEN_TIPOS_CARBON as [TipoCarbon, ...TipoCarbon[]];
const ESTADOS_TRABAJADOR = ["BAJO_TIERRA", "SUPERFICIE", "INCAPACITADO", "REUBICADO", "RETIRADO"] as const;
const ESTADOS_REQUERIMIENTO = ["PENDIENTE", "EN_CURSO", "CUMPLIDO", "POR_VERIFICAR"] as const;
const ROLES = ["SUPERADMIN", "ADMIN", "VISUALIZADOR", "OPERADOR"] as const;

/** La fecha de un registro no puede ser futura ni de hace más de 60 días. */
function validarFechaDeRegistro(valor: string) {
  const hoy = hoyEnColombia();
  if (valor > hoy) throw new ErrorDeAccion("La fecha no puede ser posterior a hoy.");
  const limite = new Date(Date.parse(hoy) - 60 * 86_400_000).toISOString().slice(0, 10);
  if (valor < limite) throw new ErrorDeAccion("Para registros de hace más de 60 días, hable con ingeniería.");
}

// Consultas (solo lectura)

/**
 * Vuelve a cargar lo que el usuario puede ver, con lo que otros registraron después de que abrió la página.
 * Es la misma carga del inicio de sesión: cada rol recibe solo lo suyo.
 */
export async function recargarDatos(): Promise<Resultado<DatosApp>> {
  return conPermiso(() => true, (u) => cargarDatos(u));
}

/** Producción y despachos anteriores a la carga inicial, para "Todo el histórico". Solo lectura. */
export async function cargarHistorico(antesDe: string): Promise<Resultado<Historico>> {
  return conPermiso(puedeConsultar, async () => cargarHistoricoAntesDe(fecha.parse(antesDe)));
}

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

/**
 * Declara varios meses de regalías de una mina a la vez, o deshace la declaración (vuelve a pendiente).
 * Para declarar, cada mes debe haber terminado y tener su soporte en PDF. Las toneladas no cambian:
 * se declara lo que está en su revisión actual, y el valor en pesos sale del precio base de la UPME.
 */
export async function cambiarEstadoRegalias(
  idsCrudos: string[],
  estadoCrudo: "DECLARADO" | "PENDIENTE",
): Promise<Resultado<{ minaId: string; cambios: { id: string; estado: "DECLARADO" | "PENDIENTE"; mes: number; anio: number }[] }>> {
  return conPermiso(
    puedeEditar,
    async () => {
      const ids = z.array(z.string().min(1)).min(1, "Elija al menos un mes.").max(24).parse(idsCrudos);
      const estado = z.enum(["DECLARADO", "PENDIENTE"]).parse(estadoCrudo);
      const filas = await db.regalia.findMany({ where: { id: { in: ids } }, include: { archivoSoporte: { select: { regaliaId: true } } } });
      if (filas.length !== ids.length) throw new ErrorDeAccion("Alguno de los meses ya no existe. Actualice la página.");
      const minaId = filas[0].minaId;
      if (filas.some((f) => f.minaId !== minaId)) throw new ErrorDeAccion("Los meses deben ser de la misma mina.");
      if (estado === "DECLARADO") {
        const hoy = hoyEnColombia();
        const [anioHoy, mesHoy] = [Number(hoy.slice(0, 4)), Number(hoy.slice(5, 7))];
        const enCurso = filas.find((f) => f.anio > anioHoy || (f.anio === anioHoy && f.mes >= mesHoy));
        if (enCurso) throw new ErrorDeAccion("Un mes se declara cuando ya terminó.");
        if (filas.some((f) => !f.archivoSoporte)) throw new ErrorDeAccion("Cada mes necesita su soporte en PDF antes de declararlo.");
      }
      await db.regalia.updateMany({ where: { id: { in: ids } }, data: { estado } });
      return { minaId, cambios: filas.map((f) => ({ id: f.id, estado, mes: f.mes, anio: f.anio })) };
    },
    {
      accion: estadoCrudo === "DECLARADO" ? "Declaró regalías" : "Deshizo una declaración de regalías",
      detalle: async (r) => `${await nombreMina(r.minaId)}: ${r.cambios.map((c) => `${c.mes}/${c.anio}`).join(", ")}`,
    },
  );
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

/** Deja la mina sin meta de producción (por ejemplo, mientras está en mantenimiento). */
export async function quitarMeta(minaId: string): Promise<Resultado<string>> {
  return conPermiso(
    puedeEditarMeta,
    async () => {
      const m = id.parse(minaId);
      await db.metaProduccion.deleteMany({ where: { minaId: m } });
      return m;
    },
    { accion: "Quitó la meta de producción", detalle: async (m) => `${await nombreMina(m)}` },
  );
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

/** Corrige el nombre o la cédula de un trabajador (por ejemplo, un error al agregarlo). */
export async function editarDatosTrabajador(trabajadorId: string, entrada: { nombre: string; cedula: string }): Promise<Resultado<Trabajador>> {
  let antes = "";
  return conPermiso(
    puedeEditar,
    async () => {
      const d = z
        .object({
          nombre: texto("el nombre completo", 120),
          cedula: z.string().trim().regex(/^\d{5,12}$/, "La cédula debe tener solo números (5 a 12 dígitos)."),
        })
        .parse(entrada);
      const previo = await db.trabajador.findUniqueOrThrow({ where: { id: trabajadorId } });
      antes = `${previo.nombre} (cédula ${previo.cedula})`;
      const fila = await sinRepetidos(
        () => db.trabajador.update({ where: { id: trabajadorId }, data: d }),
        `Ya existe un trabajador con la cédula ${d.cedula}.`,
      );
      return mapa.aTrabajador(fila);
    },
    { accion: "Corrigió los datos de un trabajador", detalle: (t) => `${antes} → ${t.nombre} (cédula ${t.cedula})` },
  );
}

export async function cambiarEstadoTrabajador(trabajadorId: string, estado: EstadoTrabajador): Promise<Resultado<Trabajador>> {
  return conPermiso(puedeEditar, async () => {
    const e: EstadoTrabajador = z.enum(ESTADOS_TRABAJADOR).parse(estado);
    return mapa.aTrabajador(await db.trabajador.update({ where: { id: trabajadorId }, data: { estado: e } }));
  }, { accion: "Cambió el estado de un trabajador", detalle: (t) => `${t.nombre}: ${t.estado}` });
}

// Usuarios

export async function crearUsuario(entrada: EntradaUsuario): Promise<Resultado<Usuario>> {
  return conPermiso(puedeGestionarUsuarios, async (u) => {
    const d = z
      .object({
        nombre: texto("el nombre", 120),
        email: z.string().trim().toLowerCase().email("El correo no es válido."),
        rol: z.enum(ROLES),
        cargo: texto("el cargo", 120),
        minaId: z.string().optional(),
        password: contrasenaNueva,
      })
      .parse(entrada);
    if (d.rol === "SUPERADMIN" && u.rol !== "SUPERADMIN") {
      throw new ErrorDeAccion("Solo un superadministrador puede crear otro superadministrador.");
    }
    const passwordHash = await hashPassword(d.password);
    const fila = await sinRepetidos(
      () =>
        db.usuario.create({
          data: {
            nombre: d.nombre,
            email: d.email,
            rol: d.rol,
            cargo: d.cargo,
            minaId: d.rol === "OPERADOR" && d.minaId ? d.minaId : null,
            passwordHash,
          },
        }),
      `Ya existe un usuario con el correo ${d.email}.`,
    );
    return mapa.aUsuario(fila);
  }, { accion: "Creó un usuario", detalle: (u) => `${u.nombre} (${u.email}), rol ${u.rol}` });
}

const contrasenaNueva = z
  .string()
  .min(10, "La contraseña debe tener al menos 10 caracteres.")
  .max(72, "La contraseña es demasiado larga (máximo 72 caracteres).");

/** Cualquier usuario cambia su propia contraseña. Sus otras sesiones abiertas se cierran. */
export async function cambiarMiContrasena(actual: string, nueva: string): Promise<Resultado<true>> {
  return conPermiso(
    () => true,
    async (u) => {
      const a = z.string().min(1, "Escriba su contraseña actual.").max(200).parse(actual);
      const n = contrasenaNueva.parse(nueva);
      const error = await cambiarContrasenaPropia(u.id, a, n);
      if (error) throw new ErrorDeAccion(error);
      return true as const;
    },
    { accion: "Cambió su contraseña" },
  );
}

/** El administrador asigna una contraseña nueva a otro usuario (por ejemplo, si la olvidó). Cierra todas sus sesiones. */
export async function restablecerContrasena(usuarioId: string, nueva: string): Promise<Resultado<true>> {
  return conPermiso(puedeGestionarUsuarios, async (u) => {
    const n = contrasenaNueva.parse(nueva);
    if (usuarioId === u.id) throw new ErrorDeAccion("Para su propia contraseña use «Cambiar contraseña», arriba a la derecha.");
    const destino = await db.usuario.findUnique({ where: { id: usuarioId } });
    if (!destino) throw new ErrorDeAccion("El usuario no existe.");
    if (destino.rol === "SUPERADMIN" && u.rol !== "SUPERADMIN") {
      throw new ErrorDeAccion("Solo un superadministrador puede cambiar a otro superadministrador.");
    }
    await db.$transaction([
      db.usuario.update({ where: { id: usuarioId }, data: { passwordHash: await hashPassword(n) } }),
      db.sesion.deleteMany({ where: { usuarioId } }),
      // Restablecer quita también sus huellas: sirve cuando perdió el celular.
      db.llaveAcceso.deleteMany({ where: { usuarioId } }),
      // Si estaba bloqueado por intentos fallidos, ya puede entrar con la nueva.
      db.intentoIngreso.deleteMany({ where: { clave: `correo:${destino.email}` } }),
    ]);
    return true as const;
  }, { accion: "Restableció la contraseña de otro usuario", detalle: async () => (await db.usuario.findUnique({ where: { id: usuarioId }, select: { nombre: true } }))?.nombre ?? usuarioId });
}

export async function cambiarActivoUsuario(usuarioId: string, activo: boolean): Promise<Resultado<Usuario>> {
  return conPermiso(puedeGestionarUsuarios, async (u) => {
    const a = z.boolean().parse(activo);
    if (usuarioId === u.id) throw new ErrorDeAccion("No puede desactivar su propio usuario.");
    const destino = await db.usuario.findUnique({ where: { id: usuarioId } });
    if (!destino) throw new ErrorDeAccion("El usuario no existe.");
    if (destino.rol === "SUPERADMIN" && u.rol !== "SUPERADMIN") {
      throw new ErrorDeAccion("Solo un superadministrador puede cambiar a otro superadministrador.");
    }
    const [fila] = await db.$transaction([
      db.usuario.update({ where: { id: usuarioId }, data: { activo: a } }),
      // Al desactivar, se cierran sus sesiones abiertas.
      ...(a ? [] : [db.sesion.deleteMany({ where: { usuarioId } })]),
    ]);
    return mapa.aUsuario(fila);
  }, { accion: "Cambió el acceso de un usuario", detalle: (u) => `${u.nombre}: ${u.activo ? "activado" : "desactivado"}` });
}
