"use client";

import { useState } from "react";
import Link from "next/link";
import { Pencil } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/card";
import { Segmented } from "@/components/ui/fields";
import { TableWrap, Td, Th } from "@/components/ui/table";
import { useAviso } from "@/components/ui/toast";
import { ProduccionDiariaChart, type Unidad } from "@/components/charts";
import { CorregirDialog } from "@/components/corregir-dialog";
import { ExportButtons, ExportarCelular } from "@/components/export-buttons";
import { BarraFiltros, SelectorPeriodo, usePeriodo } from "@/components/filtros";
import { RevisionBadge } from "@/components/revision";
import { useDatos } from "@/lib/datos/store";
import { useSesion } from "@/lib/datos/sesion";
import { diasSinRegistro, serieDiaria, toneladas, totalesProduccion } from "@/lib/calculos";
import { permite } from "@/lib/estado-mina";
import { enRango, fechaConDia, fechaCorta, rangoDePeriodo, sumarDias } from "@/lib/fechas";
import { fmtEntero, fmtUno } from "@/lib/formato";
import { puedeCorregir, puedeRegistrar } from "@/lib/permisos";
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
  // Días hábiles del período sin ningún turno: se muestran como fila para que el hueco no pase desapercibido.
  const hasta = rango.hasta < datos.hoy ? rango.hasta : datos.hoy;
  const faltan = permite(mina.estado, "produce")
    ? diasSinRegistro(
        datos.produccion.filter((r) => r.minaId === mina.id).map((r) => r.fecha),
        rango.desde,
        hasta,
      )
    : [];
  const filas = [
    ...registros.map((r) => ({ fecha: r.fecha, r })),
    ...faltan.map((fecha) => ({ fecha, r: null })),
  ].sort((a, b) => b.fecha.localeCompare(a.fecha) || (a.r?.turno ?? 0) - (b.r?.turno ?? 0));
  const capacidades = new Set(registros.map((r) => r.capacidadCocheTon));
  const verCoche = capacidades.size > 1;
  const verObs = registros.some((r) => r.observaciones);
  const columnas = 6 + (verCoche ? 1 : 0) + (verObs ? 1 : 0) + (editor ? 1 : 0);
  const registra = puedeRegistrar(rol);
  const valor = (coches: number, cap: number) =>
    unidad === "toneladas" ? fmtUno(toneladas(coches, cap)) : fmtEntero(coches);

  return (
    <div className="grid gap-5">
      <BarraFiltros
        descargas={
          <>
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
          </>
        }
      >
        <SelectorPeriodo valor={periodo} onChange={setPeriodo} />
      </BarraFiltros>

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
              descripcion={
                verCoche || registros.length === 0
                  ? "Abra la revisión para ver quién creó o corrigió cada registro"
                  : `Coche de ${fmtUno([...capacidades][0])} t. Abra la revisión para ver quién creó o corrigió cada registro`
              }
            />
            <TableWrap titulo="Registros de producción por turno" className="lg:max-h-none">
              <thead>
                <tr>
                  <Th>Fecha</Th>
                  <Th>Turno</Th>
                  <Th num>Carbón ({unidad === "toneladas" ? "t" : "coches"})</Th>
                  <Th num>Peña ({unidad === "toneladas" ? "t" : "coches"})</Th>
                  {verCoche && <Th num>Coche</Th>}
                  <Th>Revisión</Th>
                  <Th>Registrado por</Th>
                  {verObs && <Th className="hidden md:table-cell">Observaciones</Th>}
                  {editor && <Th><span className="sr-only">Acciones</span></Th>}
                </tr>
              </thead>
              <tbody>
                {filas.map(({ fecha, r }) =>
                  r === null ? (
                    <tr key={`falta-${fecha}`}>
                      <th scope="row" className="border-b border-linea px-3 py-2.5 text-left font-medium whitespace-nowrap">
                        {fecha === datos.hoy ? "hoy" : fechaConDia(fecha)}
                      </th>
                      <Td colSpan={columnas - 1}>
                        <span className={fecha === datos.hoy ? "text-tinta-suave" : "font-medium text-aviso"}>
                          {fecha === datos.hoy ? "Todavía sin registro" : "Sin registro"}
                        </span>
                        {registra && fecha >= sumarDias(datos.hoy, -60) && (
                          <Link
                            href={`/registro?tipo=produccion&mina=${mina.id}&fecha=${fecha}`}
                            className="ml-3 text-sm text-marca-fuerte hover:underline"
                          >
                            Registrar
                          </Link>
                        )}
                      </Td>
                    </tr>
                  ) : (
                  <tr key={r.id} className="hover:bg-stone-50">
                    <th scope="row" className="border-b border-linea px-3 py-2.5 text-left font-medium whitespace-nowrap">
                      {r.fecha === datos.hoy ? "hoy" : fechaConDia(r.fecha)}
                    </th>
                    <Td>Turno {r.turno}</Td>
                    <Td num className="font-medium">{valor(r.cochesCarbon, r.capacidadCocheTon)}</Td>
                    <Td num>{valor(r.cochesPena, r.capacidadCocheTon)}</Td>
                    {verCoche && <Td num className="text-tinta-suave">{fmtUno(r.capacidadCocheTon)} t</Td>}
                    <Td>
                      <RevisionBadge registro={r} titulo={`${fechaCorta(r.fecha)}, turno ${r.turno}`} />
                    </Td>
                    <Td className="text-tinta-suave">{r.registradoPor}</Td>
                    {verObs && <Td className="hidden min-w-48 whitespace-pre-line text-tinta-suave md:table-cell">{r.observaciones ?? ""}</Td>}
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
                  ),
                )}
              </tbody>
              <tfoot>
                <tr className="bg-stone-50 font-semibold">
                  <th scope="row" colSpan={2} className="px-3 py-2.5 text-left">
                    Total ({tot.dias} {tot.dias === 1 ? "día" : "días"}{faltan.length > 0 ? `, ${faltan.length} sin registro` : ""})
                  </th>
                  <Td num>{unidad === "toneladas" ? fmtUno(tot.tonCarbon) : fmtEntero(tot.cochesCarbon)}</Td>
                  <Td num>{unidad === "toneladas" ? fmtUno(tot.tonPena) : fmtEntero(tot.cochesPena)}</Td>
                  <Td colSpan={columnas - 4} />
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
