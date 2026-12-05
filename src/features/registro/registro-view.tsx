"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs } from "@/components/ui/tabs";
import { PageHeader, Restringido } from "@/components/layout/page-header";
import { useDatos } from "@/lib/datos/store";
import { useSesion } from "@/lib/datos/sesion";
import { permite } from "@/lib/estado-mina";
import { puedeRegistrar } from "@/lib/permisos";
import { useParametro } from "@/lib/use-parametro";
import type { Mina } from "@/lib/types";
import { Pendientes } from "./pendientes-celular";
import { SinMinas } from "./campos";
import { FormProduccion } from "./form-produccion";
import { FormDespacho } from "./form-despacho";
import { FormNovedad } from "./form-novedad";

type Tipo = "produccion" | "despacho" | "novedad";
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
  const [enviado, setEnviado] = useState<{ texto: string; pendiente: boolean } | null>(null);
  const alEnviar = (texto: string, pendiente: boolean) => setEnviado({ texto, pendiente });
  const nombreConTitulo = useNombreConTitulo();
  // ?mina=… : la pestaña Novedades de una mina abre el formulario con esa mina elegida.
  const minaPedida = useSearchParams().get("mina");

  // Qué minas admite cada formulario lo decide el estado de la mina (src/lib/estado-mina.ts).
  const propias = (m: Mina) => usuario.rol !== "OPERADOR" || !usuario.minaId || m.id === usuario.minaId;
  const minasProduccion = datos.minas.filter((m) => propias(m) && permite(m.estado, "produce"));
  const minasDespacho = datos.minas.filter((m) => propias(m) && permite(m.estado, "despacha"));
  const minasNovedad = datos.minas.filter((m) => propias(m) && permite(m.estado, "novedades"));

  return (
    <Restringido permitido={puedeRegistrar}>
      <div className="mx-auto max-w-xl">
        <PageHeader
          titulo="Registro diario"
          descripcion={
            usuario.rol === "OPERADOR"
              ? esAcopio
                ? "Registre los despachos del acopio."
                : `Registre la producción, los despachos y las novedades de turno de ${nombreConTitulo(datos.minas[0])}.`
              : "Formulario rápido para los encargados de mina y de acopio."
          }
        />
        {tipos.length > 1 && (
          <Tabs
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
        <div className="mt-5">
          {enviado ? (
            <Card className="p-8 text-center" role="status">
              {enviado.pendiente ? (
                <WifiOff className="mx-auto size-10 text-amber-600" aria-hidden />
              ) : (
                <CheckCircle2 className="mx-auto size-10 text-emerald-600" aria-hidden />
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
              <Button className="mt-5" onClick={() => setEnviado(null)}>
                Hacer otro registro
              </Button>
            </Card>
          ) : tipo === "produccion" ? (
            minasProduccion.length ? (
              <FormProduccion minas={minasProduccion} inicial={minaPedida} onEnviado={alEnviar} />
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

function useNombreConTitulo() {
  const { titulos } = useDatos();
  return (mina: Mina | undefined) => {
    if (!mina) return "su mina";
    const titulo = titulos.find((t) => t.id === mina.tituloId);
    return titulo ? `${mina.nombre} (título ${titulo.codigo})` : mina.nombre;
  };
}
