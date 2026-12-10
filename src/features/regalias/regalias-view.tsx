"use client";

import { BarraFiltros } from "@/components/filtros";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Input, Segmented, Select } from "@/components/ui/fields";
import { TableWrap, Td, Th } from "@/components/ui/table";
import { NombreMina } from "@/components/nombre-mina";
import { useAviso } from "@/components/ui/toast";
import { ExportButtons, ExportarCelular } from "@/components/export-buttons";
import { PageHeader, Restringido } from "@/components/layout/page-header";
import { ETIQUETA_CORTA_TIPO_CARBON, ETIQUETA_TIPO_CARBON, ORDEN_TIPOS_CARBON, TIPO_CARBON_EN_FRASE, nombreTrimestre, precioBaseDe } from "@/lib/regalias";
import { useDatos } from "@/lib/datos/store";
import { useSesion } from "@/lib/datos/sesion";
import { trimestreDeMes } from "@/lib/calculos";
import { mesCorto } from "@/lib/fechas";
import { fmtEntero, fmtPesos } from "@/lib/formato";
import { puedeConsultar, puedeEditarPrecioBase } from "@/lib/permisos";
import { cn } from "@/lib/cn";
import { useParametro } from "@/lib/use-parametro";
import type { TipoCarbon } from "@/lib/types";

const MESES = Array.from({ length: 12 }, (_, i) => i + 1);


