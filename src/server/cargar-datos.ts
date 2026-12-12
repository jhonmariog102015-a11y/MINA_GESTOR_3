import "server-only";
import { connection } from "next/server";
import { db } from "./db";
import * as mapa from "./mapeo";
import { hoyEnColombia, inicioCargaInicial, sumarDias } from "@/lib/fechas";
import { puedeConsultar, puedeGestionarUsuarios, puedeVerFinanzas, puedeVerObservacionesTrabajador } from "@/lib/permisos";
import type { DatosApp, Despacho, Empresa, NovedadTurno, ProduccionTurno, UsuarioSesion } from "@/lib/types";

const EMPRESA_VACIA: Empresa = {
  razonSocial: "Empresa sin configurar",
  nombreCorto: "Empresa",
  nit: "",
  actividad: "",
  domicilio: "",
  representanteLegal: "",
  logoUrl: null,
  portadaUrl: null,
};

/** Datos públicos de la empresa (logo y portada para el inicio de sesión). */
export async function cargarEmpresa(): Promise<Empresa> {
  // SQLite responde de inmediato: sin esto la consulta quedaría congelada en la compilación.
  await connection();
  const fila = await db.empresa.findUnique({ where: { id: 1 } });
  return fila ? mapa.aEmpresa(fila) : EMPRESA_VACIA;
}

/**
 * Carga lo que el usuario puede ver, según su rol. Lo que no puede ver no sale del servidor:
 * los encargados solo reciben las minas; solo quien gestiona usuarios recibe la lista de usuarios.
 */
