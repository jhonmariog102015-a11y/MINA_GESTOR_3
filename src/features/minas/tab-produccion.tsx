"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/card";
import { Segmented } from "@/components/ui/fields";
import { TableWrap, Td, Th } from "@/components/ui/table";
import { useAviso } from "@/components/ui/toast";
import { ProduccionDiariaChart, type Unidad } from "@/components/charts";
import { CorregirDialog } from "@/components/corregir-dialog";
import { ExportButtons, ExportarCelular } from "@/components/export-buttons";
import { SelectorPeriodo, usePeriodo } from "@/components/filtros";
import { RevisionBadge } from "@/components/revision";
import { useDatos } from "@/lib/datos/store";
import { useSesion } from "@/lib/datos/sesion";
import { serieDiaria, toneladas, totalesProduccion } from "@/lib/calculos";
import { enRango, fechaCorta, rangoDePeriodo } from "@/lib/fechas";
import { fmtEntero, fmtUno } from "@/lib/formato";
import { puedeCorregir } from "@/lib/permisos";
import type { Mina, ProduccionTurno } from "@/lib/types";

export function TabProduccion({ mina }: { mina: Mina }) {
  const datos = useDatos();
  const { rol } = useSesion();
  const avisar = useAviso();
  const [periodo, setPeriodo] = usePeriodo();
  const [unidad, setUnidad] = useState<Unidad>("toneladas");
  const [corrigiendo, setCorrigiendo] = useState<ProduccionTurno | null>(null);
  const rango = rangoDePeriodo(periodo, datos.hoy);
  const registros = datos.produccion
    .filter((r) => r.minaId === mina.id && enRango(r.fecha, rango))
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || a.turno - b.turno);
  const tot = totalesProduccion(registros);
  const editor = puedeCorregir(rol);
  const valor = (coches: number, cap: number) =>
    unidad === "toneladas" ? fmtUno(toneladas(coches, cap)) : fmtEntero(coches);

  return (
    <div className="grid gap-5">
      <Card className="flex flex-wrap items-start justify-between gap-3 p-4">
        <SelectorPeriodo valor={periodo} onChange={setPeriodo} />
        <div className="flex flex-wrap items-center gap-2">
          <Segmented
            etiqueta="Unidad"
            valor={unidad}
            onChange={setUnidad}
            opciones={[
              { valor: "toneladas", etiqueta: "Toneladas" },
              { valor: "coches", etiqueta: "Coches" },
            ]}
          />
          <ExportButtons que="la producción" />
        </div>
      </Card>

      {registros.length === 0 ? (
        <Card className="py-16 text-center text-sm text-tinta-suave">No hay producción registrada en este período.</Card>
      ) : (
        <>
          <Card>
            <CardHeader titulo="Producción diaria" descripcion={`Carbón y peña en ${unidad}`} />
            <div className="p-3 sm:p-4">
              <ProduccionDiariaChart datos={serieDiaria(registros)} unidad={unidad} />
            </div>
          </Card>
          <Card>
            <CardHeader
              titulo="Registros por turno"
              descripcion="Toque la revisión para ver quién creó o corrigió cada registro"
            />
            <TableWrap titulo="Registros de producción por turno">
              <thead>
                <tr>
                  <Th>Fecha</Th>
                  <Th>Turno</Th>
                  <Th num>Carbón ({unidad === "toneladas" ? "t" : "coches"})</Th>
                  <Th num>Peña ({unidad === "toneladas" ? "t" : "coches"})</Th>
                  <Th num>Coche</Th>
                  <Th>Revisión</Th>
                  <Th>Registrado por</Th>
                  <Th className="hidden md:table-cell">Observaciones</Th>
                  {editor && <Th><span className="sr-only">Acciones</span></Th>}
                </tr>
              </thead>
              <tbody>
                {registros.map((r) => (
                  <tr key={r.id} className="hover:bg-stone-50">
                    <th scope="row" className="border-b border-linea px-3 py-2.5 text-left font-medium whitespace-nowrap">
                      {fechaCorta(r.fecha)}
                    </th>
                    <Td>Turno {r.turno}</Td>
                    <Td num className="font-medium">{valor(r.cochesCarbon, r.capacidadCocheTon)}</Td>
                    <Td num>{valor(r.cochesPena, r.capacidadCocheTon)}</Td>
                    <Td num className="text-tinta-suave">{fmtUno(r.capacidadCocheTon)} t</Td>
                    <Td>
                      <RevisionBadge registro={r} titulo={`${fechaCorta(r.fecha)}, turno ${r.turno}`} />
                    </Td>
                    <Td className="text-tinta-suave">{r.registradoPor}</Td>
                    <Td className="hidden min-w-48 whitespace-pre-line text-tinta-suave md:table-cell">{r.observaciones ?? ""}</Td>
                    {editor && (
                      <Td>
                        <button
                          type="button"
                          onClick={() => setCorrigiendo(r)}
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
                  <th scope="row" colSpan={2} className="px-3 py-2.5 text-left">
                    Total ({tot.dias} días)
                  </th>
                  <Td num>{unidad === "toneladas" ? fmtUno(tot.tonCarbon) : fmtEntero(tot.cochesCarbon)}</Td>
                  <Td num>{unidad === "toneladas" ? fmtUno(tot.tonPena) : fmtEntero(tot.cochesPena)}</Td>
                  <Td colSpan={editor ? 4 : 3} />
                </tr>
              </tfoot>
            </TableWrap>
          </Card>
        </>
      )}

      {corrigiendo && (
        <CorregirDialog
          key={corrigiendo.id}
          abierto
          onClose={() => setCorrigiendo(null)}
          titulo={`Corregir ${fechaCorta(corrigiendo.fecha)}, turno ${corrigiendo.turno}`}
          revisionActual={corrigiendo.revision}
          campos={[
            { clave: "cochesCarbon", etiqueta: "Coches de carbón", valor: corrigiendo.cochesCarbon },
            { clave: "cochesPena", etiqueta: "Coches de peña", valor: corrigiendo.cochesPena },
          ]}
          onGuardar={async (v, motivo) => {
            const ok = await datos.corregirProduccion(corrigiendo.id, { cochesCarbon: v.cochesCarbon, cochesPena: v.cochesPena }, motivo);
            if (ok) avisar(`Registro corregido: ahora está en la revisión ${corrigiendo.revision + 1}.`);
            return ok;
          }}
        />
      )}
      <ExportarCelular que="la producción" className="mt-0" />
    </div>
  );
}
