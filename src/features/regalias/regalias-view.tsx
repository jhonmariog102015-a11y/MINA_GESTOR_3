"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronRight, Pencil } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { FOCO, Input, Segmented, Select } from "@/components/ui/fields";
import { Hoja } from "@/components/ui/hoja";
import { LineaFiltro } from "@/components/filtros";
import { TableWrap, Td, Th } from "@/components/ui/table";
import { useAviso } from "@/components/ui/toast";
import { ExportButtons, ExportarCelular } from "@/components/export-buttons";
import { PageHeader, Restringido } from "@/components/layout/page-header";
import { ETIQUETA_CORTA_TIPO_CARBON, ETIQUETA_TIPO_CARBON, ORDEN_TIPOS_CARBON, TIPO_CARBON_EN_FRASE, precioBaseDe } from "@/lib/regalias";
import { useDatos } from "@/lib/datos/store";
import { useSesion } from "@/lib/datos/sesion";
import { trimestreDeMes } from "@/lib/calculos";
import { mesCorto, nombreMes } from "@/lib/fechas";
import { fmtEntero, fmtPesos } from "@/lib/formato";
import { puedeConsultar, puedeEditarPrecioBase } from "@/lib/permisos";
import { cn } from "@/lib/cn";
import { useParametro } from "@/lib/use-parametro";
import type { Mina, Regalia, TipoCarbon } from "@/lib/types";
import { EtiquetaTitulo, IconoMina } from "@/components/ui/titulo-mina";

const MESES = Array.from({ length: 12 }, (_, i) => i + 1);

