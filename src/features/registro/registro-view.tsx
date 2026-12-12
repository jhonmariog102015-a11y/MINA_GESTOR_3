"use client";

import { cn } from "@/lib/cn";
import { EtiquetaTitulo, IconoMina } from "@/components/ui/titulo-mina";
import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs } from "@/components/ui/tabs";
import { PageHeader, Restringido } from "@/components/layout/page-header";
import { useDatos } from "@/lib/datos/store";
import { useSesion } from "@/lib/datos/sesion";
import { permite } from "@/lib/estado-mina";
import { diaSemana } from "@/lib/fechas";
import { puedeRegistrar } from "@/lib/permisos";
import { useParametro } from "@/lib/use-parametro";
import type { Mina } from "@/lib/types";
import { Pendientes } from "./pendientes-celular";
import { SinMinas } from "./campos";
import { FormProduccion } from "./form-produccion";
import { FormDespacho } from "./form-despacho";
import { FormNovedad } from "./form-novedad";

type Tipo = "produccion" | "despacho" | "novedad";
/** Un registro de la ronda de la campana: la mina y el día que le falta. */
type Paso = { mina: string; fecha: string | null };

/** "mar 8", para nombrar el día en la ronda. */
function diaCorto(fecha: string) {
  return `${["dom", "lun", "mar", "mié", "jue", "vie", "sáb"][diaSemana(fecha)]} ${Number(fecha.slice(8, 10))}`;
}
const TIPOS_ACOPIO: readonly Tipo[] = ["despacho"];
const TIPOS_MINA: readonly Tipo[] = ["produccion", "despacho", "novedad"];

/**
 * Registro diario.
 * - Encargado de mina: producción, despachos y novedades de turno de su mina.
 * - Encargado de acopio (sin mina asignada): solo despachos, de cualquier mina.
 * - Administración: todo.
 */
