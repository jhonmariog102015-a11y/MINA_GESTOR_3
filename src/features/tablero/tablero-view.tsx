"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronRight, Info } from "lucide-react";
import { Card, CardHeader, StatCard } from "@/components/ui/card";
import { Segmented } from "@/components/ui/fields";
import { TableWrap, Td, Th, ThOrden, type Orden } from "@/components/ui/table";
import { NombreMina } from "@/components/nombre-mina";
import { PorTituloChart, ProduccionDiariaChart, type Unidad } from "@/components/charts";
import { ExportButtons, ExportarCelular } from "@/components/export-buttons";
import { BarraFiltros, FiltrosTablero, useFiltroTituloMina, usePeriodo } from "@/components/filtros";
import { PageHeader, Restringido } from "@/components/layout/page-header";
import { avanceDeMina, idsDeMinas, metaDelMes, metricas } from "@/lib/datos/consultas";
import { useDatos } from "@/lib/datos/store";
import { useSesion } from "@/lib/datos/sesion";
import { nombreMes, rangoDePeriodo, type Periodo } from "@/lib/fechas";
import { Button } from "@/components/ui/button";
import { fmtDos, fmtEntero, fmtPct, fmtTon } from "@/lib/formato";
import { puedeConsultar, puedeVerFinanzas } from "@/lib/permisos";
import { cn } from "@/lib/cn";
import { situacionPlazo } from "@/lib/calculos";
import { PlazoBadge } from "@/features/requerimientos/requerimientos-card";
import { textoFalta, usePendientesRegistro, type Falta } from "@/components/layout/campana-registro";
import { permite } from "@/lib/estado-mina";
import { MOSTRAR_REQUERIMIENTOS } from "@/lib/fases";

