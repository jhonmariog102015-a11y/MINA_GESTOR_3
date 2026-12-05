"use client";

import Link from "next/link";
import { useState } from "react";
import { Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { Select } from "@/components/ui/fields";
import { TableWrap, Td, Th } from "@/components/ui/table";
import { ExportButtons } from "@/components/export-buttons";
import { SelectorPeriodo, usePeriodo } from "@/components/filtros";
import { SoloSi } from "@/components/layout/page-header";
import { useDatos } from "@/lib/datos/store";
import { ETIQUETA_TIPO_NOVEDAD, ORDEN_TIPOS_NOVEDAD } from "@/lib/calculos";
import { enRango, fechaCorta, rangoDePeriodo } from "@/lib/fechas";
import { puedeRegistrar } from "@/lib/permisos";
import type { Mina, TipoNovedad } from "@/lib/types";

/** Tono de la etiqueta de cada tipo: lo de seguridad y gases resalta. */
const TONO_TIPO: Record<TipoNovedad, "peligro" | "acopio" | "info" | "neutro"> = {
  SEGURIDAD: "peligro",
  VENTILACION: "peligro",
  EQUIPOS: "acopio",
  PERSONAL: "info",
  TERRENO: "acopio",
  OTRA: "neutro",
};

/** Novedades de turno de la mina (lo que pasó en cada turno, aparte de la producción). */
export function TabNovedades({ mina }: { mina: Mina }) {
  const datos = useDatos();
  const [periodo, setPeriodo] = usePeriodo();
  const [tipo, setTipo] = useState<TipoNovedad | "TODOS">("TODOS");
  const rango = rangoDePeriodo(periodo, datos.hoy);
  const registros = datos.novedades
    .filter((n) => n.minaId === mina.id && enRango(n.fecha, rango) && (tipo === "TODOS" || n.tipo === tipo))
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.turno - a.turno);

  return (
    <div className="grid gap-5">
      <Card className="flex flex-wrap items-start justify-between gap-3 p-4">
        <SelectorPeriodo valor={periodo} onChange={setPeriodo} />
        <div className="flex flex-wrap items-center gap-2">
          <Select
            aria-label="Tipo de novedad"
            value={tipo}
            onChange={(e) => setTipo(e.target.value as TipoNovedad | "TODOS")}
            className="h-9 max-w-56"
          >
            <option value="TODOS">Todos los tipos</option>
            {ORDEN_TIPOS_NOVEDAD.map((t) => (
              <option key={t} value={t}>
                {ETIQUETA_TIPO_NOVEDAD[t]}
              </option>
            ))}
          </Select>
          <ExportButtons que="las novedades de turno" />
        </div>
      </Card>

      <Card>
        <CardHeader
          titulo="Novedades de turno"
          descripcion="Lo que pasó en cada turno: seguridad, gases, equipos, personal o terreno"
          accion={
            <SoloSi permitido={puedeRegistrar}>
              <Link
                href="/registro?tipo=novedad"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-linea bg-panel px-3 text-sm font-medium hover:bg-stone-50 print:hidden"
              >
                <Plus className="size-4" aria-hidden /> Registrar novedad
              </Link>
            </SoloSi>
          }
        />
        {registros.length === 0 ? (
          <p className="py-16 text-center text-sm text-tinta-suave">No hay novedades registradas en este período.</p>
        ) : (
          <TableWrap titulo={`Novedades de turno de ${mina.nombre}`}>
            <thead>
              <tr>
                <Th>Fecha</Th>
                <Th>Turno</Th>
                <Th>Tipo</Th>
                <Th>Novedad</Th>
                <Th className="hidden md:table-cell">Registró</Th>
              </tr>
            </thead>
            <tbody>
              {registros.map((n) => (
                <tr key={n.id} className="align-top hover:bg-stone-50">
                  <th scope="row" className="border-b border-linea px-3 py-2.5 text-left font-medium whitespace-nowrap">
                    {fechaCorta(n.fecha)}
                  </th>
                  <Td className="whitespace-nowrap">Turno {n.turno}</Td>
                  <Td>
                    <Badge tono={TONO_TIPO[n.tipo]}>{ETIQUETA_TIPO_NOVEDAD[n.tipo]}</Badge>
                  </Td>
                  <Td className="min-w-56 whitespace-pre-line">{n.descripcion}</Td>
                  <Td className="hidden text-tinta-suave md:table-cell">{n.registradoPor}</Td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        )}
      </Card>
    </div>
  );
}
