"use client";

// Datos de la aplicación en el navegador. Llegan del servidor al iniciar sesión y cada cambio se guarda
// con una acción del servidor: solo si se guardó, se actualiza la pantalla con lo que devolvió la base.

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { useAviso } from "@/components/ui/toast";
import { INICIO_HISTORICO } from "@/lib/fechas";
import { useSesion } from "@/lib/datos/sesion";
import {
  claveDe,
  guardarPendientes,
  interpretarPendientes,
  leerPendientes,
  leerPendientesCrudo,
  nuevoPendiente,
  porEnviar,
  suscribirPendientes,
  type NuevoRegistro,
  type Pendiente,
} from "@/lib/datos/pendientes";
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
import type { DatosApp, Empresa, EstadoRequerimiento, EstadoTrabajador, MetaProduccion, TipoCarbon } from "@/lib/types";

/** Reemplaza (o agrega) un elemento de una lista por su clave. */
function reemplazar<T>(lista: T[], nuevo: T, clave: (x: T) => string): T[] {
  const k = clave(nuevo);
  const existe = lista.some((x) => clave(x) === k);
  return existe ? lista.map((x) => (clave(x) === k ? nuevo : x)) : [...lista, nuevo];
}

const porId = (x: { id: string }) => x.id;

/** Cambio que se aplica a los datos de la pantalla cuando el servidor guardó un registro. */
type Aplicar = (d: DatosApp) => DatosApp;

/** Convierte la respuesta del servidor en el cambio a aplicar, conservando el tipo de cada registro. */
function aplicando<T>(r: Resultado<T>, aplicar: (dato: T, d: DatosApp) => DatosApp): Resultado<Aplicar> {
  return r.ok ? { ok: true, dato: (d) => aplicar(r.dato, d) } : r;
}

/**
 * Envía al servidor un registro del registro diario (producción, despacho o novedad de turno) y devuelve
 * el cambio para la pantalla. La clave hace seguro el reenvío: si el servidor ya lo había guardado, devuelve
 * ese mismo registro, y como se reemplaza por id (no se agrega), tampoco se ve dos veces.
 */
async function enviarRegistro(p: NuevoRegistro, clave: string): Promise<Resultado<Aplicar>> {
  switch (p.tipo) {
    case "produccion":
      return aplicando(await servidor.registrarProduccion({ ...p.entrada, clave }), (x, d) => ({ ...d, produccion: reemplazar(d.produccion, x, porId) }));
    case "despacho":
      return aplicando(await servidor.registrarDespacho({ ...p.entrada, clave }), (x, d) => ({ ...d, despachos: reemplazar(d.despachos, x, porId) }));
    case "novedad":
      return aplicando(await servidor.registrarNovedad({ ...p.entrada, clave }), (x, d) => ({ ...d, novedades: reemplazar(d.novedades, x, porId) }));
  }
}

/**
 * Con señal débil el celular "cree" que hay conexión y la petición puede quedarse esperando sin fin.
 * Pasado este tiempo, el registro se guarda en el celular y se reenvía después (la clave evita duplicarlo).
 */
const LIMITE_ENVIO_MS = 10_000;
const SIN_RESPUESTA = Symbol("sin respuesta");

function conLimite<T>(promesa: Promise<T>): Promise<T | typeof SIN_RESPUESTA> {
  return new Promise((resolver, rechazar) => {
    const reloj = setTimeout(() => resolver(SIN_RESPUESTA), LIMITE_ENVIO_MS);
    promesa.then(
      (v) => {
        clearTimeout(reloj);
        resolver(v);
      },
      (e) => {
        clearTimeout(reloj);
        rechazar(e);
      },
    );
  });
}