/** Consolidado por título: minas en filas, meses en columnas, como el Excel actual de regalías. También todos los títulos juntos. */
export function RegaliasView() {
  const datos = useDatos();
  // Años con regalías registradas, más el actual: en enero se puede revisar el cuarto trimestre del año anterior.
  const actual = datos.hoy.slice(0, 4);
  const anios = [...new Set([actual, ...datos.regalias.map((r) => String(r.anio))])].sort().reverse();
  const [anioSel, setAnio] = useParametro<string>("anio", actual, anios);
  const ANIO = Number(anioSel);
  const [tituloCrudo, setTituloId] = useParametro<string>("titulo", TODOS);
  const tituloId = tituloCrudo === TODOS || datos.titulos.some((t) => t.id === tituloCrudo) ? tituloCrudo : TODOS;
  const titulo = datos.titulos.find((t) => t.id === tituloId);
  const conRegalias = (minaId: string) => datos.regalias.some((r) => r.minaId === minaId);
  const minas = datos.minas.filter((m) => (titulo ? m.tituloId === titulo.id : true) && conRegalias(m.id));
  // Títulos que salen en la tabla: el elegido, o todos los que tienen minas con regalías.
  const titulosEnTabla = titulo ? [titulo] : datos.titulos.filter((t) => minas.some((m) => m.tituloId === t.id));
  const alcance = titulo ? `Título ${titulo.codigo}` : "Todos los títulos";
  const que = titulo ? `las regalías del título ${titulo.codigo}` : `las regalías de ${ANIO}`;

  const toneladas = (minaId: string, mes: number) =>
    datos.regalias.find((r) => r.minaId === minaId && r.anio === ANIO && r.mes === mes)?.toneladasDeclaradas ?? 0;
  // Tipos de carbón de las minas elegidas, en el orden de la UPME.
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
  const [hoja, setHoja] = useState(false);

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
        subtitulo={`${titulo ? alcance : "Todas las minas"} · ${ANIO}`}
        descripcion="Toneladas declaradas por mina y por mes, con su tipo de carbón y el precio base de liquidación de la UPME, consolidadas por título y por trimestre."
        acciones={<ExportButtons que={que} />}
      />

      <Card className="mb-5 flex flex-wrap items-center gap-3 p-4 max-sm:-mt-5 max-sm:mb-0 max-sm:border-y-0 max-sm:py-2">
        <LineaFiltro resumen={`${alcance} · ${ANIO}`} onAbrir={() => setHoja(true)} className="-my-2" />
        <div className="contents max-sm:hidden">
          <SelectTitulo valor={tituloId} onChange={setTituloId} className="sm:w-56" />
          <Select aria-label="Año" value={anioSel} onChange={(e) => setAnio(e.target.value)} className="sm:w-32">
            {anios.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </Select>
        </div>
      </Card>
      {hoja && (
        <HojaRegalias
          onClose={() => setHoja(false)}
          tituloId={tituloId}
          anio={anioSel}
          anios={anios}
          onAplicar={(t, a) => {
            setTituloId(t);
            setAnio(a);
          }}
        />
      )}

      <ResumenCelular minas={minas} anio={ANIO} tipos={tipos} trimestres={trimestres} />

      <div className="cifras-movil mb-5 grid grid-cols-2 gap-3 max-sm:hidden lg:grid-cols-4">
        {trimestres.map(({ t, ton, porTipo }) => (
          <Card key={t} className="p-4">
            <p className="text-sm text-tinta-suave">Trimestre {t}</p>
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

      <div className="grid gap-5 max-sm:mt-3 xl:grid-cols-[1fr_22rem]">
        {/* En el celular las tablas no se ven, pero siguen en la página para el Excel. */}
        <div className="grid min-w-0 gap-5 max-sm:hidden">
          {titulosEnTabla.length === 0 && (
            <Card className="p-5 text-sm text-tinta-suave">Este título no tiene minas con regalías registradas.</Card>
          )}
          {titulosEnTabla.map((t) => (
            <TablaTitulo key={t.id} tituloCodigo={t.codigo} minas={minas.filter((m) => m.tituloId === t.id)} anio={ANIO} />
          ))}
        </div>

        {/* key: al cambiar de título (o de año) el panel vuelve a empezar en el tipo de carbón de ese título. */}
        <PreciosBase key={`${tipos[0] ?? "TERMICO"}-${ANIO}`} anio={ANIO} tipoInicial={tipos[0] ?? "TERMICO"} />
      </div>
      <ExportarCelular que={que} />
    </Restringido>
  );
}

const TODOS = "todos";

function SelectTitulo({ valor, onChange, className, id }: { valor: string; onChange: (v: string) => void; className?: string; id?: string }) {
  const { titulos } = useDatos();
  return (
    <Select id={id} aria-label={id ? undefined : "Título minero"} value={valor} onChange={(e) => onChange(e.target.value)} className={className}>
      <option value={TODOS}>Todos los títulos</option>
      {titulos.map((t) => (
        <option key={t.id} value={t.id}>
          Título {t.codigo}
        </option>
      ))}
    </Select>
  );
}

/** Celular: el título y el año se eligen en una hoja y se aplican juntos. */
function HojaRegalias({
  onClose,
  tituloId,
  anio,
  anios,
  onAplicar,
}: {
  onClose: () => void;
  tituloId: string;
  anio: string;
  anios: string[];
  onAplicar: (t: string, a: string) => void;
}) {
  const [t, setT] = useState(tituloId);
  const [a, setA] = useState(anio);
  return (
    <Hoja abierta onClose={onClose} titulo="Qué quiere ver" sub="Se aplica a las regalías y a sus exportaciones">
      <div className="grid gap-4 px-4 pt-4 pb-5">
        <div className="grid gap-1.5">
          <label htmlFor="regalias-titulo" className="text-sm font-medium">
            Título minero
          </label>
          <SelectTitulo id="regalias-titulo" valor={t} onChange={setT} className="h-12" />
        </div>
        <fieldset className="grid gap-1.5">
          <legend className="mb-1.5 text-sm font-medium">Año</legend>
          <div className="grid grid-cols-3 gap-2">
            {anios.map((x) => (
              <button
                key={x}
                type="button"
                aria-pressed={x === a}
                onClick={() => setA(x)}
                className={cn(
                  "h-11 rounded-lg border text-sm font-semibold tabular-nums",
                  FOCO,
                  x === a ? "border-tinta bg-tinta text-white" : "border-linea bg-panel text-tinta",
                )}
              >
                {x}
              </button>
            ))}
          </div>
        </fieldset>
        <div className="mt-1 grid grid-cols-[auto_1fr] gap-2">
          <Button variante="secundario" className="h-12 px-5" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            className="h-12"
            onClick={() => {
              onAplicar(t, a);
              onClose();
            }}
          >
            Ver regalías de {a}
          </Button>
        </div>
      </div>
    </Hoja>
  );
}

const ORDINAL = ["1.er", "2.º", "3.er", "4.º"];
const mes3 = (m: number) => `${nombreMes(m).slice(0, 3)}.`;
const may = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
function lista(xs: string[]) {
  return xs.length <= 1 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} y ${xs.at(-1)}`;
}
function rangoMeses(meses: number[]) {
  if (meses.length === 0) return "";
  if (meses.length === 1) return nombreMes(meses[0]);
  const orden = [...meses].sort((a, b) => a - b);
  return `${mes3(orden[0])} a ${mes3(orden.at(-1)!)}`;
}

type Trimestre = { t: 1 | 2 | 3 | 4; ton: number; porTipo: { tipo: TipoCarbon; ton: number; precio: number | null }[] };

/** Celular: lo declarado, lo que falta por declarar (por mina) y los trimestres, sin la tabla ancha. */
function ResumenCelular({ minas, anio, tipos, trimestres }: { minas: Mina[]; anio: number; tipos: TipoCarbon[]; trimestres: Trimestre[] }) {
  const datos = useDatos();
  const [hoyAnio, hoyMes] = [Number(datos.hoy.slice(0, 4)), Number(datos.hoy.slice(5, 7))];
  const ids = new Set(minas.map((m) => m.id));
  const filas = datos.regalias.filter((r) => ids.has(r.minaId) && r.anio === anio);
  const terminado = (r: Regalia) => r.anio < hoyAnio || (r.anio === hoyAnio && r.mes < hoyMes);
  const declaradas = filas.filter((r) => r.estado === "DECLARADO");
  const porDeclarar = filas.filter((r) => r.estado !== "DECLARADO" && terminado(r));
  const enCurso = filas.filter((r) => r.estado !== "DECLARADO" && !terminado(r));
  const suma = (rs: Regalia[]) => rs.reduce((s, r) => s + r.toneladasDeclaradas, 0);
  const mesesDe = (rs: Regalia[]) => [...new Set(rs.map((r) => r.mes))].sort((a, b) => a - b);
  const minasPendientes = minas.filter((m) => porDeclarar.some((r) => r.minaId === m.id));
  const alDia = minas.filter((m) => !minasPendientes.includes(m));
  const ultimoTerminado = anio < hoyAnio ? 12 : hoyMes - 1;
  const codigo = (m: Mina) => datos.titulos.find((t) => t.id === m.tituloId)?.codigo ?? "";

  const fuenteDe = (t: number, tipo: TipoCarbon) => datos.preciosBase.find((p) => p.anio === anio && p.trimestre === t && p.tipoCarbon === tipo);

  return (
    <div className="sm:hidden">
      <div className="cifras-movil cifras-tres grid grid-cols-3">
        <Cifra etiqueta="Declarado" valor={`${fmtEntero(suma(declaradas))} t`} pie={rangoMeses(mesesDe(declaradas)) || "nada aún"} />
        <Cifra
          etiqueta="Por declarar"
          valor={`${fmtEntero(suma(porDeclarar))} t`}
          pie={porDeclarar.length ? `${minasPendientes.length} ${minasPendientes.length === 1 ? "mina" : "minas"} · ${lista(mesesDe(porDeclarar).map(mes3))}` : "nada"}
          tono={porDeclarar.length > 0}
        />
        <Cifra etiqueta="En curso" valor={enCurso.length ? `${fmtEntero(suma(enCurso))} t` : "—"} pie={enCurso.length ? lista(mesesDe(enCurso).map((m) => nombreMes(m))) : "sin mes abierto"} />
      </div>

      <Seccion titulo="Por declarar" nota={minasPendientes.length ? `${minasPendientes.length} ${minasPendientes.length === 1 ? "mina" : "minas"}` : "ninguna"} />
      <Card className="divide-y divide-linea">
        {minasPendientes.map((m) => {
          const rs = porDeclarar.filter((r) => r.minaId === m.id);
          const listos = rs.filter((r) => r.soporte).map((r) => nombreMes(r.mes));
          const sinPdf = rs.filter((r) => !r.soporte).map((r) => nombreMes(r.mes));
          const detalle = [
            listos.length && `${may(lista(listos))} ${listos.length === 1 ? "listo" : "listos"}`,
            sinPdf.length && `${listos.length ? "a " : "A "}${lista(sinPdf)} le falta el PDF`,
          ]
            .filter(Boolean)
            .join(" · ");
          return (
            <Link
              key={m.id}
              href={`/minas/${m.id}?pestana=regalias`}
              className={cn("flex min-h-16 items-center gap-3 px-4 py-3", FOCO)}
            >
              <span className="min-w-0 flex-1">
                <span className="flex min-w-0 items-center gap-1.5">
                  <span className="truncate font-semibold">
                    <IconoMina className="mr-1.5 inline-block -translate-y-px align-middle" />
                    {m.nombre}
                  </span>
                  <EtiquetaTitulo codigo={codigo(m)} pequena />
                </span>
                <span className="block text-sm text-amber-800">{detalle}</span>
              </span>
              <span className="font-semibold tabular-nums">{fmtEntero(suma(rs))} t</span>
              <ChevronRight className="size-4 shrink-0 text-tinta-suave" aria-hidden />
            </Link>
          );
        })}
        {alDia.length > 0 && (
          <details className="group">
            <summary className={cn("flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden", FOCO)}>
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{ultimoTerminado >= 1 ? `Al día hasta ${nombreMes(ultimoTerminado)}` : "Al día"}</span>
                <span className="block text-sm text-tinta-suave">
                  {alDia.length} {alDia.length === 1 ? "mina" : "minas"}
                </span>
              </span>
              <span className="flex items-center gap-1.5 text-sm font-medium text-emerald-800">
                <span className="size-2 rounded-full bg-emerald-600" aria-hidden /> al día
              </span>
              <ChevronDown className="size-4 shrink-0 text-tinta-suave transition-transform group-open:rotate-180" aria-hidden />
            </summary>
            <ul className="divide-y divide-linea border-t border-linea">
              {alDia.map((m) => (
                <li key={m.id}>
                  <Link href={`/minas/${m.id}?pestana=regalias`} className={cn("flex min-h-12 items-center gap-2 px-4 py-2 text-sm", FOCO)}>
                    <span className="flex min-w-0 flex-1 items-center gap-1.5">
                      <span className="truncate">
                        <IconoMina className="mr-1.5 inline-block -translate-y-px align-middle" />
                        {m.nombre}
                      </span>
                      <EtiquetaTitulo codigo={codigo(m)} pequena />
                    </span>
                    <ChevronRight className="size-4 text-tinta-suave" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          </details>
        )}
        {minas.length === 0 && <p className="px-4 py-4 text-sm text-tinta-suave">No hay minas con regalías registradas en este título.</p>}
      </Card>

      <Seccion titulo="Por trimestre" nota={tipos.length === 1 ? `carbón ${TIPO_CARBON_EN_FRASE[tipos[0]]}` : "todas las minas"} />
      <Card className="divide-y divide-linea">
        {trimestres.map(({ t, ton, porTipo }) => {
          const meses = MESES.filter((m) => trimestreDeMes(m) === t);
          const rs = filas.filter((r) => meses.includes(r.mes));
          const pend = rs.filter((r) => r.estado !== "DECLARADO" && terminado(r));
          const curso = rs.filter((r) => r.estado !== "DECLARADO" && !terminado(r));
          const estado =
            rs.length === 0
              ? anio > hoyAnio || (anio === hoyAnio && meses[0] > hoyMes)
                ? "por venir"
                : "sin registros"
              : [
                  pend.length && `${lista(mesesDe(pend).map(mes3))} con ${fmtEntero(suma(pend))} t por declarar`,
                  curso.length && `${lista(mesesDe(curso).map(mes3))} en curso`,
                ]
                  .filter(Boolean)
                  .join("; ") || "declarado";
          return (
            <div key={t} className="flex gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{ORDINAL[t - 1]} trimestre</p>
                {porTipo.map((x) => {
                  const f = fuenteDe(t, x.tipo);
                  return (
                    <div key={x.tipo} className="text-sm">
                      <p className="text-tinta-suave">
                        {porTipo.length > 1 && `${ETIQUETA_CORTA_TIPO_CARBON[x.tipo]}: `}
                        {x.precio === null ? "Precio base pendiente" : `Precio base ${fmtPesos(x.precio)}/t`}
                      </p>
                      <p className="text-xs text-tinta-suave">
                        {x.precio === null ? "la UPME no ha publicado la resolución" : `${f?.fuente ?? ""}${f && !f.confirmado ? " · por confirmar" : ""}`}
                      </p>
                    </div>
                  );
                })}
              </div>
              <div className="max-w-[48%] text-right">
                <p className="font-semibold tabular-nums">{rs.length ? `${fmtEntero(ton)} t` : "—"}</p>
                <p className="text-xs text-tinta-suave">{estado}</p>
              </div>
            </div>
          );
        })}
      </Card>
    </div>
  );
}

function Seccion({ titulo, nota }: { titulo: string; nota?: string }) {
  return (
    <div className="mt-3 flex items-baseline justify-between gap-2 py-2.5">
      <h2 className="font-semibold">{titulo}</h2>
      {nota && <span className="text-sm text-tinta-suave">{nota}</span>}
    </div>
  );
}

function Cifra({ etiqueta, valor, pie, tono }: { etiqueta: string; valor: string; pie: string; tono?: boolean }) {
  return (
    <div className="bg-panel px-4 py-3">
      <p className="text-sm text-tinta-suave">{etiqueta}</p>
      <p className={cn("text-lg font-semibold tabular-nums", tono && "text-amber-800")}>{valor}</p>
      <p className="text-xs text-tinta-suave">{pie}</p>
    </div>
  );
}

/** Tabla de un título: minas en filas, meses en columnas. */
function TablaTitulo({ tituloCodigo, minas, anio: ANIO }: { tituloCodigo: string; minas: Mina[]; anio: number }) {
  const datos = useDatos();
  const fila = (minaId: string) => MESES.map((m) => datos.regalias.find((r) => r.minaId === minaId && r.anio === ANIO && r.mes === m));
  return (
    <Card>
      <CardHeader titulo={`Título ${tituloCodigo} · ${ANIO}`} descripcion="Toneladas declaradas. Celdas en ámbar: mes pendiente por declarar" />
      <TableWrap titulo={`Regalías del título ${tituloCodigo} en ${ANIO}`}>
        <thead>
          <tr>
            <Th className="sticky left-0 z-20">Mina</Th>
            <Th>Tipo de carbón</Th>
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
            const rs = fila(mina.id);
            return (
              <tr key={mina.id}>
                <th scope="row" className="sticky left-0 border-b border-linea bg-panel px-3 py-2.5 text-left font-medium whitespace-nowrap">
                  {mina.nombre}
                </th>
                <Td className="whitespace-nowrap text-tinta-suave">{ETIQUETA_TIPO_CARBON[mina.tipoCarbon]}</Td>
                {rs.map((r, i) => (
                  <Td key={MESES[i]} num className={cn(r?.estado === "PENDIENTE" && "bg-acopio-suave")}>
                    {r ? fmtEntero(r.toneladasDeclaradas) : <span className="text-stone-300">—</span>}
                    {r?.estado === "PENDIENTE" && <span className="block text-xs font-medium text-amber-800">pend.</span>}
                  </Td>
                ))}
                <Td num className="font-semibold">{fmtEntero(rs.reduce((s, r) => s + (r?.toneladasDeclaradas ?? 0), 0))}</Td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr className="bg-stone-50 font-semibold">
            <th scope="row" className="sticky left-0 bg-stone-50 px-3 py-2.5 text-left">
              Total título
            </th>
            <Td />
            {MESES.map((m, i) => {
              const ton = minas.reduce((s, mi) => s + (fila(mi.id)[i]?.toneladasDeclaradas ?? 0), 0);
              return (
                <Td key={m} num>
                  {ton ? fmtEntero(ton) : "—"}
                </Td>
              );
            })}
            <Td num>{fmtEntero(minas.reduce((s, mi) => s + fila(mi.id).reduce((x, r) => x + (r?.toneladasDeclaradas ?? 0), 0), 0))}</Td>
          </tr>
        </tfoot>
      </TableWrap>
    </Card>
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
  // En el celular los precios ya salen en "Por trimestre": la lista por tipo se abre al tocar Ajustar (o Ver por trimestre).
  const [listaCelular, setListaCelular] = useState(false);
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
      <div className="max-sm:hidden">
        <CardHeader titulo="Precio base de liquidación" descripcion="UPME, carbón de consumo interno, en pesos por tonelada" />
      </div>
      <div className="flex items-center justify-between gap-2 px-4 pt-4 sm:hidden">
        <h2 className="font-semibold">Precio base por tipo de carbón</h2>
        <button
          type="button"
          aria-expanded={listaCelular}
          onClick={() => setListaCelular((v) => !v)}
          className={cn("flex min-h-11 items-center gap-1.5 px-1 font-semibold text-marca-fuerte", FOCO)}
        >
          {listaCelular ? (
            "Cerrar"
          ) : (
            <>
              <Pencil className="size-4" aria-hidden /> {editor ? "Ajustar" : "Ver por trimestre"}
            </>
          )}
        </button>
      </div>
      <div className="border-b border-linea px-4 py-3 max-sm:border-b-0 sm:px-5">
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
      <ul className={cn("divide-y divide-linea text-sm max-sm:border-t max-sm:border-linea", !listaCelular && "max-sm:hidden")}>
        {filas.map((p) => (
          <li key={p.trimestre} className="grid gap-1 px-4 py-3 sm:px-5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium">Trimestre {p.trimestre}</span>
              {editando?.t === p.trimestre ? (
                <span className="flex items-center gap-2">
                  <Input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    aria-label={`Precio base del trimestre ${p.trimestre}, carbón ${TIPO_CARBON_EN_FRASE[tipo]}`}
                    value={editando.valor || ""}
                    onChange={(e) => setEditando({ t: p.trimestre, valor: Number(e.target.value) })}
                    className="h-8 w-32"
                  />
                  <Button
                    tamano="sm"
                    disabled={editando.valor <= 0}
                    onClick={async () => {
                      if (await datos.cambiarPrecioBase(ANIO, p.trimestre, tipo, editando.valor)) {
                        setEditando(null);
                        avisar(`Precio base del trimestre ${p.trimestre} (${TIPO_CARBON_EN_FRASE[tipo]}) actualizado.`);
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
      <p className="px-4 pb-4 text-sm text-tinta-suave sm:hidden">
        Cada mina se liquida con el precio de su tipo de carbón. Cuando la UPME publique el precio de un trimestre, los valores en pesos se
        calculan solos.
      </p>
      <p className="border-t border-linea px-4 py-3 text-xs text-tinta-suave max-sm:hidden sm:px-5">
        La UPME fija cada trimestre un precio base por tipo de carbón (térmico, metalúrgico y antracita de consumo interno). Cada
        mina se liquida con el precio de su tipo de carbón, que se elige en los datos de la mina.
      </p>
    </Card>
  );
}
