"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Input, Segmented, Select } from "@/components/ui/fields";
import { TableWrap, Td, Th } from "@/components/ui/table";
import { useAviso } from "@/components/ui/toast";
import { ExportButtons } from "@/components/export-buttons";
import { PageHeader, Restringido } from "@/components/layout/page-header";
import { TASA_REGALIA_CARBON } from "@/lib/regalias";
import { useDatos } from "@/lib/datos/store";
import { useSesion } from "@/lib/datos/sesion";
import { trimestreDeMes, valorRegalia } from "@/lib/calculos";
import { mesCorto } from "@/lib/fechas";
import { fmtEntero, fmtMillones, fmtPesos } from "@/lib/formato";
import { puedeConsultar, puedeEditarPrecioBase } from "@/lib/permisos";
import { cn } from "@/lib/cn";
import { useParametro } from "@/lib/use-parametro";

const MESES = Array.from({ length: 12 }, (_, i) => i + 1);
type Unidad = "toneladas" | "pesos";

/** Consolidado por título: minas en filas, meses en columnas, como el Excel actual de regalías. */
export function RegaliasView() {
  const datos = useDatos();
  const ANIO = Number(datos.hoy.slice(0, 4));
  const conRegalias = (tid: string) => datos.minas.some((m) => m.tituloId === tid && datos.regalias.some((r) => r.minaId === m.id));
  const porDefecto = datos.titulos.find((t) => conRegalias(t.id))?.id ?? datos.titulos[0]?.id ?? "";
  const [tituloCrudo, setTituloId] = useParametro<string>("titulo", porDefecto);
  const tituloId = datos.titulos.some((t) => t.id === tituloCrudo) ? tituloCrudo : porDefecto;
  const [unidad, setUnidad] = useState<Unidad>("toneladas");
  const titulo = datos.titulos.find((t) => t.id === tituloId);
  const minas = datos.minas.filter((m) => m.tituloId === tituloId && datos.regalias.some((r) => r.minaId === m.id));

  const precioBase = (mes: number) =>
    datos.preciosBase.find((p) => p.anio === ANIO && p.trimestre === trimestreDeMes(mes))?.precio ?? null;
  const toneladas = (minaId: string, mes: number) =>
    datos.regalias.find((r) => r.minaId === minaId && r.anio === ANIO && r.mes === mes)?.toneladasDeclaradas ?? 0;
  const pesos = (t: number, mes: number) => valorRegalia(t, precioBase(mes), TASA_REGALIA_CARBON);
  const celda = (minaId: string, mes: number) => (unidad === "toneladas" ? toneladas(minaId, mes) : pesos(toneladas(minaId, mes), mes));
  // Los meses sin precio base (trimestre aún sin resolución de la UPME) no suman en pesos.
  const suma = (valores: (number | null)[]) => valores.reduce<number>((s, v) => s + (v ?? 0), 0);
  const fmt = (v: number | null) => (unidad === "toneladas" ? fmtEntero(v ?? 0) : v === null ? "—" : fmtMillones(v));

  const trimestres = ([1, 2, 3, 4] as const).map((t) => {
    const meses = MESES.filter((m) => trimestreDeMes(m) === t);
    const ton = meses.reduce((s, m) => s + minas.reduce((x, mi) => x + toneladas(mi.id, m), 0), 0);
    const precio = datos.preciosBase.find((p) => p.anio === ANIO && p.trimestre === t)?.precio ?? null;
    return { t, ton, valor: valorRegalia(ton, precio, TASA_REGALIA_CARBON) };
  });

  if (!titulo) {
    return (
      <Restringido permitido={puedeConsultar}>
        <PageHeader titulo="Regalías" descripcion="Todavía no hay títulos mineros registrados." />
      </Restringido>
    );
  }

  return (
    <Restringido permitido={puedeConsultar}>
      <PageHeader
        titulo="Regalías"
        descripcion="Toneladas declaradas por mina y por mes, y su valor en pesos, consolidadas por título y por trimestre."
        acciones={<ExportButtons que={`las regalías del título ${titulo.codigo}`} />}
      />

      <Card className="mb-5 flex flex-wrap items-center gap-3 p-4">
        <Select aria-label="Título minero" value={tituloId} onChange={(e) => setTituloId(e.target.value)} className="sm:w-56">
          {datos.titulos.map((t) => (
            <option key={t.id} value={t.id}>
              Título {t.codigo}
            </option>
          ))}
        </Select>
        <Select aria-label="Año" defaultValue={ANIO} className="sm:w-32">
          <option value={ANIO}>{ANIO}</option>
        </Select>
        <Segmented
          etiqueta="Unidad"
          valor={unidad}
          onChange={setUnidad}
          opciones={[
            { valor: "toneladas", etiqueta: "Toneladas" },
            { valor: "pesos", etiqueta: "Pesos" },
          ]}
        />
      </Card>

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {trimestres.map(({ t, ton, valor }) => (
          <Card key={t} className="p-4">
            <p className="text-sm text-tinta-suave">Trimestre {t}</p>
            <p className="mt-1 text-xl font-semibold tabular-nums">{fmtEntero(ton)} t</p>
            <p className="mt-0.5 text-sm text-tinta-suave tabular-nums">
              {valor === null ? "Falta el precio base" : `Regalía: ${fmtPesos(valor)}`}
            </p>
          </Card>
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_22rem]">
        <Card>
          <CardHeader
            titulo={`Título ${titulo.codigo} · ${ANIO}`}
            descripcion={
              unidad === "toneladas"
                ? "Celdas en ámbar: mes pendiente por declarar"
                : "Millones de pesos. Los meses sin precio base de la UPME no suman en el total."
            }
          />
          <TableWrap titulo={`Regalías del título ${titulo.codigo} en ${ANIO}`}>
            <thead>
              <tr>
                <Th className="sticky left-0 z-20">Mina</Th>
                {MESES.map((m) => (
                  <Th key={m} num className="capitalize">
                    {mesCorto(m)}
                  </Th>
                ))}
                <Th num>Total</Th>
              </tr>
            </thead>
            <tbody>
              {minas.map((mina) => {
                const fila = MESES.map((m) => celda(mina.id, m));
                return (
                  <tr key={mina.id}>
                    <th scope="row" className="sticky left-0 border-b border-linea bg-panel px-3 py-2.5 text-left font-medium whitespace-nowrap">
                      {mina.nombre}
                    </th>
                    {MESES.map((m, i) => {
                      const r = datos.regalias.find((x) => x.minaId === mina.id && x.anio === ANIO && x.mes === m);
                      return (
                        <Td key={m} num className={cn(r?.estado === "PENDIENTE" && "bg-acopio-suave")}>
                          {r ? fmt(fila[i]) : <span className="text-stone-300">—</span>}
                        </Td>
                      );
                    })}
                    <Td num className="font-semibold">{fmt(suma(fila.filter((_, i) => toneladas(mina.id, i + 1) > 0)))}</Td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-stone-50 font-semibold">
                <th scope="row" className="sticky left-0 bg-stone-50 px-3 py-2.5 text-left">
                  Total título
                </th>
                {MESES.map((m) => {
                  const ton = minas.reduce((s, mi) => s + toneladas(mi.id, m), 0);
                  return (
                    <Td key={m} num>
                      {ton ? fmt(unidad === "toneladas" ? ton : pesos(ton, m)) : "—"}
                    </Td>
                  );
                })}
                <Td num>
                  {fmt(
                    unidad === "toneladas"
                      ? trimestres.reduce((s, t) => s + t.ton, 0)
                      : suma(trimestres.filter((t) => t.ton > 0).map((t) => t.valor)),
                  )}
                </Td>
              </tr>
            </tfoot>
          </TableWrap>
        </Card>

        <PreciosBase anio={ANIO} />
      </div>
    </Restringido>
  );
}

/** Precio base UPME por trimestre y tasa de regalía. El administrador puede ajustar el precio. */
function PreciosBase({ anio: ANIO }: { anio: number }) {
  const datos = useDatos();
  const { rol } = useSesion();
  const avisar = useAviso();
  const editor = puedeEditarPrecioBase(rol);
  const [editando, setEditando] = useState<{ t: 1 | 2 | 3 | 4; valor: number } | null>(null);

  return (
    <Card className="h-fit">
      <CardHeader
        titulo="Cómo se calcula"
        descripcion={`Toneladas × precio base UPME × ${fmtEntero(TASA_REGALIA_CARBON * 100)} %`}
      />
      <ul className="divide-y divide-linea text-sm">
        {datos.preciosBase
          .filter((p) => p.anio === ANIO)
          .map((p) => (
            <li key={p.trimestre} className="grid gap-1 px-4 py-3 sm:px-5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium">Trimestre {p.trimestre}</span>
                {editando?.t === p.trimestre ? (
                  <span className="flex items-center gap-2">
                    <Input
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      aria-label={`Precio base del trimestre ${p.trimestre}`}
                      value={editando.valor || ""}
                      onChange={(e) => setEditando({ t: p.trimestre, valor: Number(e.target.value) })}
                      className="h-8 w-32"
                    />
                    <Button
                      tamano="sm"
                      disabled={editando.valor <= 0}
                      onClick={async () => {
                        if (await datos.cambiarPrecioBase(ANIO, p.trimestre, editando.valor)) {
                          setEditando(null);
                          avisar(`Precio base del trimestre ${p.trimestre} actualizado.`);
                        }
                      }}
                    >
                      Guardar
                    </Button>
                  </span>
                ) : (
                  <span className="flex items-center gap-2 tabular-nums">
                    {p.precio === null ? <Badge tono="acopio">Pendiente</Badge> : `${fmtPesos(p.precio)}/t`}
                    {editor && (
                      <button
                        type="button"
                        onClick={() => setEditando({ t: p.trimestre, valor: p.precio ?? 0 })}
                        className="text-marca-fuerte hover:underline"
                      >
                        Ajustar
                      </button>
                    )}
                  </span>
                )}
              </div>
              <span className="text-xs text-tinta-suave">
                {p.fuente}
                {!p.confirmado && p.precio !== null && " · por confirmar"}
              </span>
            </li>
          ))}
      </ul>
      <p className="border-t border-linea px-4 py-3 text-xs text-tinta-suave sm:px-5">
        Tasa del {fmtEntero(TASA_REGALIA_CARBON * 100)} % para minas de menos de 3 millones de toneladas al año (Ley 756 de
        2002, art. 16). Los precios son de carbón térmico de consumo interno; si el carbón es metalúrgico, ajústelos con la
        resolución de la UPME.
      </p>
    </Card>
  );
}