function crearAcciones(
  ejecutar: <T>(llamada: () => Promise<Resultado<T>>, aplicar: (dato: T, d: DatosApp) => DatosApp, sinAviso?: boolean) => Promise<boolean>,
) {
  return {
    registrarProduccion: (entrada: EntradaProduccion) =>
      ejecutar(() => acciones.registrarProduccion(entrada), (p, d) => ({ ...d, produccion: [...d.produccion, p] })),
    registrarDespacho: (entrada: EntradaDespacho) =>
      ejecutar(() => acciones.registrarDespacho(entrada), (x, d) => ({ ...d, despachos: [...d.despachos, x] })),
    corregirProduccion: (id: string, cambios: { cochesCarbon: number; cochesPena: number }, motivo: string) =>
      ejecutar(() => acciones.corregirProduccion(id, cambios, motivo), (p, d) => ({ ...d, produccion: reemplazar(d.produccion, p, porId) })),
    corregirDespacho: (id: string, cambios: { viajes: number; toneladas: number; cenizasPct: number; placa: string }, motivo: string) =>
      ejecutar(() => acciones.corregirDespacho(id, cambios, motivo), (x, d) => ({ ...d, despachos: reemplazar(d.despachos, x, porId) })),
    corregirNovedad: (id: string, cambios: Parameters<typeof acciones.corregirNovedad>[1], motivo: string) =>
      ejecutar(() => acciones.corregirNovedad(id, cambios, motivo), (n, d) => ({ ...d, novedades: reemplazar(d.novedades, n, porId) })),
    borrarNovedad: (id: string, motivo: string) =>
      ejecutar(() => acciones.borrarNovedad(id, motivo), (borrada, d) => ({ ...d, novedades: d.novedades.filter((n) => n.id !== borrada) })),
    corregirRegalia: (id: string, cambios: { toneladasDeclaradas: number }, motivo: string) =>
      ejecutar(() => acciones.corregirRegalia(id, cambios, motivo), (r, d) => ({ ...d, regalias: reemplazar(d.regalias, r, porId) })),
    /** `sinAviso`: la pantalla muestra el error en su sitio (no se repite en el aviso general). */
    cambiarEstadoRegalias: (ids: string[], estado: "DECLARADO" | "PENDIENTE", sinAviso = false) =>
      ejecutar(
        () => acciones.cambiarEstadoRegalias(ids, estado),
        (r, d) => ({
          ...d,
          regalias: d.regalias.map((x) => {
            const c = r.cambios.find((y) => y.id === x.id);
            return c ? { ...x, estado: c.estado } : x;
          }),
        }),
        sinAviso,
      ),
    subirSoporteRegalia: (regaliaId: string, formulario: FormData, sinAviso = false) =>
      ejecutar(
        () => acciones.subirSoporteRegalia(regaliaId, formulario),
        (s, d) => ({
          ...d,
          regalias: d.regalias.map((r) => (r.id === s.regaliaId ? { ...r, soporte: s.nombre } : r)),
        }),
        sinAviso,
      ),
    guardarMeta: (meta: MetaProduccion) =>
      ejecutar(() => acciones.guardarMeta(meta), (m, d) => ({ ...d, metas: reemplazar(d.metas, m, (x) => x.minaId) })),
    quitarMeta: (minaId: string) =>
      ejecutar(() => acciones.quitarMeta(minaId), (quitada, d) => ({ ...d, metas: d.metas.filter((x) => x.minaId !== quitada) })),
    subirNomina: (entrada: EntradaNomina) =>
      ejecutar(() => acciones.subirNomina(entrada), (n, d) => ({ ...d, nominas: reemplazar(d.nominas, n, porId) })),
    cambiarPrecio: (minaId: string, precio: number) =>
      ejecutar(() => acciones.cambiarPrecioTonelada(minaId, precio), (m, d) => ({ ...d, minas: reemplazar(d.minas, m, porId) })),
    agregarAjuste: (entrada: EntradaAjuste) =>
      ejecutar(() => acciones.agregarAjuste(entrada), (a, d) => ({ ...d, ajustes: [...d.ajustes, a] })),
    quitarAjuste: (id: string) =>
      ejecutar(() => acciones.quitarAjuste(id), (quitado, d) => ({ ...d, ajustes: d.ajustes.filter((a) => a.id !== quitado) })),
    cambiarPrecioBase: (anio: number, trimestre: 1 | 2 | 3 | 4, tipoCarbon: TipoCarbon, precio: number) =>
      ejecutar(() => acciones.cambiarPrecioBase(anio, trimestre, tipoCarbon, precio), (p, d) => ({
        ...d,
        preciosBase: reemplazar(d.preciosBase, p, (x) => `${x.anio}-${x.trimestre}-${x.tipoCarbon}`),
      })),
    agregarRequerimiento: (entrada: EntradaRequerimiento) =>
      ejecutar(() => acciones.agregarRequerimiento(entrada), (r, d) => ({ ...d, requerimientos: [r, ...d.requerimientos] })),
    cambiarEstadoRequerimiento: (id: string, estado: EstadoRequerimiento) =>
      ejecutar(() => acciones.cambiarEstadoRequerimiento(id, estado), (r, d) => ({ ...d, requerimientos: reemplazar(d.requerimientos, r, porId) })),
    actualizarEmpresa: (cambios: Partial<Empresa>) =>
      ejecutar(() => acciones.actualizarEmpresa(cambios), (e, d) => ({ ...d, empresa: e })),
    crearTitulo: (entrada: EntradaTitulo) =>
      ejecutar(() => acciones.crearTitulo(entrada), (t, d) => ({ ...d, titulos: [...d.titulos, t] })),
    editarTitulo: (id: string, entrada: EntradaTitulo) =>
      ejecutar(() => acciones.editarTitulo(id, entrada), (t, d) => ({ ...d, titulos: reemplazar(d.titulos, t, porId) })),
    crearMina: (tituloId: string, entrada: EntradaMina) =>
      ejecutar(() => acciones.crearMina(tituloId, entrada), (m, d) => ({ ...d, minas: [...d.minas, m] })),
    editarMina: (id: string, entrada: Partial<EntradaMina>) =>
      ejecutar(() => acciones.editarMina(id, entrada), (m, d) => ({ ...d, minas: reemplazar(d.minas, m, porId) })),
    agregarTrabajador: (entrada: EntradaTrabajador) =>
      ejecutar(() => acciones.agregarTrabajador(entrada), (t, d) => ({ ...d, trabajadores: [...d.trabajadores, t] })),
    cambiarEstadoTrabajador: (id: string, estado: EstadoTrabajador) =>
      ejecutar(() => acciones.cambiarEstadoTrabajador(id, estado), (t, d) => ({ ...d, trabajadores: reemplazar(d.trabajadores, t, porId) })),
    editarDatosTrabajador: (id: string, entrada: { nombre: string; cedula: string }) =>
      ejecutar(() => acciones.editarDatosTrabajador(id, entrada), (t, d) => ({ ...d, trabajadores: reemplazar(d.trabajadores, t, porId) })),
    editarObservacionesTrabajador: (id: string, observaciones: string) =>
      ejecutar(() => acciones.editarObservacionesTrabajador(id, observaciones), (t, d) => ({ ...d, trabajadores: reemplazar(d.trabajadores, t, porId) })),
    crearUsuario: (entrada: EntradaUsuario) =>
      ejecutar(() => acciones.crearUsuario(entrada), (u, d) => ({ ...d, usuarios: [...d.usuarios, u] })),
    cambiarActivoUsuario: (id: string, activo: boolean) =>
      ejecutar(() => acciones.cambiarActivoUsuario(id, activo), (u, d) => ({ ...d, usuarios: reemplazar(d.usuarios, u, porId) })),
  };
}

