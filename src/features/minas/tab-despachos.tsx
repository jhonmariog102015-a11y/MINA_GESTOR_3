"use client";

import { useState } from "react";
import Link from "next/link";
import { Pencil, Plus } from "lucide-react";
import { Card, CardHeader, StatCard } from "@/components/ui/card";
import { TableWrap, Td, Th } from "@/components/ui/table";
import { useAviso } from "@/components/ui/toast";
import { CorregirDialog } from "@/components/corregir-dialog";
import { ExportButtons, ExportarCelular } from "@/components/export-buttons";
import { BarraFiltros, SelectorPeriodo, usePeriodo } from "@/components/filtros";
import { RevisionBadge } from "@/components/revision";
import { useDatos } from "@/lib/datos/store";
import { useSesion } from "@/lib/datos/sesion";
import { totalesDespacho } from "@/lib/calculos";
import { NOMBRES_DIA, diaSemana, enRango, fechaConDia, fechaCorta, rangoDePeriodo } from "@/lib/fechas";
import { fmtEntero, fmtPct, fmtTon, fmtUno } from "@/lib/formato";
import { puedeCorregir, puedeRegistrar } from "@/lib/permisos";
import { permite } from "@/lib/estado-mina";
import type { Despacho, Mina } from "@/lib/types";

