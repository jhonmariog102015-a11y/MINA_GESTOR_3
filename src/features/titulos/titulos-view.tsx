"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronRight, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TableWrap, Td, Th } from "@/components/ui/table";
import { NombreMina } from "@/components/nombre-mina";
import { PageHeader, Restringido, SoloSi } from "@/components/layout/page-header";
import { idsDeMinas, metaDelMes, metricas } from "@/lib/datos/consultas";
import { useDatos } from "@/lib/datos/store";
import { rangoDePeriodo } from "@/lib/fechas";
import { usePendientesRegistro } from "@/components/layout/campana-registro";
import { EstadoRegistro } from "@/components/estado-registro";
import { ESTADOS_MINA, permite } from "@/lib/estado-mina";
import { nominaActiva } from "@/lib/calculos";
import { cn } from "@/lib/cn";
import { fmtDos, fmtEntero, fmtTon } from "@/lib/formato";
import { puedeConsultar, puedeEditar } from "@/lib/permisos";
import { EstadoMinaBadge } from "./estado-mina";
import { TituloDialog } from "./formularios";
import { BANDA_TITULO, BORDE_TITULO, EtiquetaTitulo, IconoMina } from "@/components/ui/titulo-mina";

export function TitulosView() {
  const datos = useDatos();
  const [nuevo, setNuevo] = useState(false);
  const rango = rangoDePeriodo("quincena", datos.hoy);
  const [busqueda, setBusqueda] = useState("");

  return (
    <Restringido permitido={puedeConsultar}>
      <PageHeader
        titulo="Títulos y minas"
        subtitulo={`${datos.titulos.length} títulos · ${datos.minas.length} minas`}
        accionesSoloEscritorio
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
      <TitulosCelular busqueda={busqueda} onBusqueda={setBusqueda} onNuevo={() => setNuevo(true)} />

      <div className="grid gap-4 max-sm:hidden md:grid-cols-2 lg:hidden">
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

/**
 * En computador: un solo cuadro, cada título con sus minas debajo, para comparar de un vistazo.
 * Con `tituloId` muestra solo ese título (en su página de detalle), sin la fila del título.
 */
export function TablaTitulos({ rango, tituloId }: { rango: ReturnType<typeof rangoDePeriodo>; tituloId?: string }) {
  const datos = useDatos();
  const { faltas, anterior, hoyCuenta } = usePendientesRegistro();
  const faltaDe = new Map(faltas.map((f) => [f.mina.id, f]));
  const titulos = datos.titulos.filter((t) => !tituloId || t.id === tituloId);
  const solo = Boolean(tituloId);

  return (
    <Card className="hidden lg:block">
      <TableWrap titulo={solo ? "Minas del título" : "Títulos y sus minas"} className="lg:max-h-none">
        <thead>
          <tr>
            <Th>{solo ? "Mina" : "Título y minas"}</Th>
            <Th>Estado</Th>
            <Th>Registro de hoy</Th>
            <Th num>Carbón, quincena</Th>
            <Th num>Bajo tierra</Th>
            <Th num>Rendimiento por hombre</Th>
            <Th num>Meta del mes</Th>
            <Th>
              <span className="sr-only">Abrir</span>
            </Th>
          </tr>
        </thead>
        {titulos.map((t) => {
          const minas = datos.minas.filter((m) => m.tituloId === t.id);
          const total = metricas(datos, idsDeMinas(datos.minas, t.id, "todas"), rango);
          const metaTitulo = metaDelMes(datos, minas.map((m) => m.id));
          return (
            <tbody key={t.id}>
              {!solo && (
                <tr className={BANDA_TITULO}>
                  <th scope="rowgroup" colSpan={3} className={cn("border-y border-linea px-3 py-3 text-left font-normal", BORDE_TITULO)}>
                    <EtiquetaTitulo codigo={t.codigo} />
                    <span className="ml-2.5 text-[13px] text-tinta-suave">
                      {minas.length} {minas.length === 1 ? "mina" : "minas"} · {t.modalidad ?? "Modalidad por registrar"}
                    </span>
                  </th>
                  <Td num className="font-semibold">{fmtTon(total.produccion.tonCarbon)}</Td>
                  <Td num className="font-semibold">
                    {total.efectivo} / {total.nomina}
                  </Td>
                  <Td num className="font-semibold">{total.rendimiento === null ? "—" : `${fmtDos(total.rendimiento)} t`}</Td>
                  <Td num className="font-semibold">{metaTitulo ? `${fmtEntero(metaTitulo.avance * 100)} %` : "—"}</Td>
                  <Td className="text-right">
                    <Link href={`/titulos/${t.id}`} className="text-sm font-medium text-marca-fuerte hover:underline">
                      Ver título ›
                    </Link>
                  </Td>
                </tr>
              )}
              {minas.map((mina) => {
                const m = metricas(datos, [mina.id], rango);
                const meta = metaDelMes(datos, [mina.id]);
                return (
                  <tr key={mina.id} className="group hover:bg-stone-50">
                    <th scope="row" className={cn("border-b border-linea py-2.5 pr-3 text-left font-medium", solo ? "pl-3" : "pl-9")}>
                      <Link href={`/minas/${mina.id}`} className="text-marca-fuerte hover:underline">
                        <NombreMina nombre={mina.nombre} icono />
                      </Link>
                    </th>
                    <Td>
                      <EstadoMinaBadge estado={mina.estado} />
                    </Td>
                    <Td>
                      <EstadoRegistro falta={faltaDe.get(mina.id)} anterior={anterior} hoyCuenta={hoyCuenta} activa={permite(mina.estado, "produce")} />
                    </Td>
                    <Td num>{fmtTon(m.produccion.tonCarbon)}</Td>
                    <Td num>
                      {m.efectivo} / {m.nomina}
                    </Td>
                    <Td num>{m.rendimiento === null ? "—" : `${fmtDos(m.rendimiento)} t`}</Td>
                    <Td num>{meta ? `${fmtEntero(meta.avance * 100)} %` : "—"}</Td>
                    <Td className="text-right">
                      <Link href={`/minas/${mina.id}`} aria-label={`Abrir ${mina.nombre}`} className="text-tinta-suave group-hover:text-marca-fuerte">
                        <ChevronRight className="ml-auto size-4" aria-hidden />
                      </Link>
                    </Td>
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

/** Celular: buscar arriba y, por cada título, una franja con su carbón y sus minas debajo. */
function TitulosCelular({ busqueda, onBusqueda, onNuevo }: { busqueda: string; onBusqueda: (b: string) => void; onNuevo: () => void }) {
  const datos = useDatos();
  const rango = rangoDePeriodo("quincena", datos.hoy);
  const q = busqueda.trim().toLowerCase();
  const titulos = datos.titulos
    .map((t) => {
      const todas = datos.minas.filter((m) => m.tituloId === t.id);
      const coincideTitulo = !q || `título ${t.codigo}`.toLowerCase().includes(q) || t.codigo.toLowerCase().includes(q);
      const minas = coincideTitulo ? todas : todas.filter((m) => m.nombre.toLowerCase().includes(q));
      return { t, todas, minas };
    })
    .filter((x) => x.minas.length > 0 || (!q && x.todas.length === 0));
  return (
    <div className="-mx-4 -mt-5 sm:hidden">
      <div className="flex items-center gap-2 border-b border-linea bg-panel py-2 pr-2 pl-4">
        <Search className="size-4 shrink-0 text-tinta-suave" aria-hidden />
        <input
          type="search"
          aria-label="Buscar mina o título"
          placeholder="Buscar mina o título"
          value={busqueda}
          onChange={(e) => onBusqueda(e.target.value)}
          className="h-11 min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-tinta-suave"
        />
        <SoloSi permitido={puedeEditar}>
          <Button variante="secundario" onClick={onNuevo} className="h-11 shrink-0">
            <Plus className="size-4" aria-hidden /> Nuevo título
          </Button>
        </SoloSi>
      </div>
      {titulos.length === 0 && (
        <div className="px-7 py-10 text-center">
          <p className="font-display font-bold">Nada se llama «{busqueda.trim()}»</p>
          <p className="mt-1 text-sm text-tinta-suave">Busque por otra parte del nombre de la mina o por la placa del título.</p>
        </div>
      )}
      {titulos.map(({ t, todas, minas }) => {
        const m = metricas(datos, idsDeMinas(datos.minas, t.id, "todas"), rango);
        return (
          <section key={t.id} className="mt-3 border-y border-linea bg-panel first:mt-0 first:border-t-0">
            <Link href={`/titulos/${t.id}`} aria-label={`Título ${t.codigo}`} className={cn("flex items-center gap-3 px-4 py-3", BANDA_TITULO, BORDE_TITULO)}>
              <span className="min-w-0 flex-1">
                <EtiquetaTitulo codigo={t.codigo} />
                <span className="mt-1 block truncate text-sm text-tinta-suave">
                  {t.modalidad ?? "Modalidad por registrar"} · {todas.length} {todas.length === 1 ? "mina" : "minas"}
                </span>
              </span>
              <span className="shrink-0 text-right tabular-nums">
                <span className="block font-semibold">{fmtTon(m.produccion.tonCarbon)}</span>
                <span className="block text-sm text-tinta-suave">carbón, quincena</span>
              </span>
              <ChevronRight className="size-4 shrink-0 text-tinta-suave" aria-hidden />
            </Link>
            <ul className="divide-y divide-linea">
              {minas.map((mina) => {
                const porConfirmar = mina.nombre.includes("(por confirmar)");
                const nombre = mina.nombre.replace(" (por confirmar)", "");
                const e = ESTADOS_MINA[mina.estado];
                const personas = nominaActiva(datos.trabajadores.filter((x) => x.minaId === mina.id));
                return (
                  <li key={mina.id}>
                    <Link href={`/minas/${mina.id}`} className="ml-4 flex min-h-13 items-center gap-2 border-l-2 border-linea py-2 pr-4 pl-3">
                      <span className="min-w-0 flex-1 truncate text-[15px]">
                        <IconoMina className="mr-1.5 inline-block -translate-y-px align-middle" />
                        {nombre}
                        {porConfirmar && <span className="ml-1.5 rounded bg-stone-100 px-1.5 py-0.5 text-xs text-tinta-suave">por confirmar</span>}
                      </span>
                      <span className={cn("inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold", e.tono === "exito" ? "text-bien" : e.tono === "acopio" ? "text-aviso" : "text-tinta-suave")}>
                        <span className={cn("size-2 rounded-full", e.tono === "exito" ? "bg-bien" : e.tono === "acopio" ? "bg-aviso-punto" : "bg-stone-400")} aria-hidden />
                        {e.etiqueta}
                      </span>
                      <span className="w-14 shrink-0 text-right text-sm text-tinta-suave tabular-nums">{personas} pers.</span>
                      <ChevronRight className="size-4 shrink-0 text-tinta-suave" aria-hidden />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
