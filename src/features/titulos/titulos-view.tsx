"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronRight, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader, Restringido, SoloSi } from "@/components/layout/page-header";
import { idsDeMinas, metricas } from "@/lib/datos/consultas";
import { useDatos } from "@/lib/datos/store";
import { rangoDePeriodo } from "@/lib/fechas";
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
        descripcion="Cada título minero es un área con una o varias minas. Toque una mina para ver su detalle, o el título para ver sus datos."
        acciones={
          <SoloSi permitido={puedeEditar}>
            <Button variante="secundario" onClick={() => setNuevo(true)}>
              <Plus className="size-4" aria-hidden /> Nuevo título
            </Button>
          </SoloSi>
        }
      />

      <div className="grid gap-4 md:grid-cols-2">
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
                  <p className="text-xs font-medium tracking-wide text-tinta-suave uppercase">Placa del título</p>
                  <p className="mt-0.5 font-mono text-2xl font-semibold">{t.codigo}</p>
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