export function TabDespachos({ mina }: { mina: Mina }) {
  const datos = useDatos();
  const { rol } = useSesion();
  const avisar = useAviso();
  const [periodo, setPeriodo] = usePeriodo();
  const [corrigiendo, setCorrigiendo] = useState<Despacho | null>(null);
  const rango = rangoDePeriodo(periodo, datos.hoy);
  const registros = datos.despachos
    .filter((d) => d.minaId === mina.id && enRango(d.fecha, rango))
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
  const tot = totalesDespacho(registros);
  const editor = puedeCorregir(rol);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5 max-sm:gap-3">
      <BarraFiltros className="max-sm:border-t-0" descargas={<ExportButtons que="los despachos" />}>
        <SelectorPeriodo valor={periodo} onChange={setPeriodo} />
      </BarraFiltros>

      <div className="cifras-movil cifras-tres grid grid-cols-2 gap-3 sm:grid-cols-3 lg:hidden">
        <StatCard etiqueta="Viajes" valor={fmtEntero(tot.viajes)} acento="acopio" />
        <StatCard etiqueta="Despachado" valor={fmtTon(tot.toneladas)} acento="acopio" />
        <StatCard
          etiqueta="Cenizas"
          valor={fmtPct(tot.cenizasPct)}
          detalle={<span className="max-sm:hidden">promedio ponderado por toneladas</span>}
          acento="acopio"
          className="col-span-2 sm:col-span-1"
        />
      </div>
      <p className="-mt-1 text-sm text-tinta-suave sm:hidden">Cenizas ponderadas por toneladas. Registrados por el encargado del acopio.</p>

      {/* Celular: una fila por despacho; quien puede corregir la toca para abrir la corrección. */}
      <ul className="-mx-4 divide-y divide-linea border-y border-linea bg-panel sm:hidden">
        {registros.length === 0 && <li className="px-4 py-12 text-center text-sm text-tinta-suave">No hay despachos en este período.</li>}
        {registros.map((d) => {
          const contenido = (
            <>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">
                  {NOMBRES_DIA[diaSemana(d.fecha)]} {fechaCorta(d.fecha)}
                </span>
                <span className="block truncate text-sm text-tinta-suave">
                  <span className="font-mono text-tinta">{d.placa ?? "sin placa"}</span> · {d.destino}
                  {d.viajes > 1 ? ` · ${d.viajes} viajes` : ""}
                </span>
              </span>
              <span className="shrink-0 text-right tabular-nums">
                <span className="block font-semibold">{fmtTon(d.toneladas)}</span>
                <span className="block text-sm text-tinta-suave">cenizas {fmtPct(d.cenizasPct)}</span>
              </span>
            </>
          );
          return (
            <li key={d.id} className="flex items-center gap-2 px-4 py-2.5">
              {editor ? (
                <button type="button" onClick={() => setCorrigiendo(d)} aria-label={`Corregir el despacho del ${fechaCorta(d.fecha)}`} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                  {contenido}
                </button>
              ) : (
                <span className="flex min-w-0 flex-1 items-center gap-3">{contenido}</span>
              )}
              {d.revision > 1 && <RevisionBadge registro={d} titulo={`Despacho del ${fechaCorta(d.fecha)}`} />}
            </li>
          );
        })}
      </ul>

      <Card className="max-sm:hidden">
        <CardHeader
          titulo="Despachos en acopio"
          descripcion="Registrados por el encargado del acopio"
          accion={
            puedeRegistrar(rol) && permite(mina.estado, "despacha") ? (
              <Link
                href={`/registro?tipo=despacho&mina=${mina.id}`}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-linea bg-panel px-3 text-sm font-medium hover:bg-stone-50 print:hidden"
              >
                <Plus className="size-4" aria-hidden /> Registrar despacho
              </Link>
            ) : undefined
          }
        />
        {registros.length === 0 ? (
          <p className="py-16 text-center text-sm text-tinta-suave">No hay despachos en este período.</p>
        ) : (
          <TableWrap titulo="Despachos en acopio">
            <thead>
              <tr>
                <Th>Fecha</Th>
                <Th num>Viajes</Th>
                <Th num>Toneladas</Th>
                <Th num>Cenizas</Th>
                <Th>Placa</Th>
                <Th>Destino</Th>
                <Th>Revisión</Th>
                {editor && <Th><span className="sr-only">Acciones</span></Th>}
              </tr>
            </thead>
            <tbody>
              {registros.map((d) => (
                <tr key={d.id} className="hover:bg-stone-50">
                  <th scope="row" className="border-b border-linea px-3 py-2.5 text-left font-medium whitespace-nowrap">
                    {d.fecha === datos.hoy ? "hoy" : fechaConDia(d.fecha)}
                  </th>
                  <Td num>{d.viajes}</Td>
                  <Td num className="font-medium">{fmtUno(d.toneladas)}</Td>
                  <Td num>{fmtPct(d.cenizasPct)}</Td>
                  <Td className="font-mono text-[13px] whitespace-nowrap">{d.placa ?? "—"}</Td>
                  <Td>{d.destino}</Td>
                  <Td>
                    <RevisionBadge registro={d} titulo={`Despacho del ${fechaCorta(d.fecha)}`} />
                  </Td>
                  {editor && (
                    <Td>
                      <button
                        type="button"
                        onClick={() => setCorrigiendo(d)}
                        className="inline-flex items-center gap-1 text-sm text-marca-fuerte hover:underline"
                      >
                        <Pencil className="size-3.5" aria-hidden /> Corregir
                      </button>
                    </Td>
                  )}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-stone-50 font-semibold">
                <th scope="row" className="px-3 py-2.5 text-left">
                  Total ({registros.length} {registros.length === 1 ? "despacho" : "despachos"})
                </th>
                <Td num>{fmtEntero(tot.viajes)}</Td>
                <Td num>{fmtUno(tot.toneladas)}</Td>
                <Td num>{fmtPct(tot.cenizasPct)}</Td>
                <Td colSpan={editor ? 4 : 3} />
              </tr>
            </tfoot>
          </TableWrap>
        )}
      </Card>

      {corrigiendo && (
        <CorregirDialog
          key={corrigiendo.id}
          abierto
          onClose={() => setCorrigiendo(null)}
          titulo={`Corregir despacho del ${fechaCorta(corrigiendo.fecha)}`}
          revisionActual={corrigiendo.revision}
          campos={[
            { clave: "viajes", etiqueta: "Viajes", valor: corrigiendo.viajes },
            { clave: "toneladas", etiqueta: "Toneladas", valor: corrigiendo.toneladas, paso: 0.1 },
            { clave: "cenizasPct", etiqueta: "Cenizas (%)", valor: corrigiendo.cenizasPct, paso: 0.1 },
          ]}
          textos={[{ clave: "placa", etiqueta: "Placa del carro", valor: corrigiendo.placa ?? "", mayusculas: true }]}
          onGuardar={async (v, motivo, t) => {
            const ok = await datos.corregirDespacho(corrigiendo.id, { viajes: v.viajes, toneladas: v.toneladas, cenizasPct: v.cenizasPct, placa: t.placa }, motivo);
            if (ok) avisar(`Despacho corregido: ahora está en la revisión ${corrigiendo.revision + 1}.`);
            return ok;
          }}
        />
      )}
      <ExportarCelular que="los despachos" className="mt-0" />
    </div>
  );
}
