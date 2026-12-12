"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronRight, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Hoja } from "@/components/ui/hoja";
import { BarraFiltros, LineaFiltro } from "@/components/filtros";
import { Card, CardHeader, StatCard } from "@/components/ui/card";
import { FOCO, Select } from "@/components/ui/fields";
import { TableWrap, Td, Th } from "@/components/ui/table";
import { NombreMina } from "@/components/nombre-mina";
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
import type { Mina } from "@/lib/types";
import { EtiquetaTitulo, IconoMina } from "@/components/ui/titulo-mina";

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
  const [hoja, setHoja] = useState(false);

  return (
    <Restringido permitido={puedeVerFinanzas}>
      <PageHeader
        titulo="Resumen y margen por mina"
        tituloBarra="Resumen y margen"
        subtitulo={`${may(nombreMes(mes))} ${anio}`}
        descripcion="Margen = ingresos por toneladas despachadas − nómina + ajustes del mes."
      />

      <BarraFiltros className="mb-5 max-sm:-mt-5 max-sm:mb-0 max-sm:border-y-0 max-sm:py-2" descargas={<ExportButtons que={`el resumen de ${nombreMes(mes)}`} />}>
        <LineaFiltro
          resumen={`${may(nombreMes(mes))} ${anio} · ${tituloId === "todos" ? "todos los títulos" : `título ${datos.titulos.find((t) => t.id === tituloId)?.codigo}`}`}
          onAbrir={() => setHoja(true)}
          className="-my-2"
        />
        <Select aria-label="Mes" value={mesSel} onChange={(e) => setMesSel(e.target.value)} className="capitalize max-sm:hidden sm:w-52">
          {mesesRecientes(datos.hoy).map((x) => (
            <option key={`${x.anio}-${x.mes}`} value={`${x.anio}-${x.mes}`}>
              {nombreMes(x.mes)} {x.anio}
            </option>
          ))}
        </Select>
        <Select aria-label="Título minero" value={tituloId} onChange={(e) => setTituloId(e.target.value)} className="max-sm:hidden sm:w-48">
          <option value="todos">Todos los títulos</option>
          {datos.titulos.map((t) => (
            <option key={t.id} value={t.id}>
              Título {t.codigo}
            </option>
          ))}
        </Select>
        {!puedeGestionarNomina(rol) && (
          <p className="inline-flex items-center gap-1.5 text-sm text-tinta-suave max-sm:hidden sm:ml-auto">
            <Lock className="size-4 shrink-0" aria-hidden /> Solo el administrador y el superadministrador suben la nómina y ajustan el margen.
          </p>
        )}
      </BarraFiltros>

      {hoja && (
        <HojaMargen
          onClose={() => setHoja(false)}
          mesSel={mesSel}
          tituloId={tituloId}
          onAplicar={(m, t) => {
            setMesSel(m);
            setTituloId(t);
          }}
        />
      )}

      <MargenCelular filas={filas} total={total} toneladas={toneladas} mes={mes} mesSel={mesSel} tituloId={tituloId} soloLectura={!puedeGestionarNomina(rol)} />

      <div className="cifras-movil grid grid-cols-2 gap-3 max-sm:hidden lg:grid-cols-4">
        <StatCard etiqueta="Ingresos" valor={fmtMillones(ingresos)} detalle={`${fmtTon(toneladas)} despachadas`} acento="acopio" acentoSoloCelular />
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
      <Card className="mt-5 max-sm:hidden">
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
      <ExportarCelular que={`el resumen de ${nombreMes(mes)}`} />
    </Restringido>
  );
}

const may = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** Celular: el mes y el título se eligen en una hoja y se aplican juntos. */
function HojaMargen({
  onClose,
  mesSel,
  tituloId,
  onAplicar,
}: {
  onClose: () => void;
  mesSel: string;
  tituloId: string;
  onAplicar: (mes: string, titulo: string) => void;
}) {
  const datos = useDatos();
  const [m, setM] = useState(mesSel);
  const [t, setT] = useState(tituloId);
  const elegido = mesesRecientes(datos.hoy).find((x) => `${x.anio}-${x.mes}` === m);
  return (
    <Hoja abierta onClose={onClose} titulo="Qué quiere ver" sub="Se aplica al margen y a sus exportaciones">
      <div className="grid gap-4 px-4 pt-4 pb-5">
        <fieldset>
          <legend className="mb-2 text-sm font-medium">Mes</legend>
          <div className="grid grid-cols-2 gap-2">
            {mesesRecientes(datos.hoy).map((x) => {
              const v = `${x.anio}-${x.mes}`;
              return (
                <button
                  key={v}
                  type="button"
                  aria-pressed={v === m}
                  onClick={() => setM(v)}
                  className={cn(
                    "h-11 rounded-lg border text-sm font-semibold",
                    FOCO,
                    v === m ? "border-tinta bg-tinta text-white" : "border-linea bg-panel text-tinta",
                  )}
                >
                  {may(nombreMes(x.mes))} {x.anio}
                </button>
              );
            })}
          </div>
        </fieldset>
        <div className="grid gap-1.5">
          <label htmlFor="margen-titulo" className="text-sm font-medium">
            Título minero
          </label>
          <Select id="margen-titulo" value={t} onChange={(e) => setT(e.target.value)} className="h-12">
            <option value="todos">Todos los títulos</option>
            {datos.titulos.map((x) => (
              <option key={x.id} value={x.id}>
                Título {x.codigo}
              </option>
            ))}
          </Select>
        </div>
        <div className="mt-1 grid grid-cols-[auto_1fr] gap-2">
          <Button variante="secundario" className="h-12 px-5" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            className="h-12"
            onClick={() => {
              onAplicar(m, t);
              onClose();
            }}
          >
            Ver {elegido ? nombreMes(elegido.mes) : "el mes"}
          </Button>
        </div>
      </div>
    </Hoja>
  );
}