/** Consolidado por título: minas en filas, meses en columnas, como el Excel actual de regalías. */
export function RegaliasView() {
  const datos = useDatos();
  // Años con regalías registradas, más el actual: en enero se puede revisar el cuarto trimestre del año anterior.
  const actual = datos.hoy.slice(0, 4);
  const anios = [...new Set([actual, ...datos.regalias.map((r) => String(r.anio))])].sort().reverse();
  const [anioSel, setAnio] = useParametro<string>("anio", actual, anios);
  const ANIO = Number(anioSel);
  const conRegalias = (tid: string) => datos.minas.some((m) => m.tituloId === tid && datos.regalias.some((r) => r.minaId === m.id));
  const porDefecto = datos.titulos.find((t) => conRegalias(t.id))?.id ?? datos.titulos[0]?.id ?? "";
  const [tituloCrudo, setTituloId] = useParametro<string>("titulo", porDefecto);
  const tituloId = datos.titulos.some((t) => t.id === tituloCrudo) ? tituloCrudo : porDefecto;
  const titulo = datos.titulos.find((t) => t.id === tituloId);
  const minas = datos.minas.filter((m) => m.tituloId === tituloId && datos.regalias.some((r) => r.minaId === m.id));

  const toneladas = (minaId: string, mes: number) =>
    datos.regalias.find((r) => r.minaId === minaId && r.anio === ANIO && r.mes === mes)?.toneladasDeclaradas ?? 0;
  // Tipos de carbón de las minas del título, en el orden de la UPME.
  const tipos = ORDEN_TIPOS_CARBON.filter((tipo) => minas.some((m) => m.tipoCarbon === tipo));

  const trimestres = ([1, 2, 3, 4] as const).map((t) => {
    const meses = MESES.filter((m) => trimestreDeMes(m) === t);
    const tonDe = (minasDelTipo: typeof minas) => meses.reduce((s, m) => s + minasDelTipo.reduce((x, mi) => x + toneladas(mi.id, m), 0), 0);
    return {
      t,
      ton: tonDe(minas),
      porTipo: tipos.map((tipo) => ({ tipo, ton: tonDe(minas.filter((m) => m.tipoCarbon === tipo)), precio: precioBaseDe(datos.preciosBase, ANIO, t, tipo) })),
    };
  });

  const pendientes = (minaId: string) =>
    datos.regalias.filter((r) => r.minaId === minaId && r.anio === ANIO && r.estado === "PENDIENTE").map((r) => r.mes).sort((a, b) => a - b);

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
        descripcion="Toneladas declaradas por mina y por mes, con su tipo de carbón y el precio base de liquidación de la UPME, consolidadas por título y por trimestre."
      />

      <BarraFiltros className="mb-5" descargas={<ExportButtons que={`las regalías del título ${titulo.codigo}`} />}>
        <Select aria-label="Título minero" value={tituloId} onChange={(e) => setTituloId(e.target.value)} className="sm:w-56">
          {datos.titulos.map((t) => (
            <option key={t.id} value={t.id}>
              Título {t.codigo}
            </option>
          ))}
        </Select>
        <Select aria-label="Año" value={anioSel} onChange={(e) => setAnio(e.target.value)} className="sm:w-32">
          {anios.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </Select>
      </BarraFiltros>

      <div className="cifras-movil mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {trimestres.map(({ t, ton, porTipo }) => (
          <Card key={t} className="p-4">
            <p className="text-sm text-tinta-suave">{nombreTrimestre(t)}</p>
            <p className="mt-1 text-xl font-semibold tabular-nums">{fmtEntero(ton)} t</p>
            <ul className="mt-1 grid gap-0.5 text-xs text-tinta-suave tabular-nums">
              {porTipo.map((x) => (
                <li key={x.tipo}>
                  {porTipo.length > 1 && `${fmtEntero(x.ton)} t · `}
                  {ETIQUETA_TIPO_CARBON[x.tipo]}: {x.precio === null ? "precio base pendiente" : `base ${fmtPesos(x.precio)}/t`}
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </div>

      <div className="grid gap-5">
        <Card>
          <CardHeader
            titulo={`Título ${titulo.codigo} · ${ANIO}`}
            descripcion={`Toneladas declaradas${tipos.length === 1 ? `, carbón ${TIPO_CARBON_EN_FRASE[tipos[0]]}` : ""}. En ocre: mes pendiente por declarar`}
          />
          <TableWrap titulo={`Regalías del título ${titulo.codigo} en ${ANIO}`}>
            <thead>
              <tr>
                <Th className="sticky left-0 z-20">Mina</Th>
                {tipos.length > 1 && <Th>Tipo de carbón</Th>}
                {MESES.map((m) => (
                  <Th key={m} num className="px-2 capitalize">
                    {mesCorto(m)}
                  </Th>
                ))}
                <Th num>Total</Th>
                <Th>Por declarar</Th>
              </tr>
            </thead>
            <tbody>
              {minas.map((mina) => {
                const fila = MESES.map((m) => toneladas(mina.id, m));
                return (
                  <tr key={mina.id}>
                    <th scope="row" className="sticky left-0 border-b border-linea bg-panel px-3 py-2.5 text-left font-medium whitespace-nowrap">
                      <NombreMina nombre={mina.nombre} />
                    </th>
                    {tipos.length > 1 && <Td className="whitespace-nowrap text-tinta-suave">{ETIQUETA_TIPO_CARBON[mina.tipoCarbon]}</Td>}
                    {MESES.map((m, i) => {
                      const r = datos.regalias.find((x) => x.minaId === mina.id && x.anio === ANIO && x.mes === m);
                      return (
                        <Td key={m} num className={cn("px-2", r?.estado === "PENDIENTE" && "bg-aviso-suave text-aviso")}>
                          {r ? fmtEntero(fila[i]) : <span className="text-tinta-suave">—</span>}
                          {r?.estado === "PENDIENTE" && <span className="block text-xs font-medium">pendiente</span>}
                        </Td>
                      );
                    })}
                    <Td num className="font-semibold">{fmtEntero(fila.reduce((s, v) => s + v, 0))}</Td>
                    <Td>
                      <PorDeclarar meses={pendientes(mina.id)} />
                    </Td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-stone-50 font-semibold">
                <th scope="row" className="sticky left-0 bg-stone-50 px-3 py-2.5 text-left">
                  Total título
                </th>
                {tipos.length > 1 && <Td />}
                {MESES.map((m) => {
                  const ton = minas.reduce((s, mi) => s + toneladas(mi.id, m), 0);
                  return (
                    <Td key={m} num className="px-2">
                      {ton ? fmtEntero(ton) : "—"}
                    </Td>
                  );
                })}
                <Td num>{fmtEntero(trimestres.reduce((s, t) => s + t.ton, 0))}</Td>
                <Td>
                  <PorDeclarar meses={[...new Set(minas.flatMap((m) => pendientes(m.id)))].sort((a, b) => a - b)} total />
                </Td>
              </tr>
            </tfoot>
          </TableWrap>
        </Card>

        {/* key: al cambiar de título (o de año) el panel vuelve a empezar en el tipo de carbón de ese título. */}
        <PreciosBase key={`${tipos[0] ?? "TERMICO"}-${ANIO}`} anio={ANIO} tipoInicial={tipos[0] ?? "TERMICO"} />
      </div>
      <ExportarCelular que={`las regalías del título ${titulo.codigo}`} />
    </Restringido>
  );
}

/** Precio base de liquidación de la UPME por trimestre y tipo de carbón. El administrador puede ajustarlo. */
function PreciosBase({ anio: ANIO, tipoInicial }: { anio: number; tipoInicial: TipoCarbon }) {
  const datos = useDatos();
  const { rol } = useSesion();
  const avisar = useAviso();
  const editor = puedeEditarPrecioBase(rol);
  const [tipo, setTipo] = useState<TipoCarbon>(tipoInicial);
  const [editando, setEditando] = useState<{ t: 1 | 2 | 3 | 4; valor: number } | null>(null);
  const filas = ([1, 2, 3, 4] as const).map(
    (t) =>
      datos.preciosBase.find((p) => p.anio === ANIO && p.trimestre === t && p.tipoCarbon === tipo) ?? {
        anio: ANIO,
        trimestre: t,
        tipoCarbon: tipo,
        precio: null,
        fuente: "Sin cargar",
        confirmado: false,
      },
  );

  return (
    <Card className="h-fit">
      <CardHeader titulo={`Precio base de liquidación · ${ANIO}`} descripcion="UPME, carbón de consumo interno, en pesos por tonelada" />
      <div className="border-b border-linea px-4 py-3 sm:px-5">
        <Segmented
          etiqueta="Tipo de carbón"
          valor={tipo}
          onChange={(v) => {
            setTipo(v);
            setEditando(null);
          }}
          opciones={ORDEN_TIPOS_CARBON.map((x) => ({ valor: x, etiqueta: ETIQUETA_CORTA_TIPO_CARBON[x] }))}
        />
      </div>
      <ul className="divide-y divide-linea text-sm lg:grid lg:grid-cols-4 lg:divide-x lg:divide-y-0">
        {filas.map((p) => (
          <li key={p.trimestre} className="grid gap-1 px-4 py-3 sm:px-5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium">{nombreTrimestre(p.trimestre)}</span>
              {editando?.t === p.trimestre ? (
                <span className="flex items-center gap-2">
                  <Input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    aria-label={`Precio base del ${nombreTrimestre(p.trimestre)}, carbón ${TIPO_CARBON_EN_FRASE[tipo]}`}
                    value={editando.valor || ""}
                    onChange={(e) => setEditando({ t: p.trimestre, valor: Number(e.target.value) })}
                    className="h-8 w-32"
                  />
                  <Button
                    tamano="sm"
                    disabled={editando.valor <= 0}
                    onClick={async () => {
                      const antes = p.precio;
                      if (await datos.cambiarPrecioBase(ANIO, p.trimestre, tipo, editando.valor)) {
                        setEditando(null);
                        avisar(
                          `Precio base del ${nombreTrimestre(p.trimestre)} (${TIPO_CARBON_EN_FRASE[tipo]}) cambiado a ${fmtPesos(editando.valor)}/t.`,
                          "info",
                          antes === null
                            ? undefined
                            : { etiqueta: "Deshacer", alHacer: () => void datos.cambiarPrecioBase(ANIO, p.trimestre, tipo, antes) },
                        );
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
        La UPME fija cada trimestre un precio base por tipo de carbón (térmico, metalúrgico y antracita de consumo interno). Cada
        mina se liquida con el precio de su tipo de carbón, que se elige en los datos de la mina.
      </p>
    </Card>
  );
}

/** Qué meses del año faltan por declarar: "Al día" o "oct, nov". */
function PorDeclarar({ meses, total = false }: { meses: number[]; total?: boolean }) {
  if (meses.length === 0) return <span className="text-bien">{total ? "Todo declarado" : "Al día"}</span>;
  return <span className="font-medium text-aviso">{meses.map(mesCorto).join(", ")}</span>;
}
