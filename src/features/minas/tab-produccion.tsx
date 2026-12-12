"use client";

import { useState } from "react";
import Link from "next/link";
import { BarChart3, Info, Pencil } from "lucide-react";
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
import { NOMBRES_DIA, diaSemana, enRango, fechaConDia, fechaCorta, rangoDePeriodo, rangoFechas, sumarDias } from "@/lib/fechas";
import { cn } from "@/lib/cn";
import { etiquetaEstadoMina, permite } from "@/lib/estado-mina";
import { fmtEntero, fmtTon, fmtUno } from "@/lib/formato";
import { puedeCorregir, puedeRegistrar } from "@/lib/permisos";
import type { Mina, ProduccionTurno } from "@/lib/types";

export function TabProduccion({ mina }: { mina: Mina }) {
  const datos = useDatos();
  const { rol } = useSesion();
  const avisar = useAviso();
  const [periodo, setPeriodo] = usePeriodo();
  const [unidad, setUnidad] = useState<Unidad>("toneladas");
  const [corrigiendo, setCorrigiendo] = useState<ProduccionTurno | null>(null);
  // En el celular la gráfica va plegada: primero la lista por día.
  const [grafica, setGrafica] = useState(false);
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
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5 max-sm:gap-3">
      <BarraFiltros
        className="max-sm:border-t-0"
        descargas={
          // Sin registros no hay nada que pasar a coches ni que descargar.
          registros.length > 0 && (
          <>
            <div className="max-sm:hidden">
              <Segmented
                etiqueta="Unidad"
                valor={unidad}
                onChange={setUnidad}
                opciones={[
                  { valor: "toneladas", etiqueta: "Toneladas" },
                  { valor: "coches", etiqueta: "Coches" },
                ]}
              />
            </div>
            <ExportButtons que="la producción" />
          </>
          )
        }
      >
        <SelectorPeriodo valor={periodo} onChange={setPeriodo} />
      </BarraFiltros>

      {registros.length === 0 ? (
        <Card className="py-16 text-center text-sm text-tinta-suave">
          {permite(mina.estado, "produce") ? "No hay producción registrada en este período." : `Sin producción: la mina está en ${etiquetaEstadoMina(mina.estado).toLowerCase()}.`}
        </Card>
      ) : (
        <>
          <ProduccionCelular
            mina={mina}
            registros={registros}
            desde={rango.desde}
            hasta={rango.hasta < datos.hoy ? rango.hasta : datos.hoy}
            unidad={unidad}
            onUnidad={setUnidad}
            puedeRegistrar={puedeRegistrar(rol)}
            onCorregir={editor ? setCorrigiendo : undefined}
          />
          <Card className={cn(!grafica && "max-sm:hidden")} id="grafica-produccion">
            <CardHeader titulo="Producción diaria" descripcion={`Carbón y peña en ${unidad}`} />
            <div className="p-3 sm:p-4">
              <ProduccionDiariaChart datos={serieDiaria(registros)} unidad={unidad} />
            </div>
          </Card>
          <Card className="max-sm:hidden">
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
      <div className="flex flex-wrap items-center justify-between gap-3 sm:hidden">
        <ExportarCelular que="la producción" className="mt-0" />
        {registros.length > 0 && !grafica && (
          <button type="button" onClick={() => setGrafica(true)} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-marca-fuerte underline underline-offset-4">
            <BarChart3 className="size-4" aria-hidden /> Ver gráfica por día
          </button>
        )}
      </div>
    </div>
  );
}

/** Celular: los registros por día, del más reciente al más antiguo, con los días hábiles sin registro. */
function ProduccionCelular({
  mina,
  registros,
  desde,
  hasta,
  unidad,
  onUnidad,
  puedeRegistrar,
  onCorregir,
}: {
  mina: Mina;
  registros: ProduccionTurno[];
  desde: string;
  hasta: string;
  unidad: Unidad;
  onUnidad: (u: Unidad) => void;
  puedeRegistrar: boolean;
  onCorregir?: (r: ProduccionTurno) => void;
}) {
  const { hoy } = useDatos();
  const tot = totalesProduccion(registros);
  const porDia = new Map<string, ProduccionTurno[]>();
  for (const r of registros) porDia.set(r.fecha, [...(porDia.get(r.fecha) ?? []), r]);
  // Los días sin registro solo se muestran desde el primer registro del período (antes la mina pudo no existir).
  const primero = registros.at(-1)?.fecha ?? hasta;
  const dias = desde <= hasta ? rangoFechas(primero > desde ? primero : desde, hasta).reverse() : [];
  const produce = permite(mina.estado, "produce");
  const valor = (coches: number, cap: number) => (unidad === "toneladas" ? `${fmtUno(toneladas(coches, cap))} t` : `${fmtEntero(coches)}`);
  if (!produce && registros.length === 0) {
    return (
      <div className="px-2 py-10 text-center sm:hidden">
        <Info className="mx-auto size-7 text-tinta-suave" aria-hidden />
        <p className="mt-3 font-semibold">Sin producción en el período</p>
        <p className="mt-1 text-[15px] text-tinta-suave">
          {mina.nombre} está en {etiquetaEstadoMina(mina.estado).toLowerCase()}, así que no se espera registro. Cuando vuelva a producir, cambie
          su estado en Datos de la mina.
        </p>
      </div>
    );
  }
  return (
    <div className="-mx-4 sm:hidden">
      <div className="flex items-center gap-3 border-y border-linea bg-panel px-4 py-2.5">
        <p className="min-w-0 flex-1">
          <span className="font-display text-xl font-bold tabular-nums">
            {unidad === "toneladas" ? fmtTon(tot.tonCarbon) : `${fmtEntero(tot.cochesCarbon)} coches`}
          </span>{" "}
          <span className="text-sm text-tinta-suave">carbón en {tot.dias} {tot.dias === 1 ? "día" : "días"}</span>
        </p>
        <Segmented
          etiqueta="Unidad"
          valor={unidad}
          onChange={onUnidad}
          opciones={[
            { valor: "toneladas", etiqueta: "t" },
            { valor: "coches", etiqueta: "Coches" },
          ]}
        />
      </div>
      {dias.map((fecha) => {
        const turnos = (porDia.get(fecha) ?? []).sort((a, b) => a.turno - b.turno);
        const nombre = `${NOMBRES_DIA[diaSemana(fecha)]} ${fechaCorta(fecha)}`;
        const domingo = diaSemana(fecha) === 0;
        if (!turnos.length && (domingo || !produce)) {
          return (
            <section key={fecha} aria-label={nombre}>
              <h3 className="flex justify-between bg-stone-100 px-4 py-2 text-sm font-semibold">
                {nombre} <span aria-hidden>—</span>
              </h3>
              <p className="border-b border-linea bg-panel px-4 py-3 text-sm text-tinta-suave">
                {domingo ? "Domingo: no se espera registro" : "La mina no produce en su estado actual"}
              </p>
            </section>
          );
        }
        if (!turnos.length && fecha === hoy) {
          return (
            <section key={fecha} aria-label={nombre}>
              <h3 className="flex justify-between bg-stone-100 px-4 py-2 text-sm font-semibold">
                Hoy, {nombre.toLowerCase()} <span className="font-normal text-tinta-suave">aún a tiempo</span>
              </h3>
              <div className="flex min-h-12 items-center justify-between gap-3 border-b border-linea bg-panel px-4 py-2">
                <p className="text-sm text-tinta-suave">Todavía no hay turnos registrados hoy.</p>
                {puedeRegistrar && produce && (
                  <Link
                    href={`/registro?tipo=produccion&mina=${mina.id}&fecha=${fecha}`}
                    className="inline-flex h-10 shrink-0 items-center rounded-lg border border-stone-300 px-3 text-sm font-semibold"
                  >
                    Registrar
                  </Link>
                )}
              </div>
            </section>
          );
        }
        if (!turnos.length) {
          return (
            <section key={fecha} aria-label={nombre}>
              <h3 className="flex justify-between bg-error-suave px-4 py-2 text-sm font-semibold text-error">
                {nombre} <span>Sin registro</span>
              </h3>
              <div className="flex min-h-12 items-center justify-between gap-3 border-b border-linea bg-panel px-4 py-2">
                <p className="text-sm text-error">Día hábil sin producción registrada</p>
                {puedeRegistrar && (
                  <Link
                    href={`/registro?tipo=produccion&mina=${mina.id}&fecha=${fecha}`}
                    className="inline-flex h-10 shrink-0 items-center rounded-lg border border-stone-300 px-3 text-sm font-semibold"
                  >
                    Registrar
                  </Link>
                )}
              </div>
            </section>
          );
        }
        const totDia = totalesProduccion(turnos);
        return (
          <section key={fecha} aria-label={nombre}>
            <h3 className="flex justify-between bg-stone-100 px-4 py-2 text-sm font-semibold tabular-nums">
              {nombre}
              <span>{unidad === "toneladas" ? fmtTon(totDia.tonCarbon) : `${fmtEntero(totDia.cochesCarbon)} coches`}</span>
            </h3>
            <ul className="divide-y divide-linea border-b border-linea bg-panel">
              {turnos.map((r) => (
                <li key={r.id} className="flex min-h-12 items-center gap-2 px-4 py-2 text-sm tabular-nums">
                  <span className="w-16 shrink-0 font-semibold">Turno {r.turno}</span>
                  <span className="min-w-0 flex-1 whitespace-nowrap text-tinta-suave">{fmtEntero(r.cochesCarbon)} coches</span>
                  {unidad === "toneladas" && <span className="w-14 text-right font-semibold">{valor(r.cochesCarbon, r.capacidadCocheTon)}</span>}
                  <span className="w-16 text-right text-tinta-suave">peña {unidad === "toneladas" ? fmtUno(toneladas(r.cochesPena, r.capacidadCocheTon)) : fmtEntero(r.cochesPena)}</span>
                  {/* La revisión 1 es la normal: solo se muestra la insignia cuando el registro fue corregido. */}
                  {r.revision > 1 && <RevisionBadge registro={r} titulo={`${fechaCorta(r.fecha)}, turno ${r.turno}`} />}
                  {onCorregir && (
                    <button type="button" onClick={() => onCorregir(r)} aria-label={`Corregir ${nombre}, turno ${r.turno}`} className="-mr-2 grid size-10 place-items-center rounded-lg text-marca-fuerte">
                      <Pencil className="size-4" aria-hidden />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
