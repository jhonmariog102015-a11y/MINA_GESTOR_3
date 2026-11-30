import "server-only";
import { connection } from "next/server";
import { db } from "./db";
import * as mapa from "./mapeo";
import { hoyEnColombia } from "@/lib/fechas";
import { puedeConsultar, puedeGestionarUsuarios } from "@/lib/permisos";
import type { DatosApp, Empresa, UsuarioSesion } from "@/lib/types";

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
  const [empresa, titulos, minas] = await Promise.all([
    cargarEmpresa(),
    db.titulo.findMany({ where: { activo: true }, orderBy: { codigo: "asc" } }),
    db.mina.findMany({ where: { activo: true }, orderBy: { creado: "asc" } }),
  ]);

  const base: DatosApp = {
    hoy,
    empresa,
    titulos: titulos.map(mapa.aTitulo),
    minas: minas.map(mapa.aMina),
    trabajadores: [],
    produccion: [],
    despachos: [],
    regalias: [],
    metas: [],
    nominas: [],
    ajustes: [],
    requerimientos: [],
    preciosBase: [],
    usuarios: [],
  };

  if (!puedeConsultar(usuario.rol)) {
    // Encargados de registro: solo su mina (o todas si es de acopio, para registrar despachos).
    if (usuario.minaId) base.minas = base.minas.filter((m) => m.id === usuario.minaId);
    return base;
  }

  const [trabajadores, produccion, despachos, regalias, metas, nominas, ajustes, requerimientos, precios, historial, usuarios] =
    await Promise.all([
      db.trabajador.findMany({ orderBy: { nombre: "asc" } }),
      db.produccionTurno.findMany(),
      db.despacho.findMany(),
      db.regalia.findMany(),
      db.metaProduccion.findMany(),
      db.nominaMes.findMany(),
      db.ajusteMargen.findMany(),
      db.requerimientoANM.findMany({ orderBy: { fecha: "desc" } }),
      db.precioBaseRegalia.findMany({ orderBy: [{ anio: "asc" }, { trimestre: "asc" }] }),
      db.cambioRegistro.findMany(),
      puedeGestionarUsuarios(usuario.rol) ? db.usuario.findMany({ orderBy: { creado: "asc" } }) : Promise.resolve([]),
    ]);

  const h = mapa.agruparHistorial(historial);
  return {
    ...base,
    trabajadores: trabajadores.map(mapa.aTrabajador),
    produccion: produccion.map((p) => mapa.aProduccion(p, h)),
    despachos: despachos.map((d) => mapa.aDespacho(d, h)),
    regalias: regalias.map((r) => mapa.aRegalia(r, h)),
    metas: metas.map(mapa.aMeta),
    nominas: nominas.map((n) => mapa.aNomina(n, h)),
    ajustes: ajustes.map((a) => ({ id: a.id, minaId: a.minaId, anio: a.anio, mes: a.mes, concepto: a.concepto, valor: a.valor })),
    requerimientos: requerimientos.map(mapa.aRequerimiento),
    preciosBase: precios.map(mapa.aPrecioBase),
    usuarios: usuarios.map(mapa.aUsuario),
  };
}
