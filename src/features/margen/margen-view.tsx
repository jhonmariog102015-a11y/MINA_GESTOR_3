"use client";

import { BarraFiltros } from "@/components/filtros";
import Link from "next/link";
import { ChevronRight, Lock } from "lucide-react";
import { Card, CardHeader, StatCard } from "@/components/ui/card";
import { Select } from "@/components/ui/fields";
import { TableWrap, Td, Th } from "@/components/ui/table";
import { NombreMina } from "@/components/nombre-mina";
import { EtiquetaTitulo } from "@/components/ui/titulo-mina";
import { ExportButtons } from "@/components/export-buttons";
import { PageHeader, Restringido } from "@/components/layout/page-header";
import { avanceDeMina, idsDeMinas, margenDeMina } from "@/lib/datos/consultas";
import { useDatos } from "@/lib/datos/store";
import { useSesion } from "@/lib/datos/sesion";
import { sumarMargenes } from "@/lib/calculos";
import { permite } from "@/lib/estado-mina";
import { mesAnterior, mesesRecientes, nombreMes } from "@/lib/fechas";
import { fmtEntero, fmtMillones, fmtPct, fmtTon } from "@/lib/formato";
import { puedeGestionarNomina, puedeVerFinanzas } from "@/lib/permisos";
import { cn } from "@/lib/cn";
import { useParametro } from "@/lib/use-parametro";