export function RegistroView() {
  const datos = useDatos();
  const { usuario } = useSesion();
  const esAcopio = usuario.rol === "OPERADOR" && !usuario.minaId;
  const tipos = esAcopio ? TIPOS_ACOPIO : TIPOS_MINA;
  // El tipo queda en la dirección (?tipo=novedad): la pestaña Novedades de la mina enlaza directo al formulario.
  const [tipo, setTipo] = useParametro<Tipo>("tipo", tipos[0], tipos);
  const [enviado, setEnviado] = useState<{ texto: string; pendiente: boolean; motivo?: string } | null>(null);
  const alEnviar = (texto: string, pendiente: boolean, motivo?: string) => setEnviado({ texto, pendiente, motivo });
  // ?mina=… : la pestaña Novedades de una mina abre el formulario con esa mina elegida.
  const params = useSearchParams();
  const minaPedida = params.get("mina");
  // Desde la campana: ?fecha=… (el día sin registro), ?sin=1 (marcar sin producción), ?dos=1 y ?motivo=… (sin producción los dos días)
  // y ?cola=mina@fecha,… (los registros del aviso, uno tras otro; una mina que debe dos días aparece dos veces).
  const fechaPedida = params.get("fecha");
  const sinPedido = params.get("sin") === "1";
  const motivoPedido = params.get("motivo");
  const losDos = params.get("dos") === "1";
  const colaTexto = params.get("cola") ?? "";
  const cola: Paso[] = colaTexto
    .split(",")
    .map((x) => {
      const [mina, fecha] = x.split("@");
      return { mina, fecha: fecha || null };
    })
    .filter((p) => datos.minas.some((m) => m.id === p.mina));
  const enCola = tipo === "produccion" && cola.length > 1 && minaPedida !== null && cola.some((p) => p.mina === minaPedida);
  const exacta = cola.findIndex((p) => p.mina === minaPedida && (p.fecha === null || p.fecha === fechaPedida));
  const posicion = !enCola ? -1 : exacta >= 0 ? exacta : cola.findIndex((p) => p.mina === minaPedida);
  const siguiente = enCola ? cola[posicion + 1] : undefined;
  const nombreDe = (p: Paso) => {
    const nombre = datos.minas.find((m) => m.id === p.mina)?.nombre ?? "";
    return p.fecha ? `${nombre}, ${p.fecha === datos.hoy ? "hoy" : diaCorto(p.fecha)}` : nombre;
  };
  const router = useRouter();
  const irA = (p: Paso, motivo?: string) => {
    setEnviado(null);
    const q = new URLSearchParams({ tipo: "produccion", mina: p.mina, cola: colaTexto });
    if (p.fecha) q.set("fecha", p.fecha);
    // El otro día de la misma mina, sin producción: se propone el mismo motivo (se puede cambiar).
    if (losDos && motivo && p.mina === minaPedida) {
      q.set("sin", "1");
      q.set("motivo", motivo);
    }
    router.push(`/registro?${q.toString()}`);
  };

  // Qué minas admite cada formulario lo decide el estado de la mina (src/lib/estado-mina.ts).
  const propias = (m: Mina) => usuario.rol !== "OPERADOR" || !usuario.minaId || m.id === usuario.minaId;
  const minasProduccion = datos.minas.filter((m) => propias(m) && permite(m.estado, "produce"));
  const minasDespacho = datos.minas.filter((m) => propias(m) && permite(m.estado, "despacha"));
  const minasNovedad = datos.minas.filter((m) => propias(m) && permite(m.estado, "novedades"));

  return (
    <Restringido permitido={puedeRegistrar}>
      {/* El registro de producción usa dos columnas en el computador; los demás formularios siguen angostos. */}
      <div className={cn("mx-auto max-w-xl", !enviado && "lg:max-w-4xl")}>
        <PageHeader
          titulo="Registro diario"
          tituloBarra={usuario.rol === "OPERADOR" ? (esAcopio ? "Acopio · despachos" : `${datos.minas[0]?.nombre ?? "Mina"} · registro`) : undefined}
          subtitulo={
            usuario.rol === "OPERADOR"
              ? esAcopio
                ? "Todas las minas"
                : `Título ${datos.titulos.find((t) => t.id === datos.minas[0]?.tituloId)?.codigo ?? ""}`
              : undefined
          }
          descripcion={
            enCola
              ? undefined
              : usuario.rol === "OPERADOR"
                ? esAcopio
                  ? "Registre los despachos del acopio."
                  : (
                    <span className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-1">
                      Registre la producción, los despachos y las novedades de turno de
                      <span className="inline-flex items-center gap-1.5 font-semibold text-tinta">
                        <IconoMina />
                        {datos.minas[0]?.nombre}
                      </span>
                      <EtiquetaTitulo codigo={datos.titulos.find((t) => t.id === datos.minas[0]?.tituloId)?.codigo} pequena />
                    </span>
                  )
                : "Formulario rápido para los encargados de mina y de acopio."
          }
        />
        {enCola && (
          <ColaAviso posicion={posicion} total={cola.length} siguiente={siguiente ? nombreDe(siguiente) : undefined} onSaltar={siguiente ? () => irA(siguiente) : undefined} />
        )}
        {!enCola && tipos.length > 1 && (
          <Tabs
            className="max-sm:-mt-5"
            etiqueta="Tipo de registro"
            activa={tipo}
            onChange={(t) => {
              setTipo(t);
              setEnviado(null);
            }}
            pestanas={[
              { valor: "produccion", etiqueta: "Producción" },
              { valor: "despacho", etiqueta: "Despacho" },
              { valor: "novedad", etiqueta: "Novedad" },
            ]}
          />
        )}
        <Pendientes />
        <div className="mt-5 max-sm:mt-0">
          {enviado ? (
            <Card className="p-8 text-center" role="status">
              {enviado.pendiente ? (
                <WifiOff className="mx-auto size-10 text-aviso-punto" aria-hidden />
              ) : (
                <CheckCircle2 className="mx-auto size-10 text-bien" aria-hidden />
              )}
              <h2 className="mt-3 font-display text-lg font-bold">{enviado.pendiente ? "Guardado en el celular" : "Registro guardado"}</h2>
              <p className="mt-1 text-sm text-tinta-suave">{enviado.texto}</p>
              <p className="mt-3 text-sm text-tinta-suave">
                {enviado.pendiente
                  ? "No hubo respuesta del servidor (sin señal o señal débil). Se enviará solo cuando vuelva la conexión. Deje esta página abierta hasta que se envíe."
                  : tipo === "novedad"
                    ? "Ya aparece en la pestaña Novedades de la mina."
                    : "Ya aparece en el tablero y en la página de la mina."}
              </p>
              {enCola && siguiente ? (
                <Button className="mt-5" onClick={() => irA(siguiente, enviado.motivo)}>
                  Seguir con {nombreDe(siguiente)}
                </Button>
              ) : enCola ? (
                <Link href="/tablero" className="mt-5 inline-flex h-11 items-center rounded-lg bg-marca px-4 font-semibold text-riel hover:bg-marca-hover">
                  Listo: volver al tablero
                </Link>
              ) : (
                <Button className="mt-5" onClick={() => setEnviado(null)}>
                  Hacer otro registro
                </Button>
              )}
            </Card>
          ) : tipo === "produccion" ? (
            minasProduccion.length ? (
              <FormProduccion
                key={`${minaPedida}-${fechaPedida}-${sinPedido}-${motivoPedido}`}
                minas={minasProduccion}
                inicial={minaPedida}
                fechaInicial={fechaPedida}
                sinProduccionInicial={sinPedido}
                motivoInicial={motivoPedido}
                compacto={enCola}
                onEnviado={alEnviar}
              />
            ) : (
              <SinMinas texto="Su mina no tiene producción habilitada (está en mantenimiento, en cierre o abandonada)." />
            )
          ) : tipo === "despacho" ? (
            minasDespacho.length ? (
              <FormDespacho minas={minasDespacho} inicial={minaPedida} onEnviado={alEnviar} />
            ) : (
              <SinMinas texto="No hay minas disponibles para registrar despachos." />
            )
          ) : minasNovedad.length ? (
            <FormNovedad minas={minasNovedad} inicial={minaPedida} onEnviado={alEnviar} />
          ) : (
            <SinMinas texto="No hay minas disponibles para registrar novedades." />
          )}
        </div>
      </div>
    </Restringido>
  );
}

