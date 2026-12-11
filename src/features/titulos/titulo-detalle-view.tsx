"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronRight, Pencil, Plus } from "lucide-react";
import { ESTADOS_MINA } from "@/lib/estado-mina";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader, Restringido, SoloSi } from "@/components/layout/page-header";
import { NoEncontrado } from "@/components/layout/no-encontrado";
import { avanceDeMina, metricas } from "@/lib/datos/consultas";
import { ETIQUETA_PERIODO_META } from "@/lib/calculos";
import { useDatos } from "@/lib/datos/store";
import { fechaCorta, rangoDePeriodo } from "@/lib/fechas";
import { fmtDos, fmtEntero, fmtTon, fmtUno } from "@/lib/formato";
import { puedeConsultar, puedeEditar } from "@/lib/permisos";
import { EstadoMinaBadge } from "./estado-mina";
import { Badge } from "@/components/ui/badge";
import { RequerimientosCard } from "@/features/requerimientos/requerimientos-card";
import { MOSTRAR_REQUERIMIENTOS } from "@/lib/fases";
import { NuevaMinaDialog, TituloDialog } from "./formularios";
import { useTituloDePestana } from "@/lib/use-titulo-pestana";
import { IconoMina } from "@/components/ui/titulo-mina";

export function TituloDetalleView({ tituloId }: { tituloId: string }) {
  const datos = useDatos();
  const [nueva, setNueva] = useState(false);
  const [editando, setEditando] = useState(false);
  const titulo = datos.titulos.find((t) => t.id === tituloId);
  const minas = datos.minas.filter((m) => m.tituloId === tituloId);
  const rango = rangoDePeriodo("quincena", datos.hoy);
  useTituloDePestana(titulo && `Título ${titulo.codigo}`);
  if (!titulo) return <NoEncontrado que="el título" volver={{ href: "/titulos", etiqueta: "Ver títulos y minas" }} />;

  return (
    <Restringido permitido={puedeConsultar}>
      <PageHeader
        migas={[{ href: "/titulos", etiqueta: "Títulos y minas" }]}
        titulo={`Título ${titulo.codigo}`}
        subtitulo={`${titulo.modalidad ?? "Modalidad por registrar"} · ${minas.length} ${minas.length === 1 ? "mina" : "minas"}`}
        accionesSoloEscritorio
        descripcion={
          <span className="flex flex-col gap-1">
            <span>
              {minas.length} {minas.length === 1 ? "mina" : "minas"} · municipio: {titulo.municipio}
            </span>
            <span>Modalidad: {titulo.modalidad ?? "por registrar"}</span>
            <span className="inline-flex flex-wrap items-center gap-2">
              Titular: {titulo.titular}
              <Badge tono={titulo.relacion === "OPERADOR" ? "info" : "marca"}>
                {titulo.relacion === "OPERADOR" ? "Carbotrans opera minas del título" : "Carbotrans es titular"}
              </Badge>
            </span>
          </span>
        }
        acciones={
          <SoloSi permitido={puedeEditar}>
            <Button variante="secundario" onClick={() => setEditando(true)}>
              <Pencil className="size-4" aria-hidden /> Editar título
            </Button>
            <Button variante="secundario" onClick={() => setNueva(true)}>
              <Plus className="size-4" aria-hidden /> Agregar mina
            </Button>
          </SoloSi>
        }
      />

      {/* Celular: datos del título y la lista de sus minas con su carbón y su meta. */}
      <div className="-mx-4 -mt-5 sm:hidden">
        <section className="border-b border-linea bg-panel">
          <div className="flex items-center justify-between bg-stone-100 px-4 py-2.5">
            <h2 className="font-display text-[15px] font-bold">Datos del título</h2>
            <SoloSi permitido={puedeEditar}>
              <button type="button" onClick={() => setEditando(true)} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-marca-fuerte">
                <Pencil className="size-4" aria-hidden /> Editar
              </button>
            </SoloSi>
          </div>
          <dl className="divide-y divide-linea text-[15px]">
            <div className="flex justify-between gap-4 px-4 py-3">
              <dt className="text-tinta-suave">Modalidad</dt>
              <dd className="text-right font-semibold">{titulo.modalidad ?? "por registrar"}</dd>
            </div>
            <div className="flex justify-between gap-4 px-4 py-3">
              <dt className="text-tinta-suave">Municipio</dt>
              <dd className="text-right font-semibold">{titulo.municipio}</dd>
            </div>
            <div className="flex justify-between gap-4 px-4 py-3">
              <dt className="text-tinta-suave">Titular</dt>
              <dd className="text-right">
                <span className="block font-semibold">{titulo.titular}</span>
                <span className="block text-sm text-tinta-suave">{titulo.relacion === "OPERADOR" ? "Carbotrans opera minas del título" : "Carbotrans es titular"}</span>
              </dd>
            </div>
            <div className="flex justify-between gap-4 px-4 py-3">
              <dt className="text-tinta-suave">Carbón, quincena</dt>
              <dd className="text-right tabular-nums">
                <span className="block font-semibold">{fmtTon(metricas(datos, minas.map((x) => x.id), rango).produccion.tonCarbon)}</span>
                <span className="block text-sm text-tinta-suave">
                  {Number(rango.desde.slice(8))} al {fechaCorta(rango.hasta < datos.hoy ? rango.hasta : datos.hoy)}
                </span>
              </dd>
            </div>
          </dl>
        </section>
        <section className="mt-3 border-y border-linea bg-panel">
          <div className="flex items-center justify-between bg-stone-100 px-4 py-2.5">
            <h2 className="font-display text-[15px] font-bold">Minas del título</h2>
            <SoloSi permitido={puedeEditar}>
              <button type="button" onClick={() => setNueva(true)} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-marca-fuerte">
                <Plus className="size-4" aria-hidden /> Agregar mina
              </button>
            </SoloSi>
          </div>
          <ul className="divide-y divide-linea">
            {minas.map((mina) => {
              const m = metricas(datos, [mina.id], rango);
              const avance = avanceDeMina(datos, mina.id);
              const e = ESTADOS_MINA[mina.estado];
              return (
                <li key={mina.id}>
                  <Link href={`/minas/${mina.id}`} className="flex items-center gap-3 px-4 py-3">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">
                        <IconoMina className="mr-1.5 inline-block -translate-y-px align-middle" />
                        {mina.nombre}
                      </span>
                      <span className={cn("mt-0.5 inline-flex items-center gap-1.5 text-sm font-semibold", e.tono === "exito" ? "text-emerald-800" : e.tono === "acopio" ? "text-amber-800" : "text-tinta-suave")}>
                        <span className={cn("size-2 rounded-full", e.tono === "exito" ? "bg-emerald-600" : e.tono === "acopio" ? "bg-amber-500" : "bg-stone-400")} aria-hidden />
                        {e.etiqueta}
                      </span>
                    </span>
                    <span className="shrink-0 text-right tabular-nums">
                      <span className="block font-semibold">{fmtTon(m.produccion.tonCarbon)}</span>
                      <span className="block text-sm text-tinta-suave">
                        {m.rendimiento === null ? "sin producción" : `${fmtDos(m.rendimiento)} t/persona`}
                        {avance ? ` · meta ${fmtEntero(avance.avance * 100)} %` : ""}
                      </span>
                    </span>
                    <ChevronRight className="size-4 shrink-0 text-tinta-suave" aria-hidden />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <div className="grid gap-4 max-sm:hidden sm:grid-cols-2 xl:grid-cols-3">
        {minas.map((mina) => {
          const m = metricas(datos, [mina.id], rango);
          return (
            <Link key={mina.id} href={`/minas/${mina.id}`} className="group">
              <Card className="h-full p-4 transition-colors group-hover:border-marca sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-base font-semibold group-hover:text-marca-fuerte">{mina.nombre}</h2>
                  <EstadoMinaBadge estado={mina.estado} />
                </div>
                <p className="mt-1 text-sm text-tinta-suave">
                  Coche de {fmtUno(mina.capacidadCocheTon)} t
                </p>
                <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-linea pt-4 text-sm tabular-nums">
                  <div>
                    <dt className="text-xs text-tinta-suave">Carbón</dt>
                    <dd className="font-semibold">{fmtTon(m.produccion.tonCarbon)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-tinta-suave">Bajo tierra</dt>
                    <dd className="font-semibold">
                      {m.efectivo} / {m.nomina}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-tinta-suave">Rendimiento</dt>
                    <dd className="font-semibold">{m.rendimiento === null ? "—" : `${fmtDos(m.rendimiento)} t`}</dd>
                  </div>
                </dl>
                <p className="mt-3 flex flex-wrap justify-between gap-2 text-xs text-tinta-suave">
                  <span>Cifras de la quincena actual</span>
                  {(() => {
                    const avance = avanceDeMina(datos, mina.id);
                    return avance ? (
                      <span className={avance.atrasada ? "font-medium text-amber-700" : "font-medium text-emerald-700"}>
                        Meta {ETIQUETA_PERIODO_META[avance.periodo]}: {fmtEntero(avance.avance * 100)} %
                      </span>
                    ) : null;
                  })()}
                </p>
              </Card>
            </Link>
          );
        })}
      </div>

      {MOSTRAR_REQUERIMIENTOS && (
        <div className="mt-5">
          <RequerimientosCard tituloId={tituloId} />
        </div>
      )}

      {editando && <TituloDialog titulo={titulo} onClose={() => setEditando(false)} />}
      {nueva && <NuevaMinaDialog onClose={() => setNueva(false)} tituloId={titulo.id} tituloCodigo={titulo.codigo} />}
    </Restringido>
  );
}
