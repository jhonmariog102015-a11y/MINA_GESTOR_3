"use client";

import Link from "next/link";
import { Lock } from "lucide-react";
import { Card, CardHeader, StatCard } from "@/components/ui/card";
import { Select } from "@/components/ui/fields";
import { TableWrap, Td, Th } from "@/components/ui/table";
import { MargenChart } from "@/components/charts";
import { ExportButtons, ExportarCelular } from "@/components/export-buttons";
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

  return (
    <Restringido permitido={puedeVerFinanzas}>
      <PageHeader
        titulo="Resumen y margen por mina"
        descripcion="Margen = ingresos por toneladas despachadas − nómina + ajustes del mes."
        acciones={<ExportButtons que={`el resumen de ${nombreMes(mes)}`} />}
      />

      <Card className="mb-5 flex flex-wrap items-center gap-3 p-4">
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
      </Card>

      <div className="cifras-movil grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard etiqueta="Ingresos" valor={fmtMillones(ingresos)} detalle={`${fmtTon(toneladas)} despachadas`} acento="acopio" />
        <StatCard
          etiqueta="Nómina"
          valor={fmtMillones(total.nomina)}
          detalle={faltan ? `Faltan ${faltan} ${faltan === 1 ? "mina" : "minas"} por subir` : "Todas las minas cargadas"}
          acento="carbon"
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
          acento="marca"
        />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <Card>
          <CardHeader titulo={`Detalle por mina · ${nombreMes(mes)} ${anio}`} descripcion="Toque una mina para ver su nómina y ajustar el margen" />
          <TableWrap titulo="Margen por mina">
            <thead>
              <tr>
                <Th>Mina</Th>
                <Th>Título</Th>
                <Th num>Despachado</Th>
                <Th num>Ingresos</Th>
                <Th num>Nómina</Th>
                <Th num>Ajustes</Th>
                <Th num>Margen</Th>
                <Th num>Margen %</Th>
                <Th num>Meta</Th>
              </tr>
            </thead>
            <tbody>
              {filas.map(({ mina, margen, avance }) => (
                <tr key={mina.id} className="hover:bg-stone-50">
                  <th scope="row" className="border-b border-linea px-3 py-2.5 text-left font-medium whitespace-nowrap">
                    <Link href={`/minas/${mina.id}?pestana=nomina&mes=${mesSel}`} className="text-marca-fuerte hover:underline">
                      {mina.nombre}
                    </Link>
                  </th>
                  <Td className="font-mono text-xs">{datos.titulos.find((t) => t.id === mina.tituloId)?.codigo}</Td>
                  <Td num>{fmtTon(margen.toneladasDespachadas)}</Td>
                  <Td num>{fmtMillones(margen.ingresos)}</Td>
                  <Td num>{margen.nomina === null ? <span className="text-amber-700">Pendiente</span> : fmtMillones(margen.nomina)}</Td>
                  <Td num className={cn(margen.ajustes < 0 && "text-rose-700")}>{margen.ajustes ? fmtMillones(margen.ajustes) : "—"}</Td>
                  <Td num className={cn("font-semibold", margen.margen !== null && margen.margen < 0 && "text-rose-700")}>
                    {fmtMillones(margen.margen)}
                  </Td>
                  <Td num>{fmtPct(margen.margenPct)}</Td>
                  <Td num className={cn(avance && (avance.atrasada ? "text-amber-700" : "text-emerald-700"))}>
                    {avance ? `${fmtEntero(avance.avance * 100)} %${avance.atrasada ? " · atrasada" : ""}` : "—"}
                  </Td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        </Card>
        <Card>
          <CardHeader titulo="Margen por mina" descripcion="Millones de pesos; solo minas con nómina cargada" />
          <div className="p-3 sm:p-4">
            {conNomina.length ? (
              <MargenChart
                datos={conNomina
                  .map((f) => ({ mina: f.mina.nombre.replace(" (por confirmar)", ""), margen: f.margen.margen ?? 0 }))
                  .sort((a, b) => b.margen - a.margen)}
              />
            ) : (
              <p className="py-16 text-center text-sm text-tinta-suave">Aún no hay nóminas cargadas para este mes.</p>
            )}
          </div>
        </Card>
      </div>
      <ExportarCelular que={`el resumen de ${nombreMes(mes)}`} />
    </Restringido>
  );
}