export function TableroView() {
  const datos = useDatos();
  const { rol } = useSesion();
  const [periodo, setPeriodo] = usePeriodo();
  const { tituloId, minaId, setTituloId, setMinaId } = useFiltroTituloMina();
  const [unidad, setUnidad] = useState<Unidad>("toneladas");
  const [orden, setOrden] = useState<Orden<ClaveOrden>>({ clave: "titulo", desc: false });
  const finanzas = puedeVerFinanzas(rol);
  // Lo mismo que cuenta la campana, mina por mina, para la columna "registro de hoy" de la tabla.
  const pendientes = usePendientesRegistro();
  const faltaDe = new Map(pendientes.faltas.map((f) => [f.mina.id, f]));

  const rango = rangoDePeriodo(periodo, datos.hoy);
  const tituloPorId = (id: string) => datos.titulos.find((t) => t.id === id);
  const ids = idsDeMinas(datos.minas, tituloId, minaId);
  // Los datos de ejemplo son pocos: se calculan en cada render sin memorizar.
  const m = metricas(datos, ids, rango);
  const metaMes = metaDelMes(datos, ids);
  const porTitulo = datos.titulos.filter((t) => tituloId === "todos" || t.id === tituloId).map((t) => {
    const mt = metricas(datos, idsDeMinas(datos.minas, t.id, "todas"), rango);
    return { titulo: t.codigo, carbon: mt.produccion.tonCarbon, despachado: mt.despacho.toneladas };
  });
  const filasMinas = datos.minas
    .filter((x) => ids.includes(x.id))
    .map((x) => ({
      mina: x,
      m: metricas(datos, [x.id], rango),
      avance: avanceDeMina(datos, x.id),
    }));
  // Por defecto, agrupadas por título (como están en el Excel); al hacer clic en una columna, de mayor a menor.
  const valorOrden = (f: (typeof filasMinas)[number]): number | string => {
    switch (orden.clave) {
      case "titulo": return `${tituloPorId(f.mina.tituloId)?.codigo ?? ""} ${f.mina.nombre}`;
      case "carbon": return f.m.produccion.tonCarbon;
      case "despachado": return f.m.despacho.toneladas;
      case "rendimiento": return f.m.rendimiento ?? -1;
      case "avance": return f.avance?.avance ?? -1;
    }
  };
  const filasOrdenadas = [...filasMinas].sort((a, b) => {
    const va = valorOrden(a);
    const vb = valorOrden(b);
    const c = typeof va === "string" ? va.localeCompare(String(vb), "es") : va - (vb as number);
    return orden.desc ? -c : c;
  });

  return (
    <Restringido permitido={puedeConsultar}>
      <PageHeader
        titulo="Tablero general"
      />

      <BarraFiltros className="mb-5 max-sm:-mt-5 max-sm:mb-0 max-sm:border-y-0 max-sm:py-2" descargas={<ExportButtons que="el resumen" />}>
        <FiltrosTablero
          periodo={periodo}
          tituloId={tituloId}
          minaId={minaId}
          onPeriodo={setPeriodo}
          onTitulo={setTituloId}
          onMina={setMinaId}
        />
      </BarraFiltros>

      {/* El registro pendiente ya no ocupa una tarjeta aquí: lo avisa la campana de la barra superior. */}
      {MOSTRAR_REQUERIMIENTOS && <AlertasRequerimientos minaIds={ids} />}

      <div className="cifras-movil mt-5 grid max-sm:mt-0 grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          etiqueta="Carbón extraído"
          valor={fmtTon(m.produccion.tonCarbon)}
          detalle={`${fmtEntero(m.produccion.cochesCarbon)} coches · peña ${fmtTon(m.produccion.tonPena)}`}
          acento="carbon"
        />
        <StatCard
          etiqueta="Despachado en acopio"
          valor={fmtTon(m.despacho.toneladas)}
          detalle={`${fmtEntero(m.despacho.viajes)} viajes · cenizas ${fmtPct(m.despacho.cenizasPct)}`}
          acento="acopio"
        />
        <StatCard
          etiqueta="Personal bajo tierra"
          valor={fmtEntero(m.efectivo)}
          detalle={`de ${fmtEntero(m.nomina)} en nómina activa`}
        />
        <StatCard
          etiqueta="Rendimiento por hombre"
          valor={m.rendimiento === null ? "—" : `${fmtDos(m.rendimiento)} t`}
          detalle="por persona bajo tierra al día"
        />
      </div>


      {metaMes && (
        <Card className="mt-5 p-4">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-display text-[15px] font-bold">Meta de {nombreMes(Number(datos.hoy.slice(5, 7)))}</h2>
            <p className="font-display text-lg font-bold tabular-nums">{fmtEntero(metaMes.avance * 100)} %</p>
          </div>
          <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-stone-100" role="progressbar" aria-label="Avance de la meta del mes" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, Math.round(metaMes.avance * 100))}>
            <div className="h-full rounded-full bg-marca" style={{ width: `${Math.min(100, metaMes.avance * 100)}%` }} />
          </div>
          <p className="mt-2 text-sm tabular-nums">
            <strong>{fmtTon(metaMes.logrado)}</strong> <span className="text-tinta-suave">de {fmtTon(metaMes.meta)} · {metaMes.minasConMeta}{" "}
            {metaMes.minasConMeta === 1 ? "mina" : "minas"} con meta · al ritmo actual cierra en {fmtTon(proyeccionDelMes(metaMes.logrado, datos.hoy))}</span>
          </p>
          <p className="mt-1.5 flex items-start gap-1.5 text-sm text-tinta-suave">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
            Es del mes completo: no cambia con el período elegido arriba. Las metas diarias y quincenales se suman en su equivalente del mes.
          </p>
        </Card>
      )}

      {/* Celular: las minas, primero las más atrasadas, y el gráfico por título plegado. */}
      <MinasCelular filas={filasMinas} codigoDe={(id) => tituloPorId(id)?.codigo} />
      <details className="group mt-5 -mx-4 border-y border-linea bg-panel sm:hidden">
        <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
          <span>
            <span className="block font-display text-[15px] font-bold">Por título minero</span>
            <span className="block text-sm text-tinta-suave">carbón extraído frente a lo despachado</span>
          </span>
          <ChevronRight className="size-5 shrink-0 text-tinta-suave transition-transform group-open:rotate-90" aria-hidden />
        </summary>
        <div className="px-3 pb-4">
          <PorTituloChart datos={porTitulo} />
        </div>
      </details>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardHeader
            titulo="Producción diaria"
            descripcion="Carbón y peña registrados por los encargados"
            accion={
              <Segmented
                etiqueta="Unidad"
                valor={unidad}
                onChange={setUnidad}
                opciones={[
                  { valor: "toneladas", etiqueta: "Toneladas" },
                  { valor: "coches", etiqueta: "Coches" },
                ]}
              />
            }
          />
          <div className="p-3 sm:p-4">
            {m.serie.length ? <ProduccionDiariaChart datos={m.serie} unidad={unidad} /> : <SinDatos periodo={periodo} onPeriodo={setPeriodo} />}
          </div>
        </Card>
        <Card className="max-sm:hidden">
          <CardHeader titulo="Por título minero" descripcion="Carbón extraído frente a lo despachado" />
          <div className="p-3 sm:p-4">
            <PorTituloChart datos={porTitulo} />
          </div>
        </Card>
      </div>

      <Card className="mt-5 max-sm:hidden">
        <CardHeader
          titulo="Comparativo de minas"
          descripcion={
            orden.clave === "titulo"
              ? "Agrupado por título. Haga clic en una columna para ordenar; bajo cada nombre, si ya tiene el registro de hoy."
              : "Haga clic en una columna para ordenar; bajo cada nombre, si ya tiene el registro de hoy."
          }
          accion={
            finanzas && (
              <Link href="/margen" className="text-sm font-medium text-marca-fuerte hover:underline">
                Ver margen por mina
              </Link>
            )
          }
        />
        <TableWrap titulo="Comparativo de minas" className="lg:max-h-none">
          <thead>
            <tr>
              <Th className="left-0 z-20">Mina · registro de hoy</Th>
              <ThOrden clave="titulo" orden={orden} onOrden={setOrden}>Título</ThOrden>
              <ThOrden clave="carbon" orden={orden} onOrden={setOrden} num>Carbón</ThOrden>
              <Th num>Peña</Th>
              <ThOrden clave="despachado" orden={orden} onOrden={setOrden} num>Despachado</ThOrden>
              <Th num>Cenizas</Th>
              <Th num>Bajo tierra</Th>
              <ThOrden clave="rendimiento" orden={orden} onOrden={setOrden} num>Rendimiento por hombre</ThOrden>
              <ThOrden clave="avance" orden={orden} onOrden={setOrden} num title="Avance de la meta de cada mina en su propio período (día, quincena o mes)">
                Avance de la meta
              </ThOrden>
            </tr>
          </thead>
          <tbody>
            {filasOrdenadas.map(({ mina, m: mm, avance }) => (
              <tr key={mina.id} className="group hover:bg-stone-50">
                <th
                  scope="row"
                  className="sticky left-0 border-b border-linea bg-panel px-3 py-2.5 text-left font-medium whitespace-nowrap group-hover:bg-stone-50"
                >
                  <Link href={`/minas/${mina.id}`} className="text-marca-fuerte hover:underline">
                    <NombreMina nombre={mina.nombre} />
                  </Link>
                  <EstadoRegistro falta={faltaDe.get(mina.id)} anterior={pendientes.anterior} hoyCuenta={pendientes.hoyCuenta} activa={permite(mina.estado, "produce")} />
                </th>
                <Td className="font-mono text-[13px]">{tituloPorId(mina.tituloId)?.codigo}</Td>
                <Td num>{fmtTon(mm.produccion.tonCarbon)}</Td>
                <Td num>{fmtTon(mm.produccion.tonPena)}</Td>
                <Td num>{fmtTon(mm.despacho.toneladas)}</Td>
                <Td num>{fmtPct(mm.despacho.cenizasPct)}</Td>
                <Td num>
                  {mm.efectivo} / {mm.nomina}
                </Td>
                <Td num>{mm.rendimiento === null ? "—" : `${fmtDos(mm.rendimiento)} t`}</Td>
                <Td num className={cn(avance && (avance.atrasada ? "text-aviso" : "text-bien"), "font-medium")}>
                  {avance ? (
                    <>
                      {fmtEntero(avance.avance * 100)} %
                      {avance.atrasada && (
                        <span
                          title="Va por debajo de lo que debería llevar a esta altura de su período"
                          className="cursor-help underline decoration-dotted underline-offset-2"
                        >
                          {" "}· atrasada
                        </span>
                      )}
                    </>
                  ) : (
                    "—"
                  )}
                </Td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      </Card>
      <ExportarCelular que="el resumen" />
    </Restringido>
  );
}

type ClaveOrden = "titulo" | "carbon" | "despachado" | "rendimiento" | "avance";

/**
 * Estado del registro de la mina, con texto y color: "Falta lun 7" (rojo), "Sin registro de hoy" (ámbar, desde la hora de cierre),
 * "Sin registro aún" (gris, antes del cierre: los turnos siguen abiertos) o "Al día" (verde).
 */
function EstadoRegistro({ falta, anterior, hoyCuenta, activa }: { falta?: Falta; anterior: string; hoyCuenta: boolean; activa: boolean }) {
  // Mantenimiento, cierre o abandono: no se espera registro, y se dice (una línea vacía no deja saber si está al día).
  if (!activa) return <span className="mt-0.5 block text-[13px] text-tinta-suave">No lleva registro diario</span>;
  const tono = falta ? (falta.anterior ? "rojo" : hoyCuenta ? "ambar" : "neutro") : "ok";
  return (
    <span
      className={cn(
        "mt-0.5 flex items-center gap-1.5 text-[13px] font-semibold",
        tono === "rojo" ? "text-error" : tono === "ambar" ? "text-aviso" : tono === "neutro" ? "font-normal text-tinta-suave" : "text-bien",
      )}
    >
      <span aria-hidden className={cn("size-2 rounded-full", tono === "rojo" ? "bg-error" : tono === "ambar" ? "bg-aviso-punto" : tono === "neutro" ? "bg-stone-400" : "bg-bien")} />
      {falta ? textoFalta(falta, anterior, hoyCuenta) : "Al día"}
    </span>
  );
}

/** Período anterior al elegido, para ofrecerlo cuando el actual aún no tiene registros (comienzo de quincena o de mes). */
const ANTERIOR: Partial<Record<Periodo, { valor: Periodo; texto: string }>> = {
  quincena: { valor: "quincena-anterior", texto: "Ver la quincena anterior" },
  mes: { valor: "mes-anterior", texto: "Ver el mes anterior" },
};

function SinDatos({ periodo, onPeriodo }: { periodo: Periodo; onPeriodo: (p: Periodo) => void }) {
  const anterior = ANTERIOR[periodo];
  return (
    <div className="py-14 text-center text-sm text-tinta-suave">
      <p>Aún no hay registros en este período.</p>
      {anterior && (
        <Button variante="secundario" className="mt-3" onClick={() => onPeriodo(anterior.valor)}>
          {anterior.texto}
        </Button>
      )}
    </div>
  );
}

/** Requerimientos de la ANM vencidos o que vencen en los próximos 15 días, para las minas del filtro. */
function AlertasRequerimientos({ minaIds }: { minaIds: string[] }) {
  const datos = useDatos();
  const titulos = new Set(datos.minas.filter((m) => minaIds.includes(m.id)).map((m) => m.tituloId));
  const alertas = datos.requerimientos
    .filter((r) => titulos.has(r.tituloId) && (!r.minaId || minaIds.includes(r.minaId)))
    .map((r) => ({ r, situacion: situacionPlazo(r, datos.hoy) }))
    .filter((x) => x.situacion === "VENCIDO" || x.situacion === "POR_VENCER")
    .sort((a, b) => (a.r.vence ?? "").localeCompare(b.r.vence ?? ""));
  if (alertas.length === 0) return null;
  return (
    <Card className="mt-3 border-aviso-borde">
      <CardHeader
        titulo="Requerimientos de la autoridad minera por atender"
        descripcion={resumenAlertas(
          alertas.filter((a) => a.situacion === "VENCIDO").length,
          alertas.filter((a) => a.situacion === "POR_VENCER").length,
        )}
      />
      <ul className="divide-y divide-linea">
        {alertas.map(({ r, situacion }) => {
          const titulo = datos.titulos.find((t) => t.id === r.tituloId);
          const mina = r.minaId ? datos.minas.find((m) => m.id === r.minaId) : null;
          return (
            <li key={r.id}>
              <Link
                href={mina ? `/minas/${mina.id}` : `/titulos/${r.tituloId}`}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm hover:bg-stone-50 sm:px-5"
              >
                <span>
                  <span className="font-medium">{r.descripcion}</span>
                  <span className="block text-xs text-tinta-suave">
                    Título {titulo?.codigo}
                    {mina && ` · ${mina.nombre}`} · {r.acto}
                  </span>
                </span>
                <PlazoBadge situacion={situacion} vence={r.vence} />
              </Link>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

/** "1 vencido · 2 vencen en los próximos 15 días", con singular y plural correctos y sin partes en cero. */
function resumenAlertas(vencidos: number, porVencer: number): string {
  const partes: string[] = [];
  if (vencidos > 0) partes.push(vencidos === 1 ? "1 vencido" : `${vencidos} vencidos`);
  if (porVencer > 0) partes.push(porVencer === 1 ? "1 vence en los próximos 15 días" : `${porVencer} vencen en los próximos 15 días`);
  return partes.join(" · ");
}

/** Toneladas con que cerraría el mes si sigue al mismo ritmo diario. */
function proyeccionDelMes(logrado: number, hoy: string) {
  const [anio, mes, dia] = hoy.split("-").map(Number);
  const diasDelMes = new Date(Date.UTC(anio, mes, 0)).getUTCDate();
  return (logrado / dia) * diasDelMes;
}

type FilaMina = { mina: { id: string; nombre: string; tituloId: string }; m: ReturnType<typeof metricas>; avance: ReturnType<typeof avanceDeMina> };

const VISIBLES_CELULAR = 8;

function MinasCelular({ filas, codigoDe }: { filas: FilaMina[]; codigoDe: (tituloId: string) => string | undefined }) {
  const [todas, setTodas] = useState(false);
  // Primero las que van más atrasadas; las que no tienen meta, al final.
  const orden = [...filas].sort((a, b) => (a.avance?.avance ?? Infinity) - (b.avance?.avance ?? Infinity));
  const visibles = todas ? orden : orden.slice(0, VISIBLES_CELULAR);
  return (
    <Card className="mt-5 sm:hidden">
      <div className="flex items-baseline justify-between gap-3 border-b border-linea px-4 py-3">
        <h2 className="font-display text-[15px] font-bold">Minas</h2>
        <p className="text-sm text-tinta-suave">primero las más atrasadas</p>
      </div>
      <ul className="divide-y divide-linea">
        {visibles.map(({ mina, m, avance }) => (
          <li key={mina.id}>
            <Link href={`/minas/${mina.id}`} className="flex items-center gap-3 px-4 py-3 active:bg-stone-50">
              <span className="min-w-0 flex-1">
                <span className="block truncate">
                  <span className="font-semibold">{mina.nombre}</span>
                  <span className="text-sm text-tinta-suave"> · {codigoDe(mina.tituloId)}</span>
                </span>
                {avance ? (
                  <span className="mt-1.5 flex items-center gap-2">
                    <span className="h-2 flex-1 overflow-hidden rounded-full bg-stone-100" aria-hidden>
                      <span
                        className={cn("block h-full rounded-full", avance.atrasada ? "bg-error" : "bg-bien")}
                        style={{ width: `${Math.min(100, avance.avance * 100)}%` }}
                      />
                    </span>
                    <span className={cn("shrink-0 text-sm font-semibold tabular-nums", avance.atrasada ? "text-error" : "text-bien")}>
                      {fmtEntero(avance.avance * 100)} %{avance.atrasada ? " · atrasada" : ""}
                    </span>
                  </span>
                ) : (
                  <span className="mt-1 block text-sm text-tinta-suave">Sin meta</span>
                )}
              </span>
              <span className="shrink-0 text-right tabular-nums">
                <span className="block font-semibold">{fmtTon(m.produccion.tonCarbon)}</span>
                <span className="block text-sm text-tinta-suave">desp. {fmtTon(m.despacho.toneladas)}</span>
              </span>
              <ChevronRight className="size-4 shrink-0 text-tinta-suave" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
      {filas.length > VISIBLES_CELULAR && (
        <button
          type="button"
          onClick={() => setTodas((t) => !t)}
          className="flex min-h-12 w-full items-center justify-center border-t border-linea px-4 text-sm font-semibold text-marca-fuerte"
        >
          {todas ? "Ver menos" : `Ver las ${filas.length} minas`}
        </button>
      )}
    </Card>
  );
}