/** Registro abierto desde la campana: en qué mina de la lista va, con la salida y la opción de saltar. */
function ColaAviso({ posicion, total, siguiente, onSaltar }: { posicion: number; total: number; siguiente?: string; onSaltar?: () => void }) {
  return (
    <div className="mb-4 rounded-xl bg-riel px-4 py-3 text-stone-100">
      <div className="flex items-center gap-3">
        <p className="flex-1 text-sm">
          <span className="font-semibold text-marca-claro">
            Registro {posicion + 1} de {total}
          </span>{" "}
          del aviso{siguiente && <span className="text-stone-300"> · sigue {siguiente}</span>}
        </p>
        {onSaltar && (
          <button type="button" onClick={onSaltar} className="h-11 rounded-lg px-3 text-sm font-semibold text-marca-claro hover:bg-white/10">
            Saltar
          </button>
        )}
        <Link href="/tablero" className="inline-flex h-11 items-center rounded-lg border border-stone-500 px-3 text-sm font-semibold hover:bg-white/10">
          Salir
        </Link>
      </div>
      <div
        role="progressbar"
        aria-label="Avance del aviso"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={posicion + 1}
        className="mt-2 grid gap-[3px]"
        style={{ gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))` }}
      >
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className={i <= posicion ? "h-1 rounded-full bg-marca-claro" : "h-1 rounded-full bg-stone-600"} />
        ))}
      </div>
    </div>
  );
}
