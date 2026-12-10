"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronRight, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TableWrap, Td, Th } from "@/components/ui/table";
import { NombreMina } from "@/components/nombre-mina";
import { PageHeader, Restringido, SoloSi } from "@/components/layout/page-header";
import { idsDeMinas, metricas } from "@/lib/datos/consultas";
import { useDatos } from "@/lib/datos/store";
import { fechaConDia, rangoDePeriodo } from "@/lib/fechas";
import { fmtTon } from "@/lib/formato";
import { puedeConsultar, puedeEditar } from "@/lib/permisos";
import { EstadoMinaBadge } from "./estado-mina";
import { TituloDialog } from "./formularios";

export function TitulosView() {
  const datos = useDatos();
  const [nuevo, setNuevo] = useState(false);
  const rango = rangoDePeriodo("quincena", datos.hoy);

  return (
    <Restringido permitido={puedeConsultar}>
      <PageHeader
        titulo="Títulos y minas"
        descripcion="Cada título minero es un área con una o varias minas. Elija una mina para ver su detalle, o el título para ver sus datos."
        acciones={
          <SoloSi permitido={puedeEditar}>
            <Button variante="secundario" onClick={() => setNuevo(true)}>
              <Plus className="size-4" aria-hidden /> Nuevo título
            </Button>
          </SoloSi>
        }
      />

      <TablaTitulos rango={rango} />

      <div className="grid gap-4 md:grid-cols-2 lg:hidden">
        {datos.titulos.map((t) => {
          const minas = datos.minas.filter((m) => m.tituloId === t.id);
          const m = metricas(datos, idsDeMinas(datos.minas, t.id, "todas"), rango);
          return (
            <Card key={t.id} className="flex flex-col">
              <Link
                href={`/titulos/${t.id}`}
                className="group flex items-center justify-between gap-4 rounded-t-xl border-b border-linea p-4 hover:bg-stone-50 sm:p-5"
              >
                <div>
                  <p className="font-mono text-2xl font-semibold">{t.codigo}</p>
                  <p className="mt-0.5 text-xs text-tinta-suave">{t.modalidad ?? "Modalidad por registrar"}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-tinta-suave">Carbón, quincena actual</p>
                  <p className="text-lg font-semibold tabular-nums">{fmtTon(m.produccion.tonCarbon)}</p>
                </div>
                <ChevronRight className="size-5 text-tinta-suave group-hover:text-marca-fuerte" aria-hidden />
              </Link>
              <ul className="flex-1 divide-y divide-linea">
                {minas.map((mina) => (
                  <li key={mina.id}>
                    <Link
                      href={`/minas/${mina.id}`}
                      className="flex items-center justify-between gap-3 px-4 py-3 text-sm hover:bg-stone-50 sm:px-5"
                    >
                      <span className="font-medium">{mina.nombre}</span>
                      <EstadoMinaBadge estado={mina.estado} />
                    </Link>
                  </li>
                ))}
              </ul>
              <p className="border-t border-linea px-4 py-2.5 text-xs text-tinta-suave sm:px-5">
                {minas.length} {minas.length === 1 ? "mina" : "minas"} · {m.efectivo} personas bajo tierra
              </p>
            </Card>
          );
        })}
      </div>

      {nuevo && <TituloDialog onClose={() => setNuevo(false)} />}
    </Restringido>
  );
}

/** En computador: un solo cuadro, cada título con sus minas debajo, para comparar de un vistazo. */
function TablaTitulos({ rango }: { rango: ReturnType<typeof rangoDePeriodo> }) {
  const datos = useDatos();
  const ultimo = new Map<string, string>();
  for (const p of datos.produccion) if ((ultimo.get(p.minaId) ?? "") < p.fecha) ultimo.set(p.minaId, p.fecha);

  return (
    <Card className="hidden lg:block">
      <TableWrap titulo="Títulos y sus minas" className="lg:max-h-none">
        <thead>
          <tr>
            <Th>Título y minas</Th>
            <Th>Estado</Th>
            <Th num>Carbón, quincena actual</Th>
            <Th num>Personas bajo tierra</Th>
            <Th>Último registro</Th>
          </tr>
        </thead>
        {datos.titulos.map((t) => {
          const minas = datos.minas.filter((m) => m.tituloId === t.id);
          const total = metricas(datos, idsDeMinas(datos.minas, t.id, "todas"), rango);
          return (
            <tbody key={t.id}>
              <tr className="bg-stone-50/60">
                <th scope="rowgroup" className="border-b border-linea px-3 py-3 text-left font-normal">
                  <Link href={`/titulos/${t.id}`} className="group inline-flex items-baseline gap-2 hover:underline">
                    <span className="font-mono text-base font-semibold">{t.codigo}</span>
                    <span className="text-[13px] text-tinta-suave">{t.modalidad ?? "Modalidad por registrar"}</span>
                  </Link>
                </th>
                <Td className="text-[13px] text-tinta-suave">
                  {minas.length} {minas.length === 1 ? "mina" : "minas"}
                </Td>
                <Td num className="font-semibold">{fmtTon(total.produccion.tonCarbon)}</Td>
                <Td num className="font-semibold">{total.efectivo}</Td>
                <Td />
              </tr>
              {minas.map((mina) => {
                const m = metricas(datos, [mina.id], rango);
                const u = ultimo.get(mina.id);
                return (
                  <tr key={mina.id} className="hover:bg-stone-50">
                    <th scope="row" className="border-b border-linea py-2.5 pr-3 pl-8 text-left font-medium">
                      <Link href={`/minas/${mina.id}`} className="hover:underline">
                        <NombreMina nombre={mina.nombre} />
                      </Link>
                    </th>
                    <Td>
                      <EstadoMinaBadge estado={mina.estado} />
                    </Td>
                    <Td num>{fmtTon(m.produccion.tonCarbon)}</Td>
                    <Td num>{m.efectivo}</Td>
                    <Td className="text-tinta-suave">{u ? (u === datos.hoy ? "hoy" : fechaConDia(u)) : "sin registros"}</Td>
                  </tr>
                );
              })}
            </tbody>
          );
        })}
      </TableWrap>
    </Card>
  );
}
