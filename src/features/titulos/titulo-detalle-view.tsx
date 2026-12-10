"use client";

import Link from "next/link";
import { useState } from "react";
import { Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, StatCard } from "@/components/ui/card";
import { NombreMina } from "@/components/nombre-mina";
import { PageHeader, Restringido, SoloSi } from "@/components/layout/page-header";
import { NoEncontrado } from "@/components/layout/no-encontrado";
import { avanceDeMina, idsDeMinas, metricas } from "@/lib/datos/consultas";
import { ETIQUETA_PERIODO_META } from "@/lib/calculos";
import { useDatos } from "@/lib/datos/store";
import { mesCorto, rangoDePeriodo } from "@/lib/fechas";
import { fmtDos, fmtEntero, fmtPct, fmtTon, fmtUno } from "@/lib/formato";
import { puedeConsultar, puedeEditar } from "@/lib/permisos";
import { EstadoMinaBadge } from "./estado-mina";
import { Badge } from "@/components/ui/badge";
import { RequerimientosCard } from "@/features/requerimientos/requerimientos-card";
import { MOSTRAR_REQUERIMIENTOS } from "@/lib/fases";
import { NuevaMinaDialog, TituloDialog } from "./formularios";
import { useTituloDePestana } from "@/lib/use-titulo-pestana";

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
        subtitulo={`${titulo.municipio} · ${minas.length} ${minas.length === 1 ? "mina" : "minas"}`}
        descripcion={
          <span className="flex flex-col gap-1 lg:flex-row lg:flex-wrap lg:items-center lg:gap-x-2">
            <span>
              {minas.length} {minas.length === 1 ? "mina" : "minas"} · municipio: {titulo.municipio}
            </span>
            <span aria-hidden className="hidden lg:inline">·</span>
            <span>Modalidad: {titulo.modalidad ?? "por registrar"}</span>
            <span aria-hidden className="hidden lg:inline">·</span>
            <span className="inline-flex flex-wrap items-center gap-2">
              Titular: {titulo.titular}
              <Badge tono="neutro">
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

      <ResumenTitulo tituloId={titulo.id} />

      <h2 className="mt-6 mb-3 hidden text-base font-semibold lg:block">Minas del título</h2>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {minas.map((mina) => {
          const m = metricas(datos, [mina.id], rango);
          return (
            <Link key={mina.id} href={`/minas/${mina.id}`} className="group">
              <Card className="h-full p-4 transition-colors group-hover:border-marca sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-base font-semibold group-hover:text-marca-fuerte">
                    <NombreMina nombre={mina.nombre} />
                  </h3>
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
                      <span className={avance.atrasada ? "font-medium text-aviso" : "font-medium text-bien"}>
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

/** En computador: lo que produce el título y lo que falta declarar, antes de la lista de minas. */
function ResumenTitulo({ tituloId }: { tituloId: string }) {
  const datos = useDatos();
  const m = metricas(datos, idsDeMinas(datos.minas, tituloId, "todas"), rangoDePeriodo("quincena", datos.hoy));
  const anio = Number(datos.hoy.slice(0, 4));
  const minas = new Set(datos.minas.filter((x) => x.tituloId === tituloId).map((x) => x.id));
  const pendientes = [
    ...new Set(datos.regalias.filter((r) => minas.has(r.minaId) && r.anio === anio && r.estado === "PENDIENTE").map((r) => r.mes)),
  ].sort((a, b) => a - b);
  return (
    <div className="hidden gap-3 lg:grid lg:grid-cols-4">
      <StatCard etiqueta="Carbón, quincena" valor={fmtTon(m.produccion.tonCarbon)} detalle={`${fmtEntero(m.produccion.cochesCarbon)} coches`} />
      <StatCard etiqueta="Despachado, quincena" valor={fmtTon(m.despacho.toneladas)} detalle={`Cenizas ${fmtPct(m.despacho.cenizasPct)}`} />
      <StatCard etiqueta="Personal bajo tierra" valor={fmtEntero(m.efectivo)} detalle={`de ${m.nomina} en nómina activa`} />
      <Link href={`/regalias?titulo=${tituloId}&anio=${anio}`} className="group">
        <StatCard
          etiqueta={`Regalías ${anio} por declarar`}
          valor={pendientes.length === 0 ? "Ninguna" : `${pendientes.length} ${pendientes.length === 1 ? "mes" : "meses"}`}
          detalle={pendientes.length === 0 ? "Ver el consolidado del título" : `${pendientes.map(mesCorto).join(", ")} · ver el consolidado`}
          className="h-full group-hover:border-marca"
        />
      </Link>
    </div>
  );
}