type Fila = { mina: Mina; margen: ReturnType<typeof margenDeMina> };

/** Celular: la cuenta del mes y las minas de la que más pierde a la que más gana, sin la tabla ancha. */
function MargenCelular({
  filas,
  total,
  toneladas,
  mes,
  mesSel,
  tituloId,
  soloLectura,
}: {
  filas: Fila[];
  total: ReturnType<typeof sumarMargenes>;
  toneladas: number;
  mes: number;
  mesSel: string;
  tituloId: string;
  soloLectura: boolean;
}) {
  const datos = useDatos();
  const [todas, setTodas] = useState(false);
  const conMargen = filas.filter((f) => f.margen.margen !== null);
  const perdida = conMargen.filter((f) => f.margen.margen! < 0).sort((a, b) => a.margen.margen! - b.margen.margen!);
  const ganancia = conMargen.filter((f) => f.margen.margen! >= 0).sort((a, b) => b.margen.margen! - a.margen.margen!);
  const VISIBLES = 6;
  const sinNomina = filas.filter((f) => f.margen.nomina === null);
  const fueraDelMargen = datos.minas.filter((m) => idsDeMinas(datos.minas, tituloId, "todas").includes(m.id) && !permite(m.estado, "enMargen"));
  const conNomina = filas.length - sinNomina.length;

  const Renglon = ({ mina, margen }: Fila) => {
    const porConfirmar = mina.nombre.includes("(por confirmar)");
    const negativo = margen.margen! < 0;
    const pct = margen.margenPct;
    return (
      <li>
        <Link href={`/minas/${mina.id}?pestana=nomina&mes=${mesSel}`} className={cn("flex min-h-16 items-center gap-3 px-4 py-3", FOCO)}>
          <span className="min-w-0 flex-1">
            <span className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1">
              <span className="truncate font-semibold">
                <IconoMina className="mr-1.5 inline-block -translate-y-px align-middle" />
                {mina.nombre.replace(" (por confirmar)", "")}
              </span>
              {porConfirmar && <span className="rounded bg-stone-100 px-1.5 py-0.5 text-xs font-normal text-tinta-suave">por confirmar</span>}
              <EtiquetaTitulo codigo={datos.titulos.find((t) => t.id === mina.tituloId)?.codigo} pequena />
            </span>
            {pct === null ? (
              <span className="mt-0.5 block text-sm text-tinta-suave">Sin despachos en el mes</span>
            ) : (
            <span className="mt-1.5 flex items-center gap-2">
              <span className="h-1.5 w-36 overflow-hidden rounded-full bg-stone-200" aria-hidden>
                <span
                  className={cn("block h-full rounded-full", negativo ? "bg-error" : "bg-marca")}
                  style={{ width: `${Math.min(100, Math.abs(pct ?? 0))}%` }}
                />
              </span>
              <span className={cn("text-sm tabular-nums", negativo ? "text-error" : "text-tinta-suave")}>{fmtPct(pct)}</span>
            </span>
            )}
          </span>
          <span className={cn("font-semibold tabular-nums", negativo && "text-error")}>{fmtMillones(margen.margen)}</span>
          <ChevronRight className="size-4 shrink-0 text-tinta-suave" aria-hidden />
        </Link>
      </li>
    );
  };

  return (
    <div className="sm:hidden">
      <Card className="px-4 py-3">
        <dl className="grid gap-2 text-[15px]">
          <div className="flex items-baseline justify-between gap-3">
            <dt>
              Ingresos <span className="text-sm text-tinta-suave">{fmtTon(toneladas)} despachadas</span>
            </dt>
            <dd className="tabular-nums">{fmtMillones(total.ingresos)}</dd>
          </div>
          <div className="flex items-baseline justify-between gap-3">
            <dt>
              Nómina{" "}
              <span className="text-sm text-tinta-suave">
                {conNomina} {conNomina === 1 ? "mina cargada" : "minas cargadas"}
              </span>
            </dt>
            <dd className="tabular-nums">– {fmtMillones(total.nomina)}</dd>
          </div>
          <div className="flex items-baseline justify-between gap-3">
            <dt>
              Otros <span className="text-sm text-tinta-suave">costos e ingresos</span>
            </dt>
            <dd className="tabular-nums">
              {total.ajustes < 0 ? "– " : "+ "}
              {fmtMillones(Math.abs(total.ajustes))}
            </dd>
          </div>
          <div className="flex items-baseline justify-between gap-3 border-t border-tinta pt-2">
            <dt className="font-semibold">Margen{total.sinNomina ? " parcial" : ""}</dt>
            <dd className={cn("text-xl font-bold tabular-nums", total.margen !== null && total.margen < 0 && "text-error")}>{fmtMillones(total.margen)}</dd>
          </div>
        </dl>
        <p className="mt-1 text-right text-sm text-tinta-suave">
          {total.margen === null
            ? "Sin nómina cargada"
            : total.sinNomina
              ? `No incluye ${total.sinNomina} ${total.sinNomina === 1 ? "mina" : "minas"} sin nómina`
              : total.margenPct === null
                ? "Sin ingresos"
                : `${fmtPct(total.margenPct)} de los ingresos`}
        </p>
      </Card>

      {perdida.length > 0 && (
        <>
          <div className="mt-3 flex items-baseline justify-between gap-2 py-2.5">
            <h2 className="font-semibold text-error">Con pérdida</h2>
            <span className="text-sm text-tinta-suave">
              {perdida.length} {perdida.length === 1 ? "mina" : "minas"}
            </span>
          </div>
          <Card>
            <ul className="divide-y divide-linea">
              {perdida.map((f) => (
                <Renglon key={f.mina.id} {...f} />
              ))}
            </ul>
          </Card>
        </>
      )}

      {ganancia.length > 0 && (
        <>
          <div className="mt-3 flex items-baseline justify-between gap-2 py-2.5">
            <h2 className="font-semibold">Con ganancia</h2>
            <span className="text-sm text-tinta-suave">de mayor a menor · millones</span>
          </div>
          <Card>
            <ul className="divide-y divide-linea">
              {(todas ? ganancia : ganancia.slice(0, VISIBLES)).map((f) => (
                <Renglon key={f.mina.id} {...f} />
              ))}
            </ul>
            {ganancia.length > VISIBLES && (
              <button
                type="button"
                onClick={() => setTodas((v) => !v)}
                className={cn("h-12 w-full border-t border-linea font-semibold text-marca-fuerte", FOCO)}
              >
                {todas ? "Ver menos" : `Ver las otras ${ganancia.length - VISIBLES} con ganancia`}
              </button>
            )}
          </Card>
        </>
      )}

      {sinNomina.length > 0 && (
        <>
          <div className="mt-3 flex items-baseline justify-between gap-2 py-2.5">
            <h2 className="font-semibold text-aviso">Sin nómina de {nombreMes(mes)}</h2>
            <span className="text-sm text-tinta-suave">
              {sinNomina.length} {sinNomina.length === 1 ? "mina" : "minas"}
            </span>
          </div>
          <Card>
            <ul className="divide-y divide-linea">
              {sinNomina.map(({ mina, margen }) => (
                <li key={mina.id}>
                  <Link href={`/minas/${mina.id}?pestana=nomina&mes=${mesSel}`} className={cn("flex min-h-14 items-center gap-3 px-4 py-3", FOCO)}>
                    <span className="min-w-0 flex-1">
                      <span className="flex min-w-0 items-center gap-1.5">
                        <span className="truncate font-semibold">
                          <IconoMina className="mr-1.5 inline-block -translate-y-px align-middle" />
                          {mina.nombre.replace(" (por confirmar)", "")}
                        </span>
                        <EtiquetaTitulo codigo={datos.titulos.find((t) => t.id === mina.tituloId)?.codigo} pequena />
                      </span>
                      <span className="block text-sm text-tinta-suave">
                        {fmtMillones(margen.ingresos)} de ingresos · {soloLectura ? "nómina pendiente" : "subir la nómina"}
                      </span>
                    </span>
                    <ChevronRight className="size-4 shrink-0 text-tinta-suave" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        </>
      )}

      <p className="mt-4 text-sm text-tinta-suave">
        {fueraDelMargen.length > 0 &&
          `${fueraDelMargen.length} ${fueraDelMargen.length === 1 ? "mina no entra" : "minas no entran"} al margen por su estado (${fueraDelMargen
            .map((m) => m.nombre.replace(" (por confirmar)", ""))
            .join(", ")}). `}
        Margen = ingresos por toneladas despachadas − nómina + otros costos e ingresos.
      </p>
      {soloLectura && (
        <p className="mt-2 flex items-center gap-1.5 text-sm text-tinta-suave">
          <Lock className="size-4 shrink-0" aria-hidden /> Solo el administrador sube la nómina y ajusta el margen.
        </p>
      )}
    </div>
  );
}
