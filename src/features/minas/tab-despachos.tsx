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
import { enRango, fechaConDia, fechaCorta, rangoDePeriodo } from "@/lib/fechas";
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
    <div className="grid gap-5">
      <BarraFiltros descargas={<ExportButtons que="los despachos" />}>
        <SelectorPeriodo valor={periodo} onChange={setPeriodo} />
      </BarraFiltros>

      <div className="cifras-movil grid grid-cols-2 gap-3 sm:grid-cols-3">
        <StatCard etiqueta="Viajes" valor={fmtEntero(tot.viajes)} />
        <StatCard etiqueta="Toneladas despachadas" valor={fmtTon(tot.toneladas)} />
        <StatCard
          etiqueta="Cenizas promedio"
          valor={fmtPct(tot.cenizasPct)}
          detalle="ponderado por toneladas"
         
          className="col-span-2 sm:col-span-1"
        />
      </div>

      <Card>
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