type Acciones = ReturnType<typeof crearAcciones>;

interface Historico {
  /** Pide al servidor la producción, los despachos y las novedades anteriores a la carga inicial (una sola vez). */
  cargarHistorico: () => Promise<void>;
  cargandoHistorico: boolean;
}

interface Actualizacion {
  /** Vuelve a pedir los datos al servidor para ver lo que otros registraron. */
  actualizar: () => Promise<void>;
  actualizando: boolean;
  /** Hora (ms) de la última vez que llegaron los datos del servidor. */
  actualizadoEn: number;
}

/** Cada cuánto se actualizan solos los datos mientras la página está a la vista. */
const CADA_CUANTO_ACTUALIZAR = 5 * 60_000;
/** Al volver a la pestaña, se actualiza si los datos tienen más de esto. */
const ANTIGUEDAD_PARA_ACTUALIZAR = 60_000;

/**
 * Une los datos recién llegados con lo que ya estaba: si se había pedido el histórico,
 * se conservan los registros anteriores a la carga nueva (que solo trae los últimos meses).
 */
function unirConHistorico(actual: DatosApp, nuevo: DatosApp): DatosApp {
  if (actual.cargadoDesde >= nuevo.cargadoDesde) return nuevo;
  const viejos = <T extends { fecha: string }>(lista: T[]) => lista.filter((x) => x.fecha < nuevo.cargadoDesde);
  return {
    ...nuevo,
    cargadoDesde: actual.cargadoDesde,
    produccion: [...viejos(actual.produccion), ...nuevo.produccion],
    despachos: [...viejos(actual.despachos), ...nuevo.despachos],
    novedades: [...viejos(actual.novedades), ...nuevo.novedades],
  };
}

