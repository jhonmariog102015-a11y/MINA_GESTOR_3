"use client";

import Link from "next/link";
import { useState } from "react";
import { Pencil, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/fields";
import { TableWrap, Td, Th } from "@/components/ui/table";
import { ExportButtons, ExportarCelular } from "@/components/export-buttons";
import { BarraFiltros, SelectorPeriodo, usePeriodo } from "@/components/filtros";
import { SoloSi } from "@/components/layout/page-header";
import { useDatos } from "@/lib/datos/store";
import { ORDEN_TIPOS_NOVEDAD, TIPOS_NOVEDAD, etiquetaTipoNovedad } from "@/lib/tipo-novedad";
import { NOMBRES_DIA, diaSemana, enRango, fechaConDia, fechaCorta, rangoDePeriodo } from "@/lib/fechas";
import { puedeCorregir, puedeRegistrar } from "@/lib/permisos";
import { useSesion } from "@/lib/datos/sesion";
import { CorregirNovedadDialog } from "./corregir-novedad-dialog";
import type { Mina, NovedadTurno, TipoNovedad } from "@/lib/types";

/** Novedades de turno de la mina (lo que pasó en cada turno, aparte de la producción). */
export function TabNovedades({ mina }: { mina: Mina }) {
  const datos = useDatos();
  const [periodo, setPeriodo] = usePeriodo();
  const [tipo, setTipo] = useState<TipoNovedad | "TODOS">("TODOS");
  const [buscar, setBuscar] = useState("");
  const palabra = sinTildes(buscar.trim());
  const { rol } = useSesion();
  const editor = puedeCorregir(rol);
  const [corrigiendo, setCorrigiendo] = useState<NovedadTurno | null>(null);
  const rango = rangoDePeriodo(periodo, datos.hoy);
  const registros = datos.novedades
    .filter((n) => n.minaId === mina.id && enRango(n.fecha, rango) && (tipo === "TODOS" || n.tipo === tipo) && (!palabra || sinTildes(n.descripcion).includes(palabra)))
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.turno - a.turno);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5 max-sm:gap-3">
      <BarraFiltros className="max-sm:border-t-0" descargas={<ExportButtons que="las novedades de turno" />}>
        <SelectorPeriodo
          valor={periodo}
          onChange={setPeriodo}
          detalle={tipo === "TODOS" ? "todos los tipos" : etiquetaTipoNovedad(tipo).toLowerCase()}
          extra={
            <Field etiqueta="Tipo de novedad">
              {(id) => (
                <Select id={id} value={tipo} onChange={(e) => setTipo(e.target.value as TipoNovedad | "TODOS")} className="h-12">
                  <option value="TODOS">Todos los tipos</option>
                  {ORDEN_TIPOS_NOVEDAD.map((t) => (
                    <option key={t} value={t}>
                      {etiquetaTipoNovedad(t)}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          }
        />
        <div className="flex flex-wrap items-center gap-2 max-sm:hidden">
          <Select
            aria-label="Tipo de novedad"
            value={tipo}
            onChange={(e) => setTipo(e.target.value as TipoNovedad | "TODOS")}
            className="max-w-56 sm:w-56"
          >
            <option value="TODOS">Todos los tipos</option>
            {ORDEN_TIPOS_NOVEDAD.map((t) => (
              <option key={t} value={t}>
                {etiquetaTipoNovedad(t)}
              </option>
            ))}
          </Select>
          <Input
            type="search"
            aria-label="Buscar en las novedades"
            placeholder="Buscar: derrumbe, ventilador…"
            value={buscar}
            onChange={(e) => setBuscar(e.target.value)}
            className="max-w-64 sm:w-64"
          />
        </div>
      </BarraFiltros>

      {/* Celular: botón grande para registrar y una tarjeta por novedad. */}
      <SoloSi permitido={puedeRegistrar}>
        <Link
          href={`/registro?tipo=novedad&mina=${mina.id}`}
          className="flex h-12 items-center justify-center gap-2 rounded-lg bg-marca font-semibold text-tinta sm:hidden print:hidden"
        >
          <Plus className="size-5" aria-hidden /> Registrar novedad
        </Link>
      </SoloSi>
      <ul className="-mx-4 divide-y divide-linea border-y border-linea bg-panel sm:hidden">
        {registros.length === 0 && <li className="px-4 py-12 text-center text-sm text-tinta-suave">No hay novedades registradas en este período.</li>}
        {registros.map((n) => (
          <li key={n.id} className="px-4 py-3">
            <div className="flex items-start justify-between gap-2">
              <p className="text-sm font-semibold">
                {NOMBRES_DIA[diaSemana(n.fecha)]} {fechaCorta(n.fecha)} · turno {n.turno}
              </p>
              <Badge tono={TIPOS_NOVEDAD[n.tipo].tono}>{etiquetaTipoNovedad(n.tipo)}</Badge>
            </div>
            <p className="mt-1 text-[15px] leading-snug whitespace-pre-line">{n.descripcion}</p>
            <div className="mt-1 flex items-center justify-between gap-2">
              <p className="text-sm text-tinta-suave">{n.registradoPor}</p>
              {editor && (
                <button type="button" onClick={() => setCorrigiendo(n)} className="inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-marca-fuerte">
                  <Pencil className="size-3.5" aria-hidden /> Corregir
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
      {registros.length > 0 && (
        <p className="-mb-2 text-sm text-tinta-suave sm:hidden">
          {registros.length} {registros.length === 1 ? "novedad" : "novedades"} en el período
        </p>
      )}

      <Card className="max-sm:hidden">
        <CardHeader
          titulo="Novedades de turno"
          descripcion="Lo que pasó en cada turno: seguridad, gases, equipos, personal o terreno"
          accion={
            <SoloSi permitido={puedeRegistrar}>
              <Link
                href={`/registro?tipo=novedad&mina=${mina.id}`}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-linea bg-panel px-3 text-sm font-medium hover:bg-stone-50 print:hidden"
              >
                <Plus className="size-4" aria-hidden /> Registrar novedad
              </Link>
            </SoloSi>
          }
        />
        {registros.length === 0 ? (
          <div className="py-16 text-center text-sm text-tinta-suave">
            <p>
              {palabra || tipo !== "TODOS"
                ? "Ninguna novedad coincide con la búsqueda en este período."
                : "No hay novedades registradas en este período."}
            </p>
            {(palabra || tipo !== "TODOS") && (
              <button
                type="button"
                onClick={() => {
                  setBuscar("");
                  setTipo("TODOS");
                }}
                className="mt-2 font-medium text-marca-fuerte hover:underline"
              >
                Quitar los filtros
              </button>
            )}
          </div>
        ) : (
          <TableWrap titulo={`Novedades de turno de ${mina.nombre}`}>
            <thead>
              <tr>
                <Th>Fecha</Th>
                <Th>Turno</Th>
                <Th>Tipo</Th>
                <Th>Novedad</Th>
                <Th className="hidden md:table-cell">Registró</Th>
                {editor && (
                  <Th className="print:hidden">
                    <span className="sr-only">Acciones</span>
                  </Th>
                )}
              </tr>
            </thead>
            <tbody>
              {registros.map((n) => (
                <tr key={n.id} className="align-top hover:bg-stone-50">
                  <th scope="row" className="border-b border-linea px-3 py-2.5 text-left font-medium whitespace-nowrap">
                    {n.fecha === datos.hoy ? "hoy" : fechaConDia(n.fecha)}
                  </th>
                  <Td className="whitespace-nowrap">Turno {n.turno}</Td>
                  <Td>
                    <Badge tono={TIPOS_NOVEDAD[n.tipo].tono}>{etiquetaTipoNovedad(n.tipo)}</Badge>
                  </Td>
                  <Td className="min-w-56 whitespace-pre-line">{n.descripcion}</Td>
                  <Td className="hidden text-tinta-suave md:table-cell">{n.registradoPor}</Td>
                  {editor && (
                    <Td className="print:hidden">
                      <button
                        type="button"
                        onClick={() => setCorrigiendo(n)}
                        className="inline-flex min-h-11 items-center gap-1 text-sm text-marca-fuerte hover:underline"
                      >
                        <Pencil className="size-3.5" aria-hidden /> Corregir
                      </button>
                    </Td>
                  )}
                </tr>
              ))}
            </tbody>
          </TableWrap>
        )}
      </Card>
      {corrigiendo && <CorregirNovedadDialog key={corrigiendo.id} novedad={corrigiendo} onClose={() => setCorrigiendo(null)} />}
      <ExportarCelular que="las novedades de turno" className="mt-0" />
    </div>
  );
}

/** Para buscar sin importar tildes ni mayúsculas: "gas" encuentra "Gás". */
function sinTildes(texto: string): string {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}
