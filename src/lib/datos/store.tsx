"use client";

// Datos de la aplicación en el navegador. Llegan del servidor al iniciar sesión y cada cambio se guarda
// con una acción del servidor: solo si se guardó, se actualiza la pantalla con lo que devolvió la base.

import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAviso } from "@/components/ui/toast";
import { INICIO_HISTORICO } from "@/lib/fechas";
// Dentro de DatosProvider el nombre `acciones` lo ocupan las acciones del navegador; ahí se usa `servidor`.
import * as acciones from "@/server/acciones";
import * as servidor from "@/server/acciones";
import type { Resultado } from "@/lib/resultado";
import type {
  EntradaAjuste,
  EntradaDespacho,
  EntradaMina,
  EntradaNomina,
  EntradaProduccion,
  EntradaRequerimiento,
  EntradaTitulo,
  EntradaTrabajador,
  EntradaUsuario,
} from "@/lib/entradas";
import type { DatosApp, Empresa, EstadoRequerimiento, EstadoTrabajador, MetaProduccion } from "@/lib/types";

/** Reemplaza (o agrega) un elemento de una lista por su clave. */
function reemplazar<T>(lista: T[], nuevo: T, clave: (x: T) => string): T[] {
  const k = clave(nuevo);
  const existe = lista.some((x) => clave(x) === k);
  return existe ? lista.map((x) => (clave(x) === k ? nuevo : x)) : [...lista, nuevo];
}

const porId = (x: { id: string }) => x.id;

function crearAcciones(
  ejecutar: <T>(llamada: () => Promise<Resultado<T>>, aplicar: (dato: T, d: DatosApp) => DatosApp) => Promise<boolean>,
) {
  return {
    registrarProduccion: (entrada: EntradaProduccion) =>
      ejecutar(() => acciones.registrarProduccion(entrada), (p, d) => ({ ...d, produccion: [...d.produccion, p] })),
    registrarDespacho: (entrada: EntradaDespacho) =>
      ejecutar(() => acciones.registrarDespacho(entrada), (x, d) => ({ ...d, despachos: [...d.despachos, x] })),
    corregirProduccion: (id: string, cambios: { cochesCarbon: number; cochesPena: number }, motivo: string) =>
      ejecutar(() => acciones.corregirProduccion(id, cambios, motivo), (p, d) => ({ ...d, produccion: reemplazar(d.produccion, p, porId) })),
    corregirDespacho: (id: string, cambios: { viajes: number; toneladas: number; cenizasPct: number }, motivo: string) =>
      ejecutar(() => acciones.corregirDespacho(id, cambios, motivo), (x, d) => ({ ...d, despachos: reemplazar(d.despachos, x, porId) })),
    corregirRegalia: (id: string, cambios: { toneladasDeclaradas: number }, motivo: string) =>
      ejecutar(() => acciones.corregirRegalia(id, cambios, motivo), (r, d) => ({ ...d, regalias: reemplazar(d.regalias, r, porId) })),
    subirSoporteRegalia: (regaliaId: string, formulario: FormData) =>
      ejecutar(() => acciones.subirSoporteRegalia(regaliaId, formulario), (s, d) => ({
        ...d,
        regalias: d.regalias.map((r) => (r.id === s.regaliaId ? { ...r, soporte: s.nombre } : r)),
      })),
    guardarMeta: (meta: MetaProduccion) =>
      ejecutar(() => acciones.guardarMeta(meta), (m, d) => ({ ...d, metas: reemplazar(d.metas, m, (x) => x.minaId) })),
    subirNomina: (entrada: EntradaNomina) =>
      ejecutar(() => acciones.subirNomina(entrada), (n, d) => ({ ...d, nominas: reemplazar(d.nominas, n, porId) })),
    cambiarPrecio: (minaId: string, precio: number) =>
      ejecutar(() => acciones.cambiarPrecioTonelada(minaId, precio), (m, d) => ({ ...d, minas: reemplazar(d.minas, m, porId) })),
    agregarAjuste: (entrada: EntradaAjuste) =>
      ejecutar(() => acciones.agregarAjuste(entrada), (a, d) => ({ ...d, ajustes: [...d.ajustes, a] })),
    quitarAjuste: (id: string) =>
      ejecutar(() => acciones.quitarAjuste(id), (quitado, d) => ({ ...d, ajustes: d.ajustes.filter((a) => a.id !== quitado) })),
    cambiarPrecioBase: (anio: number, trimestre: 1 | 2 | 3 | 4, precio: number) =>
      ejecutar(() => acciones.cambiarPrecioBase(anio, trimestre, precio), (p, d) => ({
        ...d,
        preciosBase: reemplazar(d.preciosBase, p, (x) => `${x.anio}-${x.trimestre}`),
      })),
    agregarRequerimiento: (entrada: EntradaRequerimiento) =>
      ejecutar(() => acciones.agregarRequerimiento(entrada), (r, d) => ({ ...d, requerimientos: [r, ...d.requerimientos] })),
    cambiarEstadoRequerimiento: (id: string, estado: EstadoRequerimiento) =>
      ejecutar(() => acciones.cambiarEstadoRequerimiento(id, estado), (r, d) => ({ ...d, requerimientos: reemplazar(d.requerimientos, r, porId) })),
    actualizarEmpresa: (cambios: Partial<Empresa>) =>
      ejecutar(() => acciones.actualizarEmpresa(cambios), (e, d) => ({ ...d, empresa: e })),
    crearTitulo: (entrada: EntradaTitulo) =>
      ejecutar(() => acciones.crearTitulo(entrada), (t, d) => ({ ...d, titulos: [...d.titulos, t] })),
    crearMina: (tituloId: string, entrada: EntradaMina) =>
      ejecutar(() => acciones.crearMina(tituloId, entrada), (m, d) => ({ ...d, minas: [...d.minas, m] })),
    editarMina: (id: string, entrada: Partial<EntradaMina>) =>
      ejecutar(() => acciones.editarMina(id, entrada), (m, d) => ({ ...d, minas: reemplazar(d.minas, m, porId) })),
    agregarTrabajador: (entrada: EntradaTrabajador) =>
      ejecutar(() => acciones.agregarTrabajador(entrada), (t, d) => ({ ...d, trabajadores: [...d.trabajadores, t] })),
    cambiarEstadoTrabajador: (id: string, estado: EstadoTrabajador) =>
      ejecutar(() => acciones.cambiarEstadoTrabajador(id, estado), (t, d) => ({ ...d, trabajadores: reemplazar(d.trabajadores, t, porId) })),
    crearUsuario: (entrada: EntradaUsuario) =>
      ejecutar(() => acciones.crearUsuario(entrada), (u, d) => ({ ...d, usuarios: [...d.usuarios, u] })),
    cambiarActivoUsuario: (id: string, activo: boolean) =>
      ejecutar(() => acciones.cambiarActivoUsuario(id, activo), (u, d) => ({ ...d, usuarios: reemplazar(d.usuarios, u, porId) })),
  };
}

