"use client";

import Link from "next/link";

import { BarraFiltros } from "@/components/filtros";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input, Segmented, Select } from "@/components/ui/fields";
import { TableWrap, Td, Th } from "@/components/ui/table";
import { NombreMina } from "@/components/nombre-mina";
import { BANDA_TITULO, BORDE_TITULO, EtiquetaTitulo } from "@/components/ui/titulo-mina";
import { useAviso } from "@/components/ui/toast";
import { ExportButtons } from "@/components/export-buttons";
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
import { ESTADOS_MINA } from "@/lib/estado-mina";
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
  const [tituloCrudo, setTituloId] = useParametro<string>("titulo", "todos");
  const tituloId = tituloCrudo === "todos" || datos.titulos.some((t) => t.id === tituloCrudo) ? tituloCrudo : "todos";
  const titulos = datos.titulos.filter((t) => tituloId === "todos" || t.id === tituloId);
  const conRegalias = (m: { id: string }) => datos.regalias.some((r) => r.minaId === m.id);
  // Las minas sin regalías (en mantenimiento, por ejemplo) también se listan, en gris: si no, el título parece tener menos minas.
  const grupos = titulos
    .map((t) => ({
      titulo: t,
      minas: datos.minas.filter((m) => m.tituloId === t.id && conRegalias(m)),
      sinRegalias: datos.minas.filter((m) => m.tituloId === t.id && !conRegalias(m)),
    }))
    .filter((g) => g.minas.length > 0);
  const minas = grupos.flatMap((g) => g.minas);

  // El mes en curso todavía no se declara: se muestra en gris y no cuenta como pendiente.
  const hoyAnio = Number(datos.hoy.slice(0, 4));
  const hoyMes = Number(datos.hoy.slice(5, 7));
  const enCurso = (mes: number) => ANIO === hoyAnio && mes === hoyMes;
  const futuro = (mes: number) => ANIO > hoyAnio || (ANIO === hoyAnio && mes > hoyMes);

  const toneladas = (minaId: string, mes: number) =>
    datos.regalias.find((r) => r.minaId === minaId && r.anio === ANIO && r.mes === mes)?.toneladasDeclaradas ?? 0;
  // Tipos de carbón de las minas mostradas, en el orden de la UPME.
  const tipos = ORDEN_TIPOS_CARBON.filter((tipo) => minas.some((m) => m.tipoCarbon === tipo));

  const trimestres = ([1, 2, 3, 4] as const).map((t) => {
    const meses = MESES.filter((m) => trimestreDeMes(m) === t);
    const tonDe = (minasDelTipo: typeof minas) => meses.reduce((s, m) => s + minasDelTipo.reduce((x, mi) => x + toneladas(mi.id, m), 0), 0);
    return {
      t,
      ton: tonDe(minas),
      curso: meses.find(enCurso),
      porTipo: tipos.map((tipo) => ({ tipo, ton: tonDe(minas.filter((m) => m.tipoCarbon === tipo)), precio: precioBaseDe(datos.preciosBase, ANIO, t, tipo) })),
    };
  });

  const pendientes = (minaId: string) =>
    datos.regalias
      .filter((r) => r.minaId === minaId && r.anio === ANIO && r.estado === "PENDIENTE" && !enCurso(r.mes) && !futuro(r.mes))
      .map((r) => r.mes)
      .sort((a, b) => a - b);
  const unicos = (lista: number[]) => [...new Set(lista)].sort((a, b) => a - b);
  const sumaMes = (ms: typeof minas, mes: number) => ms.reduce((s, mi) => s + toneladas(mi.id, mes), 0);
  const columnas = 3 + MESES.length + (tipos.length > 1 ? 1 : 0);
  const que = tituloId === "todos" ? "todos los títulos" : `el título ${titulos[0]?.codigo}`;

  if (datos.titulos.length === 0) {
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

      <BarraFiltros className="mb-5" descargas={<ExportButtons que={`las regalías de ${que}`} />}>
        <Select aria-label="Título minero" value={tituloId} onChange={(e) => setTituloId(e.target.value)} className="sm:w-56">
          <option value="todos">Todos los títulos</option>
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

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {trimestres.map(({ t, ton, porTipo, curso }) => (
          <Card key={t} className="p-4">
            <p className="text-sm text-tinta-suave">{nombreTrimestre(t)}</p>
            <p className="mt-1 text-xl font-semibold tabular-nums">
              {fmtEntero(ton)} t
              {curso && <span className="ml-1.5 text-[13px] font-normal text-tinta-suave">· incluye {mesCorto(curso)} en curso</span>}
            </p>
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
            titulo={`${tituloId === "todos" ? "Todos los títulos" : `Título ${titulos[0]?.codigo}`} · ${ANIO}`}
            descripcion={`Toneladas declaradas${tipos.length === 1 ? `, carbón ${TIPO_CARBON_EN_FRASE[tipos[0]]}` : ""}. En ocre y negrita: mes cerrado sin declarar. Elija una mina para declarar en su pestaña de regalías.`}
          />
          {minas.length === 0 ? (
            <p className="py-16 text-center text-sm text-tinta-suave">Este título todavía no tiene regalías registradas.</p>
          ) : (
          <TableWrap titulo={`Regalías de ${que} en ${ANIO}`} className="lg:max-h-none">
            <thead>
              <tr>
                <Th className="sticky left-0 z-20">Mina</Th>
                {tipos.length > 1 && <Th>Tipo de carbón</Th>}
                {MESES.map((m) => (
                  <Th key={m} num className="px-2 capitalize">
                    {mesCorto(m)}
                    {enCurso(m) && <span className="block text-[11px] font-normal normal-case">en curso</span>}
                  </Th>
                ))}
                <Th num>Total</Th>
                <Th>Por declarar</Th>
              </tr>
            </thead>
            {grupos.map(({ titulo, minas: delTitulo, sinRegalias }) => (
              <tbody key={titulo.id}>
                {grupos.length > 1 && (
                  <tr>
                    <th scope="rowgroup" colSpan={columnas} className={cn("border-y border-linea px-3 py-2.5 text-left font-normal", BANDA_TITULO, BORDE_TITULO)}>
                      <Link href={`/titulos/${titulo.id}`} className="group/t inline-flex items-center hover:underline">
                        <EtiquetaTitulo codigo={titulo.codigo} />
                        <span className="ml-2.5 text-[13px] text-tinta-suave">
                          {delTitulo.length + sinRegalias.length} {delTitulo.length + sinRegalias.length === 1 ? "mina" : "minas"}
                        </span>
                      </Link>
                    </th>
                  </tr>
                )}
                {delTitulo.map((mina) => {
                  const fila = MESES.map((m) => toneladas(mina.id, m));
                  const href = `/minas/${mina.id}?pestana=regalias`;
                  return (
                    <tr key={mina.id} className="group hover:bg-stone-50">
                      <th scope="row" className={cn("sticky left-0 border-b border-linea bg-panel py-2.5 pr-3 text-left font-medium whitespace-nowrap group-hover:bg-stone-50", grupos.length > 1 ? "pl-9" : "pl-3")}>
                        <Link href={href} className="text-marca-fuerte hover:underline">
                          <NombreMina nombre={mina.nombre} icono />
                        </Link>
                      </th>
                      {tipos.length > 1 && <Td className="whitespace-nowrap text-tinta-suave">{ETIQUETA_TIPO_CARBON[mina.tipoCarbon]}</Td>}
                      {MESES.map((m, i) => {
                        const r = datos.regalias.find((x) => x.minaId === mina.id && x.anio === ANIO && x.mes === m);
                        const pendiente = r?.estado === "PENDIENTE" && !enCurso(m) && !futuro(m);
                        return (
                          <Td
                            key={m}
                            num
                            title={pendiente ? `${mesCorto(m)}: pendiente por declarar` : undefined}
                            className={cn("px-2", pendiente && "bg-aviso-suave font-semibold text-aviso", r && enCurso(m) && "text-tinta-suave")}
                          >
                            {r ? fmtEntero(fila[i]) : <span className="text-tinta-suave">—</span>}
                            {pendiente && <span className="sr-only"> (pendiente)</span>}
                          </Td>
                        );
                      })}
                      <Td num className="font-semibold">{fmtEntero(fila.reduce((s, v) => s + v, 0))}</Td>
                      <Td>
                        <PorDeclarar meses={pendientes(mina.id)} href={href} />
                      </Td>
                    </tr>
                  );
                })}
                {sinRegalias.map((mina) => (
                  <tr key={mina.id} className="text-tinta-suave">
                    <th scope="row" className={cn("sticky left-0 border-b border-linea bg-panel py-2.5 pr-3 text-left font-normal whitespace-nowrap", grupos.length > 1 ? "pl-9" : "pl-3")}>
                      <Link href={`/minas/${mina.id}`} className="hover:underline">
                        <NombreMina nombre={mina.nombre} icono />
                      </Link>
                    </th>
                    {tipos.length > 1 && <Td />}
                    <Td colSpan={MESES.length + 1} className="text-[13px]">
                      Sin toneladas declaradas en {ANIO} · {ESTADOS_MINA[mina.estado].etiqueta.toLowerCase()}
                    </Td>
                    <Td className="text-[13px]">—</Td>
                  </tr>
                ))}
                {grupos.length > 1 && (
                  <tr className="font-semibold">
                    <th scope="row" className="sticky left-0 border-b border-linea bg-panel py-2 pr-3 pl-9 text-left text-[13px] text-tinta-suave">
                      Total del título {titulo.codigo}
                    </th>
                    {tipos.length > 1 && <Td />}
                    {MESES.map((m) => {
                      const ton = sumaMes(delTitulo, m);
                      return (
                        <Td key={m} num className="px-2 text-[13px]">
                          {ton ? fmtEntero(ton) : "—"}
                        </Td>
                      );
                    })}
                    <Td num className="text-[13px]">{fmtEntero(MESES.reduce((s, m) => s + sumaMes(delTitulo, m), 0))}</Td>
                    <Td />
                  </tr>
                )}
              </tbody>
            ))}
            <tfoot>
              <tr className="bg-stone-50 font-semibold">
                <th scope="row" className="sticky left-0 bg-stone-50 px-3 py-2.5 text-left">
                  {grupos.length > 1 ? "Total de los títulos" : "Total título"}
                </th>
                {tipos.length > 1 && <Td />}
                {MESES.map((m) => {
                  const ton = sumaMes(minas, m);
                  return (
                    <Td key={m} num className="px-2">
                      {ton ? fmtEntero(ton) : "—"}
                    </Td>
                  );
                })}
                <Td num>{fmtEntero(trimestres.reduce((s, t) => s + t.ton, 0))}</Td>
                <Td>
                  <PorDeclarar meses={unicos(minas.flatMap((m) => pendientes(m.id)))} total />
                </Td>
              </tr>
            </tfoot>
          </TableWrap>
          )}
        </Card>

        {/* key: al cambiar de título (o de año) el panel vuelve a empezar en el tipo de carbón de ese título. */}
        <PreciosBase key={`${tipos[0] ?? "TERMICO"}-${ANIO}`} anio={ANIO} tipoInicial={tipos[0] ?? "TERMICO"} />
      </div>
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
  const [confirmando, setConfirmando] = useState<{ t: 1 | 2 | 3 | 4; antes: number | null; valor: number } | null>(null);
  const [guardando, setGuardando] = useState(false);
  const afectadas = datos.minas.filter((m) => m.tipoCarbon === tipo && datos.regalias.some((r) => r.minaId === m.id)).length;
  const guardar = async () => {
    if (!confirmando) return;
    const { t, antes, valor } = confirmando;
    setGuardando(true);
    const ok = await datos.cambiarPrecioBase(ANIO, t, tipo, valor);
    setGuardando(false);
    if (!ok) return;
    setConfirmando(null);
    setEditando(null);
    avisar(
      `Precio base del ${nombreTrimestre(t)} (${TIPO_CARBON_EN_FRASE[tipo]}) cambiado a ${fmtPesos(valor)}/t.`,
      "info",
      antes === null ? undefined : { etiqueta: "Deshacer", alHacer: () => void datos.cambiarPrecioBase(ANIO, t, tipo, antes) },
    );
  };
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
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium whitespace-nowrap">{nombreTrimestre(p.trimestre)}</span>
              {editando?.t === p.trimestre ? (
                <span className="grid w-full gap-2">
                  <Input
                    type="text"
                    inputMode="decimal"
                    aria-label={`Precio base del ${nombreTrimestre(p.trimestre)}, carbón ${TIPO_CARBON_EN_FRASE[tipo]}`}
                    value={editando.valor ? `$ ${editando.valor.toLocaleString("es-CO")}` : ""}
                    placeholder="$ 0"
                    onChange={(e) => setEditando({ t: p.trimestre, valor: Number(e.target.value.replace(/[^\d,]/g, "").replace(",", ".")) || 0 })}
                    className="h-9 w-full tabular-nums"
                  />
                  <span className="flex gap-2">
                  <Button
                    tamano="sm"
                    disabled={editando.valor <= 0 || editando.valor === p.precio}
                    onClick={() => setConfirmando({ t: p.trimestre, antes: p.precio, valor: editando.valor })}
                  >
                    Guardar
                  </Button>
                  <Button tamano="sm" variante="secundario" onClick={() => setEditando(null)}>
                    Cancelar
                  </Button>
                  </span>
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
      {confirmando && (
        <Dialog
          abierto
          onClose={() => setConfirmando(null)}
          titulo={`Cambiar el precio base del ${nombreTrimestre(confirmando.t)}`}
          descripcion={`Carbón ${TIPO_CARBON_EN_FRASE[tipo]}, ${ANIO}`}
          pie={
            <>
              <Button variante="secundario" onClick={() => setConfirmando(null)}>
                Cancelar
              </Button>
              <Button onClick={guardar} disabled={guardando}>
                {guardando ? "Guardando…" : "Cambiar precio"}
              </Button>
            </>
          }
        >
          <p className="text-sm tabular-nums">
            {confirmando.antes === null ? "Sin precio" : `${fmtPesos(confirmando.antes)}/t`} →{" "}
            <strong>{fmtPesos(confirmando.valor)}/t</strong>
          </p>
          <p className="mt-2 text-sm text-tinta-suave">
            Cambia la liquidación de {afectadas} {afectadas === 1 ? "mina" : "minas"} de carbón {TIPO_CARBON_EN_FRASE[tipo]} en ese trimestre.
            Después puede deshacerlo desde el aviso.
          </p>
        </Dialog>
      )}
    </Card>
  );
}

/** Qué meses del año faltan por declarar: "Al día" o "oct, nov". */
function PorDeclarar({ meses, total = false, href }: { meses: number[]; total?: boolean; href?: string }) {
  if (meses.length === 0) return <span className="text-bien">{total ? "Todo declarado" : "Al día"}</span>;
  const texto = rangosDeMeses(meses);
  if (!href) return <span className="font-medium whitespace-nowrap text-aviso">{texto}</span>;
  return (
    <Link href={href} className="font-medium whitespace-nowrap text-aviso underline underline-offset-2 hover:text-tinta">
      {texto} ›
    </Link>
  );
}

/** "nov", "sep–nov" o "mar, sep–nov": los meses seguidos se juntan para que quepan en la columna. */
function rangosDeMeses(meses: number[]): string {
  const partes: string[] = [];
  for (let i = 0; i < meses.length; ) {
    let j = i;
    while (j + 1 < meses.length && meses[j + 1] === meses[j] + 1) j++;
    partes.push(j - i >= 2 ? `${mesCorto(meses[i])}–${mesCorto(meses[j])}` : meses.slice(i, j + 1).map(mesCorto).join(", "));
    i = j + 1;
  }
  return partes.join(", ");
}