export async function cargarDatos(usuario: UsuarioSesion): Promise<DatosApp> {
  const hoy = hoyEnColombia();
  // Producción y despachos: solo los últimos meses. Es lo que más crece (un registro por turno y mina);
  // el histórico anterior se pide con la acción cargarHistorico cuando alguien lo consulta.
  const desde = inicioCargaInicial(hoy);
  const [empresa, titulos, minas] = await Promise.all([
    cargarEmpresa(),
    db.titulo.findMany({ where: { activo: true }, orderBy: { codigo: "asc" } }),
    db.mina.findMany({ where: { activo: true }, orderBy: { creado: "asc" } }),
  ]);

  const base: DatosApp = {
    hoy,
    generadoEn: Date.now(),
    cargadoDesde: desde,
    empresa,
    titulos: titulos.map(mapa.aTitulo),
    // El precio de venta por tonelada es dato comercial: no sale del servidor para quien no ve finanzas.
    minas: minas.map((m) => (puedeVerFinanzas(usuario.rol) ? mapa.aMina(m) : { ...mapa.aMina(m), precioTonelada: 0 })),
    trabajadores: [],
    produccion: [],
    despachos: [],
    novedades: [],
    regalias: [],
    metas: [],
    nominas: [],
    ajustes: [],
    requerimientos: [],
    preciosBase: [],
    usuarios: [],
  };

  if (!puedeConsultar(usuario.rol)) {
    // Encargados de registro: solo su mina (o todas si es de acopio, para registrar despachos), con lo ya
    // registrado en la ventana de registro (60 días) para que el formulario muestre lo hecho y no se repita.
    const ventana = sumarDias(hoy, -60);
    if (usuario.minaId) {
      base.minas = base.minas.filter((m) => m.id === usuario.minaId);
      const [turnos, despachos, novedades] = await Promise.all([
        db.produccionTurno.findMany({ where: { minaId: usuario.minaId, fecha: { gte: ventana } } }),
        db.despacho.findMany({ where: { minaId: usuario.minaId, fecha: { gte: ventana } } }),
        db.novedadTurno.findMany({ where: { minaId: usuario.minaId, fecha: { gte: ventana } } }),
      ]);
      base.produccion = turnos.map((p) => mapa.aProduccion(p, new Map()));
      base.despachos = despachos.map((d) => mapa.aDespacho(d, new Map()));
      base.novedades = novedades.map(mapa.aNovedad);
    } else {
      // Acopio: los despachos de todas las minas, que son los que registra.
      const despachos = await db.despacho.findMany({ where: { fecha: { gte: ventana } } });
      base.despachos = despachos.map((d) => mapa.aDespacho(d, new Map()));
    }
    return base;
  }

  const [trabajadores, produccion, despachos, novedades, regalias, metas, nominas, ajustes, requerimientos, precios, soportes, historial, usuarios] =
    await Promise.all([
      db.trabajador.findMany({ orderBy: { nombre: "asc" } }),
      db.produccionTurno.findMany({ where: { fecha: { gte: desde } } }),
      db.despacho.findMany({ where: { fecha: { gte: desde } } }),
      db.novedadTurno.findMany({ where: { fecha: { gte: desde } } }),
      db.regalia.findMany(),
      db.metaProduccion.findMany(),
      db.nominaMes.findMany(),
      db.ajusteMargen.findMany(),
      db.requerimientoANM.findMany({ orderBy: { fecha: "desc" } }),
      db.precioBaseRegalia.findMany({ orderBy: [{ anio: "asc" }, { trimestre: "asc" }] }),
      // Cada cambio de producción o despacho se anota el día del registro o después, así que basta con los
      // cambios desde `desde`. Regalías y nóminas se cargan completas, con todo su historial.
      // Solo el nombre de los soportes en PDF; el archivo se descarga aparte cuando alguien lo abre.
      db.soporteRegalia.findMany({ select: { regaliaId: true, nombre: true } }),
      db.cambioRegistro.findMany({
        where: { OR: [{ fecha: { gte: desde } }, { entidad: { in: ["REGALIA", "NOMINA"] } }] },
      }),
      puedeGestionarUsuarios(usuario.rol) ? db.usuario.findMany({ orderBy: { creado: "asc" } }) : Promise.resolve([]),
    ]);

  const h = mapa.agruparHistorial(historial);
  const nombreSoporte = new Map(soportes.map((s) => [s.regaliaId, s.nombre]));
  return {
    ...base,
    // Las observaciones pueden tener datos de salud: no salen del servidor para quien no debe verlas.
    trabajadores: trabajadores.map((t) =>
      puedeVerObservacionesTrabajador(usuario.rol) ? mapa.aTrabajador(t) : { ...mapa.aTrabajador(t), observaciones: null },
    ),
    produccion: produccion.map((p) => mapa.aProduccion(p, h)),
    despachos: despachos.map((d) => mapa.aDespacho(d, h)),
    novedades: novedades.map(mapa.aNovedad),
    // "soporte" es el nombre del PDF guardado; los nombres de ejemplo sin archivo no se muestran.
    regalias: regalias.map((r) => ({ ...mapa.aRegalia(r, h), soporte: nombreSoporte.get(r.id) })),
    metas: metas.map(mapa.aMeta),
    nominas: nominas.map((n) => mapa.aNomina(n, h)),
    ajustes: ajustes.map((a) => ({ id: a.id, minaId: a.minaId, anio: a.anio, mes: a.mes, concepto: a.concepto, valor: a.valor })),
    requerimientos: requerimientos.map(mapa.aRequerimiento),
    preciosBase: precios.map(mapa.aPrecioBase),
    usuarios: usuarios.map(mapa.aUsuario),
  };
}

export interface Historico {
  produccion: ProduccionTurno[];
  despachos: Despacho[];
  novedades: NovedadTurno[];
}

/** Producción, despachos y novedades anteriores a `antesDe` (lo que no trae la carga inicial), con su historial de cambios. */
export async function cargarHistoricoAntesDe(antesDe: string): Promise<Historico> {
  const [produccion, despachos, novedades] = await Promise.all([
    db.produccionTurno.findMany({ where: { fecha: { lt: antesDe } } }),
    db.despacho.findMany({ where: { fecha: { lt: antesDe } } }),
    db.novedadTurno.findMany({ where: { fecha: { lt: antesDe } } }),
  ]);
  // Todo el historial de producción y despachos: el anterior a `antesDe` y también las correcciones recientes
  // de registros viejos (un turno de hace meses corregido hoy). Cada registro toma solo los suyos.
  const historial = await db.cambioRegistro.findMany({ where: { entidad: { in: ["PRODUCCION", "DESPACHO"] } } });
  const h = mapa.agruparHistorial(historial);
  return {
    produccion: produccion.map((p) => mapa.aProduccion(p, h)),
    despachos: despachos.map((d) => mapa.aDespacho(d, h)),
    novedades: novedades.map(mapa.aNovedad),
  };
}