interface SinSenal {
  /** Registros guardados en el celular que aún no llegan al servidor (incluye los rechazados). */
  pendientes: Pendiente[];
  registrarOGuardar: (p: NuevoRegistro) => Promise<"enviado" | "pendiente" | "error">;
  /** Envía lo guardado. Devuelve "sin-senal" si no se pudo intentar o no hubo respuesta. */
  enviarPendientes: () => Promise<"listo" | "sin-senal">;
  /** Hora (ms) del último intento de envío de lo guardado, o null si aún no se ha intentado. */
  ultimoIntento: number | null;
  /** Vuelve a intentar un registro que el servidor rechazó (por ejemplo, después de que lo corrijan). */
  reintentarPendiente: (id: string) => Promise<void>;
  /** Borra del celular un registro rechazado. */
  descartarPendiente: (id: string) => void;
}

const DatosContext = createContext<(DatosApp & Acciones & Historico & SinSenal & Actualizacion) | null>(null);

export function DatosProvider({ inicial, children }: { inicial: DatosApp; children: React.ReactNode }) {
  const [datos, setDatos] = useState<DatosApp>(inicial);
  const avisar = useAviso();
  const router = useRouter();

  const ejecutar = useCallback(
    async <T,>(llamada: () => Promise<Resultado<T>>, aplicar: (dato: T, d: DatosApp) => DatosApp, sinAviso = false) => {
      let resultado: Resultado<T>;
      try {
        resultado = await llamada();
      } catch {
        if (!sinAviso) avisar("No hubo conexión con el servidor. Revise el internet e intente de nuevo.", "error");
        return false;
      }
      if (!resultado.ok) {
        const expirada = resultado.error.startsWith("Su sesión terminó");
        if (!sinAviso || expirada) avisar(resultado.error, "error");
        if (expirada) router.push("/?sesion=expirada");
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
        novedades: [...h.novedades, ...d.novedades],
      }),
    );
    if (!ok) pedido.current = false; // se puede reintentar al volver a elegir el período
    setCargandoHistorico(false);
  }, [datos.cargadoDesde, ejecutar]);

  // Actualización automática
  // Los datos llegan una vez al entrar. Para que el tablero no se quede viejo mientras está abierto,
  // se vuelven a pedir cada pocos minutos (solo con la página a la vista) y al volver a la pestaña.
  // Arranca con la hora del servidor, no con la del navegador: si no, un cambio de minuto entre que el servidor
  // pinta la página y el navegador la retoma hace que no coincidan (la hora de la campana) y React la vuelve a pintar.
  const [actualizadoEn, setActualizadoEn] = useState(inicial.generadoEn);
  const [actualizando, setActualizando] = useState(false);
  const actualizandoRef = useRef(false);
  const actualizar = useCallback(async () => {
    if (actualizandoRef.current || (typeof navigator !== "undefined" && !navigator.onLine)) return;
    actualizandoRef.current = true;
    setActualizando(true);
    try {
      const r = await servidor.recargarDatos();
      if (r.ok) {
        const nuevo = r.dato;
        setDatos((d) => unirConHistorico(d, nuevo));
        setActualizadoEn(Date.now());
      } else if (r.error.startsWith("Su sesión terminó")) {
        router.push("/?sesion=expirada");
      }
    } catch {
      // Sin conexión: se deja lo que hay y se intenta en la próxima vuelta.
    } finally {
      actualizandoRef.current = false;
      setActualizando(false);
    }
  }, [router]);

  const ultimaRef = useRef(actualizadoEn);
  useEffect(() => {
    ultimaRef.current = actualizadoEn;
  }, [actualizadoEn]);

  useEffect(() => {
    const siEstaVieja = (antiguedad: number) => {
      if (document.visibilityState === "visible" && Date.now() - ultimaRef.current >= antiguedad) void actualizar();
    };
    const alVolver = () => siEstaVieja(ANTIGUEDAD_PARA_ACTUALIZAR);
    const cadaRato = window.setInterval(() => siEstaVieja(CADA_CUANTO_ACTUALIZAR), 30_000);
    document.addEventListener("visibilitychange", alVolver);
    window.addEventListener("online", alVolver);
    return () => {
      window.clearInterval(cadaRato);
      document.removeEventListener("visibilitychange", alVolver);
      window.removeEventListener("online", alVolver);
    };
  }, [actualizar]);

  // Registros sin señal
  // Si al enviar un registro no hay conexión, se guarda en el celular y se envía solo al volver la señal.
  const { usuario } = useSesion();
  // La lista vive en el almacenamiento del navegador; en el servidor no hay pendientes.
  const crudo = useSyncExternalStore(suscribirPendientes, () => leerPendientesCrudo(usuario.id), () => "");
  const pendientes = useMemo(() => interpretarPendientes(crudo), [crudo]);
  const enviando = useRef(false);

  const actualizarPendientes = useCallback(
    (cambiar: (lista: Pendiente[]) => Pendiente[]) => guardarPendientes(usuario.id, cambiar(leerPendientes(usuario.id))),
    [usuario.id],
  );

  /** Envía un registro. "pendiente" = sin conexión o sin respuesta a tiempo: quedó guardado en el celular. */
  const registrarOGuardar = useCallback(
    async (p: NuevoRegistro): Promise<"enviado" | "pendiente" | "error"> => {
      const sinSenal = typeof navigator !== "undefined" && !navigator.onLine;
      // El id del pendiente es también la clave del envío: si este intento llega al servidor pero la respuesta
      // se pierde, el reenvío desde el celular devuelve el mismo registro en vez de crear otro.
      const pendiente = nuevoPendiente(p);
      let resultado: Resultado<Aplicar> | null = null;
      if (!sinSenal) {
        try {
          const r = await conLimite(enviarRegistro(p, claveDe(pendiente)));
          resultado = r === SIN_RESPUESTA ? null : r;
        } catch {
          resultado = null; // se cayó la conexión durante el envío
        }
      }
      if (!resultado) {
        actualizarPendientes((l) => [...l, pendiente]);
        return "pendiente";
      }
      if (!resultado.ok) {
        avisar(resultado.error, "error");
        if (resultado.error.startsWith("Su sesión terminó")) router.push("/?sesion=expirada");
        return "error";
      }
      setDatos(resultado.dato);
      return "enviado";
    },
    [actualizarPendientes, avisar, router],
  );

  const [ultimoIntento, setUltimoIntento] = useState<number | null>(null);

  /** Intenta enviar lo guardado en el celular, en el orden en que se registró. */
  const enviarPendientes = useCallback(async (): Promise<"listo" | "sin-senal"> => {
    if (enviando.current) return "listo";
    const lista = porEnviar(leerPendientes(usuario.id));
    if (lista.length === 0) return "listo";
    setUltimoIntento(Date.now());
    if (typeof navigator !== "undefined" && !navigator.onLine) return "sin-senal";
    enviando.current = true;
    let enviados = 0;
    let rechazados = 0;
    let estado: "listo" | "sin-senal" = "listo";
    try {
      for (const p of lista) {
        let r: Resultado<Aplicar>;
        try {
          // Con tiempo límite: si la petición sí llegó, el reenvío con la misma clave no duplica el registro.
          const respuesta = await conLimite(enviarRegistro(p, claveDe(p)));
          if (respuesta === SIN_RESPUESTA) {
            estado = "sin-senal";
            break;
          }
          r = respuesta;
        } catch {
          estado = "sin-senal";
          break; // sigue sin conexión: se reintenta más tarde
        }
        if (!r.ok && r.error.startsWith("Su sesión terminó")) {
          avisar("Hay registros guardados en el celular. Vuelva a iniciar sesión para enviarlos.", "error");
          break;
        }
        if (r.ok) {
          enviados++;
          actualizarPendientes((l) => l.filter((x) => x.id !== p.id));
          setDatos(r.dato);
        } else {
          // Rechazado (turno ya registrado, mina cerrada…): no se borra. Queda en "No se pudieron enviar"
          // con el motivo, hasta que el encargado lo vuelva a intentar o lo descarte.
          rechazados++;
          const motivo = r.error;
          actualizarPendientes((l) => l.map((x) => (x.id === p.id ? { ...x, rechazo: motivo } : x)));
        }
      }
    } finally {
      enviando.current = false;
    }
    if (enviados > 0) avisar(enviados === 1 ? "Se envió 1 registro que estaba guardado en el celular." : `Se enviaron ${enviados} registros que estaban guardados en el celular.`);
    if (rechazados > 0) {
      avisar(
        rechazados === 1
          ? "Un registro guardado en el celular no se pudo enviar. Revíselo en Registro diario."
          : `${rechazados} registros guardados en el celular no se pudieron enviar. Revíselos en Registro diario.`,
        "error",
      );
    }
    return estado;
  }, [usuario.id, actualizarPendientes, avisar]);

  const reintentarPendiente = useCallback(
    async (id: string) => {
      actualizarPendientes((l) => l.map((x) => (x.id === id ? { ...x, rechazo: undefined } : x)));
      await enviarPendientes();
    },
    [actualizarPendientes, enviarPendientes],
  );

  const descartarPendiente = useCallback(
    (id: string) => actualizarPendientes((l) => l.filter((x) => x.id !== id)),
    [actualizarPendientes],
  );

  useEffect(() => {
    // El primer intento espera a que la página termine de arrancar: una acción del servidor llamada
    // en el mismo instante en que carga la página puede fallar y dejaría el registro sin enviar.
    const inicial = window.setTimeout(() => void enviarPendientes(), 2_000);
    const alVolver = () => void enviarPendientes();
    window.addEventListener("online", alVolver);
    // Por si el celular no avisa que volvió la señal: se reintenta cada 30 segundos mientras haya pendientes.
    const reintento = window.setInterval(() => {
      if (porEnviar(leerPendientes(usuario.id)).length > 0) void enviarPendientes();
    }, 30_000);
    return () => {
      window.clearTimeout(inicial);
      window.removeEventListener("online", alVolver);
      window.clearInterval(reintento);
    };
  }, [usuario.id, enviarPendientes]);

  const acciones = useMemo(() => crearAcciones(ejecutar), [ejecutar]);
  const valor = useMemo(
    () => ({
      ...datos,
      ...acciones,
      cargarHistorico,
      cargandoHistorico,
      pendientes,
      registrarOGuardar,
      enviarPendientes,
      ultimoIntento,
      reintentarPendiente,
      descartarPendiente,
      actualizar,
      actualizando,
      actualizadoEn,
    }),
    [datos, acciones, cargarHistorico, cargandoHistorico, pendientes, registrarOGuardar, enviarPendientes, ultimoIntento, reintentarPendiente, descartarPendiente, actualizar, actualizando, actualizadoEn],
  );
  return <DatosContext.Provider value={valor}>{children}</DatosContext.Provider>;
}

export function useDatos() {
  const ctx = useContext(DatosContext);
  if (!ctx) throw new Error("useDatos debe usarse dentro de <DatosProvider>");
  return ctx;
}