type Acciones = ReturnType<typeof crearAcciones>;

interface Historico {
  /** Pide al servidor la producción y los despachos anteriores a la carga inicial (una sola vez). */
  cargarHistorico: () => Promise<void>;
  cargandoHistorico: boolean;
}

const DatosContext = createContext<(DatosApp & Acciones & Historico) | null>(null);

export function DatosProvider({ inicial, children }: { inicial: DatosApp; children: React.ReactNode }) {
  const [datos, setDatos] = useState<DatosApp>(inicial);
  const avisar = useAviso();
  const router = useRouter();

  const ejecutar = useCallback(
    async <T,>(llamada: () => Promise<Resultado<T>>, aplicar: (dato: T, d: DatosApp) => DatosApp) => {
      let resultado: Resultado<T>;
      try {
        resultado = await llamada();
      } catch {
        avisar("No hubo conexión con el servidor. Revise el internet e intente de nuevo.");
        return false;
      }
      if (!resultado.ok) {
        avisar(resultado.error);
        if (resultado.error.startsWith("Su sesión terminó")) router.push("/?sesion=expirada");
        return false;
      }
      const dato = resultado.dato;
      setDatos((d) => aplicar(dato, d));
      return true;
    },
    [avisar, router],
  );

  // Histórico: al entrar solo llegan los últimos meses; lo anterior se pide una vez, cuando hace falta.
  const [cargandoHistorico, setCargandoHistorico] = useState(false);
  const pedido = useRef(false);
  const cargarHistorico = useCallback(async () => {
    if (pedido.current || datos.cargadoDesde <= INICIO_HISTORICO) return;
    pedido.current = true;
    setCargandoHistorico(true);
    const antesDe = datos.cargadoDesde;
    const ok = await ejecutar(
      () => servidor.cargarHistorico(antesDe),
      (h, d) => ({
        ...d,
        cargadoDesde: INICIO_HISTORICO,
        produccion: [...h.produccion, ...d.produccion],
        despachos: [...h.despachos, ...d.despachos],
      }),
    );
    if (!ok) pedido.current = false; // se puede reintentar al volver a elegir el período
    setCargandoHistorico(false);
  }, [datos.cargadoDesde, ejecutar]);

  const acciones = useMemo(() => crearAcciones(ejecutar), [ejecutar]);
  const valor = useMemo(
    () => ({ ...datos, ...acciones, cargarHistorico, cargandoHistorico }),
    [datos, acciones, cargarHistorico, cargandoHistorico],
  );
  return <DatosContext.Provider value={valor}>{children}</DatosContext.Provider>;
}

export function useDatos() {
  const ctx = useContext(DatosContext);
  if (!ctx) throw new Error("useDatos debe usarse dentro de <DatosProvider>");
  return ctx;
}