/** Resumen y margen por mina: ingresos por despachos − nómina + ajustes, mes a mes. */
export function MargenView() {
  const datos = useDatos();
  const { rol } = useSesion();
  const cerrado = mesAnterior(datos.hoy);
  const meses = mesesRecientes(datos.hoy).map((x) => `${x.anio}-${x.mes}`);
  const [mesSel, setMesSel] = useParametro<string>("mes", `${cerrado.anio}-${cerrado.mes}`, meses);
  const [tituloCrudo, setTituloId] = useParametro<string>("titulo", "todos");
  const tituloId = datos.titulos.some((t) => t.id === tituloCrudo) ? tituloCrudo : "todos";
  const [anio, mes] = mesSel.split("-").map(Number);

  const filas = datos.minas
    .filter((m) => idsDeMinas(datos.minas, tituloId, "todas").includes(m.id) && permite(m.estado, "enMargen"))
    .map((mina) => ({ mina, margen: margenDeMina(datos, mina.id, anio, mes), avance: avanceDeMina(datos, mina.id) }));

  // El margen total cuenta solo las minas con nómina del mes: sumar los ingresos de todas y la nómina de
  // algunas lo inflaría. Los ingresos sí se muestran completos.
  const total = sumarMargenes(filas.map((f) => f.margen));
  const conNomina = filas.filter((f) => f.margen.nomina !== null);
  const toneladas = filas.reduce((s, f) => s + f.margen.toneladasDespachadas, 0);
  const faltan = total.sinNomina;
  const ingresos = total.ingresos;
  const margenTotal = total.margen;
  // De mayor a menor margen; las minas sin nómina (sin margen) al final.
  const ordenadas = [...filas].sort((a, b) => (b.margen.margen ?? -1e18) - (a.margen.margen ?? -1e18));
  const maxMargen = Math.max(0, ...filas.map((f) => Math.abs(f.margen.margen ?? 0)));

  return (
    <Restringido permitido={puedeVerFinanzas}>
      <PageHeader
        titulo="Resumen y margen por mina"
        descripcion="Margen = ingresos por toneladas despachadas − nómina + ajustes del mes."
      />

      <BarraFiltros className="mb-5" descargas={<ExportButtons que={`el resumen de ${nombreMes(mes)}`} />}>
        <Select aria-label="Mes" value={mesSel} onChange={(e) => setMesSel(e.target.value)} className="capitalize sm:w-52">
          {mesesRecientes(datos.hoy).map((x) => (
            <option key={`${x.anio}-${x.mes}`} value={`${x.anio}-${x.mes}`}>
              {nombreMes(x.mes)} {x.anio}
            </option>
          ))}
        </Select>
        <Select aria-label="Título minero" value={tituloId} onChange={(e) => setTituloId(e.target.value)} className="sm:w-48">
          <option value="todos">Todos los títulos</option>
          {datos.titulos.map((t) => (
            <option key={t.id} value={t.id}>
              Título {t.codigo}
            </option>
          ))}
        </Select>
        {!puedeGestionarNomina(rol) && (
          <p className="inline-flex items-center gap-1.5 text-sm text-tinta-suave sm:ml-auto">
            <Lock className="size-4 shrink-0" aria-hidden /> Solo el administrador y el superadministrador suben la nómina y ajustan el margen.
          </p>
        )}
      </BarraFiltros>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard etiqueta="Ingresos" valor={fmtMillones(ingresos)} detalle={`${fmtTon(toneladas)} despachadas`} />
        <StatCard
          etiqueta="Nómina"
          valor={fmtMillones(total.nomina)}
          detalle={faltan ? `Faltan ${faltan} ${faltan === 1 ? "mina" : "minas"} por subir` : "Todas las minas cargadas"}
        />
        <StatCard etiqueta="Ajustes" valor={fmtMillones(total.ajustes)} detalle={faltan ? "De las minas con nómina" : "Otros costos e ingresos"} />
        <StatCard
          etiqueta="Margen"
          valor={fmtMillones(margenTotal)}
          detalle={
            margenTotal === null
              ? "Sin nómina cargada"
              : faltan
                ? `Parcial: no incluye ${faltan} ${faltan === 1 ? "mina" : "minas"} sin nómina${total.margenPct === null ? "" : ` · ${fmtPct(total.margenPct)}`}`
                : total.margenPct === null
                  ? "Sin ingresos"
                  : `${fmtPct(total.margenPct)} de los ingresos`
          }
        />
      </div>

      {/* La tabla va a todo el ancho (con la columna Margen siempre a la vista) y el margen se ve como barra dentro de su celda. */}
      <Card className="mt-5">
        <CardHeader
          titulo={`Detalle por mina · ${nombreMes(mes)} ${anio}`}
          descripcion={`${conNomina.length === filas.length ? "Ordenado por margen, de mayor a menor" : "Ordenado por margen; al final, las minas sin nómina"}. Elija una mina para ver su nómina y ajustar el margen.`}
        />
        <TableWrap titulo="Margen por mina" className="lg:max-h-none">
          <thead>
            <tr>
              <Th>Mina</Th>
              <Th>Título</Th>
              <Th num>Despachado</Th>
              <Th num>Ingresos</Th>
              <Th num>Nómina</Th>
              <Th num>Ajustes</Th>
              <Th num>Margen</Th>
              <Th className="w-40">
                <span className="sr-only">Margen en barra</span>
              </Th>
              <Th num>% margen</Th>
              <Th num>Avance de la meta</Th>
              <Th>
                <span className="sr-only">Abrir</span>
              </Th>
            </tr>
          </thead>
          <tbody>
            {ordenadas.map(({ mina, margen, avance }) => (
              <tr key={mina.id} className="group hover:bg-stone-50">
                <th scope="row" className="border-b border-linea px-3 py-2.5 text-left font-medium whitespace-nowrap">
                  <Link href={`/minas/${mina.id}?pestana=nomina&mes=${mesSel}`} className="text-marca-fuerte hover:underline">
                    <NombreMina nombre={mina.nombre} icono />
                  </Link>
                </th>
                <Td>
                  <EtiquetaTitulo codigo={datos.titulos.find((t) => t.id === mina.tituloId)?.codigo} pequena />
                </Td>
                <Td num>{fmtTon(margen.toneladasDespachadas)}</Td>
                <Td num>{fmtMillones(margen.ingresos)}</Td>
                <Td num>{margen.nomina === null ? <span className="text-aviso">Pendiente</span> : fmtMillones(margen.nomina)}</Td>
                <Td num>{margen.ajustes ? fmtMillones(margen.ajustes) : "—"}</Td>
                <Td num className={cn("font-semibold", margen.margen !== null && margen.margen < 0 && "text-error")}>
                  {fmtMillones(margen.margen)}
                </Td>
                <Td className="w-40 py-0" aria-hidden>
                  {margen.margen !== null && maxMargen > 0 && (
                    <span className="flex h-2.5 w-full items-center">
                      <span
                        className={cn("h-full rounded-sm", margen.margen < 0 ? "bg-error/70" : "bg-marca")}
                        style={{ width: `${Math.max(2, (Math.abs(margen.margen) / maxMargen) * 100)}%` }}
                      />
                    </span>
                  )}
                </Td>
                <Td num>{fmtPct(margen.margenPct)}</Td>
                <Td num className={cn(avance && (avance.atrasada ? "text-aviso" : "text-bien"))}>
                  {avance ? `${fmtEntero(avance.avance * 100)} %${avance.atrasada ? " · atrasada" : ""}` : "—"}
                </Td>
                <Td className="w-8 pr-4 text-right">
                  <Link
                    href={`/minas/${mina.id}?pestana=nomina&mes=${mesSel}`}
                    aria-label={`Abrir la nómina de ${mina.nombre}`}
                    className="text-tinta-suave group-hover:text-marca-fuerte"
                  >
                    <ChevronRight className="ml-auto size-4" aria-hidden />
                  </Link>
                </Td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="font-bold">
              <th scope="row" className="px-3 py-3 text-left" colSpan={2}>
                Total {faltan ? `(${conNomina.length} con nómina)` : ""}
              </th>
              <Td num className="border-0">{fmtTon(toneladas)}</Td>
              <Td num className="border-0">{fmtMillones(ingresos)}</Td>
              <Td num className="border-0">{fmtMillones(total.nomina)}</Td>
              <Td num className="border-0">{fmtMillones(total.ajustes)}</Td>
              <Td num className="border-0">{fmtMillones(margenTotal)}</Td>
              <Td className="border-0" />
              <Td num className="border-0">{fmtPct(total.margenPct)}</Td>
              <Td className="border-0" />
              <Td className="border-0" />
            </tr>
          </tfoot>
        </TableWrap>
      </Card>
    </Restringido>
  );
}
