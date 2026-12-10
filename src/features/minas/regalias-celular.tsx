"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { AlertTriangle, Check, ChevronDown, ChevronLeft, ChevronRight, Download, FileText, Info, Loader2, Pencil, Share2, Upload, X } from "lucide-react";
import { useAviso } from "@/components/ui/toast";
import { RevisionBadge } from "@/components/revision";
import { ExportButtons } from "@/components/export-buttons";
import { FOCO } from "@/components/ui/fields";
import { useDatos } from "@/lib/datos/store";
import { useSesion } from "@/lib/datos/sesion";
import { nombreMes } from "@/lib/fechas";
import { fmtEntero, fmtPesos } from "@/lib/formato";
import { toneladas as toneladasDeCoches } from "@/lib/calculos";
import { TIPO_CARBON_EN_FRASE, precioBaseDe } from "@/lib/regalias";
import { puedeEditar } from "@/lib/permisos";
import { cn } from "@/lib/cn";
import { useCerrarDetalles } from "@/lib/use-cerrar-detalles";
import type { Mina, Regalia } from "@/lib/types";

const MAX_PDF_MB = 5;
const ORDINAL = ["1.er", "2.º", "3.er", "4.º"];
const may = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const Mes = (m: number) => may(nombreMes(m));
/** Toneladas con los decimales con que se calcula (para que la multiplicación cuadre a la vista). */
const tExactas = (t: number) => t.toLocaleString("es-CO", { maximumFractionDigits: 3 });
/** Pesos con centavos, solo donde se muestra la multiplicación. */
const pesosExactos = (v: number) => v.toLocaleString("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 2 });

type Estado = "declarado" | "listo" | "sinPdf" | "enCurso";

/** Lista de meses en texto: "septiembre y octubre", "julio, agosto y septiembre". */
function listaMeses(meses: number[]) {
  const n = meses.map((m) => nombreMes(m));
  return n.length <= 1 ? (n[0] ?? "") : `${n.slice(0, -1).join(", ")} y ${n.at(-1)}`;
}

/**
 * Regalías de la mina: resumen del año, qué falta para declarar, la tabla por trimestre
 * y el flujo de declarar (uno o varios meses a la vez), con deshacer.
 * En el computador (lg) la misma pantalla se abre a lo ancho: cuatro cifras, la barra de acción en una fila
 * y la tabla con Soporte, Revisión y Corregir. La tabla de siempre sigue en la página, oculta, para el Excel y el PDF.
 */
export function RegaliasCelular({
  mina,
  anios,
  anio,
  onAnio,
  onCorregir,
}: {
  mina: Mina;
  anios: number[];
  anio: number;
  onAnio: (a: number) => void;
  /** Solo para quien puede corregir: abre la corrección de ese mes (columna Corregir del computador). */
  onCorregir?: (r: Regalia) => void;
}) {
  const datos = useDatos();
  const { rol } = useSesion();
  const editor = puedeEditar(rol);
  const avisar = useAviso();
  const [hoyAnio, hoyMes] = [Number(datos.hoy.slice(0, 4)), Number(datos.hoy.slice(5, 7))];
  const titulo = datos.titulos.find((t) => t.id === mina.tituloId);

  const filas = datos.regalias.filter((r) => r.minaId === mina.id && r.anio === anio).sort((a, b) => a.mes - b.mes);
  const terminado = (r: Regalia) => r.anio < hoyAnio || (r.anio === hoyAnio && r.mes < hoyMes);
  const estadoDe = (r: Regalia): Estado =>
    r.estado === "DECLARADO" ? "declarado" : !terminado(r) ? "enCurso" : r.soporte ? "listo" : "sinPdf";
  // El mes en curso aparece aunque aún no tenga fila: así se ve que falta y por qué no se puede declarar.
  const mesesVistos = new Set(filas.map((r) => r.mes));
  const enCursoSinFila = anio === hoyAnio && !mesesVistos.has(hoyMes) ? hoyMes : null;

  const declaradas = filas.filter((r) => r.estado === "DECLARADO");
  const porDeclarar = filas.filter((r) => r.estado !== "DECLARADO" && terminado(r));
  const listos = porDeclarar.filter((r) => r.soporte);
  const sinPdf = porDeclarar.filter((r) => !r.soporte);
  const tDecl = declaradas.reduce((s, r) => s + r.toneladasDeclaradas, 0);
  const tPor = porDeclarar.reduce((s, r) => s + r.toneladasDeclaradas, 0);
  const tTotal = filas.reduce((s, r) => s + r.toneladasDeclaradas, 0);
  const precio = (t: number) => precioBaseDe(datos.preciosBase, anio, t, mina.tipoCarbon);
  // El último trimestre con precio publicado: el que sirve de referencia arriba.
  const ultimoConPrecio = [4, 3, 2, 1].find((t) => precio(t) !== null);
  const rango = (rs: Regalia[]) => (rs.length === 0 ? "" : rs.length === 1 ? nombreMes(rs[0].mes) : `${nombreMes(rs[0].mes).slice(0, 3)}. a ${nombreMes(rs.at(-1)!.mes).slice(0, 3)}.`);

  const [confirmar, setConfirmar] = useState<Regalia[] | null>(null);
  const [hecho, setHecho] = useState<Regalia[] | null>(null);
  const [ayuda, setAyuda] = useState(false);
  const [certificado, setCertificado] = useState(false);
  const menuCertificado = useRef<HTMLDetailsElement>(null);
  useCerrarDetalles(menuCertificado);
  const [abiertos, setAbiertos] = useState<Set<number>>(() => {
    // Abiertos: los trimestres con algo por declarar o en curso.
    const s = new Set<number>();
    for (const r of filas) if (r.estado !== "DECLARADO") s.add(Math.ceil(r.mes / 3));
    if (enCursoSinFila) s.add(Math.ceil(enCursoSinFila / 3));
    if (s.size === 0 && filas.length) s.add(Math.ceil(filas.at(-1)!.mes / 3));
    return s;
  });

  // El aviso de "declarado" con Deshacer dura 12 segundos, o hasta que la persona lo cierre.
  useEffect(() => {
    if (!hecho) return;
    const t = window.setTimeout(() => setHecho(null), 12_000);
    return () => window.clearTimeout(t);
  }, [hecho]);

  const entrada = useRef<HTMLInputElement>(null);
  const [subiendo, setSubiendo] = useState<Regalia | null>(null);
  const [archivoSubiendo, setArchivoSubiendo] = useState("");
  const [pdfPara, setPdfPara] = useState<Regalia | null>(null);
  // Error del archivo elegido, junto al botón (no en un aviso que se va): qué pasó y cómo seguir.
  const [errorPdf, setErrorPdf] = useState<string | null>(null);
  async function subir(archivo: File | undefined, r = pdfPara) {
    if (!archivo || !r) return;
    setErrorPdf(null);
    const esPdf = archivo.type === "application/pdf" || archivo.name.toLowerCase().endsWith(".pdf");
    const limpiar = () => {
      if (entrada.current) entrada.current.value = "";
    };
    if (!esPdf) {
      limpiar();
      return setErrorPdf(`«${archivo.name}» no es un PDF. Suba el soporte de ${nombreMes(r.mes)} en PDF, de hasta ${MAX_PDF_MB}\u00a0MB.`);
    }
    if (archivo.size > MAX_PDF_MB * 1024 * 1024) {
      limpiar();
      return setErrorPdf(`«${archivo.name}» pesa ${(archivo.size / 1024 / 1024).toLocaleString("es-CO", { maximumFractionDigits: 1 })} MB y el máximo es ${MAX_PDF_MB}\u00a0MB. Guárdelo más liviano o escanee en menor calidad.`);
    }
    const f = new FormData();
    f.set("archivo", archivo);
    setSubiendo(r);
    setArchivoSubiendo(archivo.name);
    const ok = await datos.subirSoporteRegalia(r.id, f, true);
    setSubiendo(null);
    if (entrada.current) entrada.current.value = "";
    if (ok) avisar(`PDF de ${nombreMes(r.mes)} guardado.`);
    else setErrorPdf(`No se pudo subir el PDF de ${nombreMes(r.mes)}. Revise la conexión e intente de nuevo.`);
  }
  const pedirPdf = (r: Regalia) => {
    setPdfPara(r);
    entrada.current?.click();
  };
  // Computador: el PDF también se puede soltar sobre la barra de acción.
  const [arrastrando, setArrastrando] = useState(false);
  const destinoArrastre = sinPdf[0] ?? (listos.length === 1 ? listos[0] : undefined);

  async function deshacer() {
    if (!hecho) return;
    const ok = await datos.cambiarEstadoRegalias(hecho.map((r) => r.id), "PENDIENTE");
    if (ok) {
      avisar(`${Mes(hecho[0].mes)}${hecho.length > 1 ? " y los demás" : ""} volvió a "por declarar".`);
      setHecho(null);
    }
  }

  const textoDeclarar = (rs: Regalia[]) =>
    rs.length === 1 ? `Declarar ${nombreMes(rs[0].mes)} · ${fmtEntero(rs[0].toneladasDeclaradas)} t` : `Declarar ${rs.length} meses listos · ${fmtEntero(rs.reduce((s, r) => s + r.toneladasDeclaradas, 0))} t`;

  return (
    <div className="-mx-4 sm:-mx-6 lg:mx-0 print:hidden">
      <input ref={entrada} type="file" accept="application/pdf,.pdf" className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => subir(e.target.files?.[0])} />

      <div className="flex items-center gap-2 px-4 pb-2.5 sm:px-6 lg:gap-4 lg:px-0 lg:pb-4">
        <div className="min-w-0 flex-1 lg:flex-none">
          <h2 className="font-display text-[22px] leading-7 font-bold">Regalías</h2>
          <p className="text-[13px] text-tinta-suave">
            <span className="font-semibold text-tinta">{mina.nombre}</span> · Título {titulo?.codigo} · carbón {TIPO_CARBON_EN_FRASE[mina.tipoCarbon]}
          </p>
        </div>
        {anios.length <= 1 ? (
          // Un solo año: es un dato, no un control (en el computador va como texto, sin caja).
          <span className="rounded border border-linea bg-panel px-3 py-2.5 font-bold tabular-nums lg:self-start lg:border-0 lg:bg-transparent lg:px-0 lg:py-0 lg:font-display lg:text-[22px] lg:leading-7">{anio}</span>
        ) : (
          <div role="group" aria-label="Año" className="flex items-center rounded border border-linea bg-panel">
            <button
              type="button"
              aria-label={`Año anterior${anios.includes(anio - 1) ? `, ${anio - 1}` : ", sin datos"}`}
              disabled={!anios.includes(anio - 1)}
              onClick={() => onAnio(anio - 1)}
              className={cn("grid h-11 w-10 place-items-center disabled:text-stone-400", FOCO)}
            >
              <ChevronLeft className="size-[18px]" aria-hidden />
            </button>
            <span className="px-0.5 font-bold tabular-nums">{anio}</span>
            <button
              type="button"
              aria-label={`Año siguiente${anios.includes(anio + 1) ? `, ${anio + 1}` : ", sin datos"}`}
              disabled={!anios.includes(anio + 1)}
              onClick={() => onAnio(anio + 1)}
              className={cn("grid h-11 w-10 place-items-center disabled:text-stone-400", FOCO)}
            >
              <ChevronRight className="size-[18px]" aria-hidden />
            </button>
          </div>
        )}
        {/* Computador: la ayuda y el certificado van arriba, junto al año. */}
        <div className="ml-auto hidden items-center gap-3 lg:flex">
          <button type="button" onClick={() => setAyuda(true)} className={cn("inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-marca-fuerte underline", FOCO)}>
            <Info className="size-4" aria-hidden /> ¿Cómo se calcula?
          </button>
          {/* Menú corto: Excel o PDF de una vez, sin pasar por la ventana del celular. */}
          <details ref={menuCertificado} className="group relative">
            <summary
              className={cn(
                "inline-flex h-10 cursor-pointer list-none items-center gap-1.5 rounded-lg border border-borde-campo bg-panel px-3 text-sm font-semibold hover:bg-stone-50 [&::-webkit-details-marker]:hidden",
                FOCO,
              )}
            >
              <Download className="size-4" aria-hidden /> Certificado {anio}
              <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden />
            </summary>
            <div className="absolute top-full right-0 z-20 mt-1.5 grid w-64 gap-2 rounded-lg border border-linea bg-panel p-3 shadow-lg">
              <p className="text-[13px] leading-5 text-tinta-suave">La tabla de regalías {anio}, mes por mes, con su estado y el precio base.</p>
              <div className="flex gap-2">
                <ExportButtons que={`las regalías de ${mina.nombre} ${anio}`} />
              </div>
            </div>
          </details>
        </div>
      </div>

      {/* Resumen del año */}
      <dl className="grid grid-cols-3 border-y border-linea bg-panel lg:grid-cols-4 lg:rounded-[10px] lg:border-x">
        <div className="px-3 py-2.5 lg:px-5 lg:py-3.5">
          <dt className="text-[13px] text-tinta-suave">Declarado</dt>
          <dd className="text-[17px] font-bold tabular-nums lg:text-2xl">{fmtEntero(tDecl)} t</dd>
          <dd className="text-xs text-tinta-suave lg:text-[13px]">{rango(declaradas) || "nada aún"}</dd>
        </div>
        <div className="border-l border-linea px-3 py-2.5 lg:px-5 lg:py-3.5">
          <dt className="text-[13px] text-tinta-suave">Por declarar</dt>
          <dd className={cn("text-[17px] font-bold tabular-nums lg:text-2xl", tPor > 0 && "text-amber-800")}>{fmtEntero(tPor)} t</dd>
          <dd className="text-xs text-tinta-suave lg:text-[13px]">{rango(porDeclarar) || "nada por declarar"}</dd>
        </div>
        <div className="border-l border-linea px-3 py-2.5 lg:px-5 lg:py-3.5">
          <dt className="flex items-center gap-0.5 text-[13px] whitespace-nowrap text-tinta-suave">
            Precio base
            <button type="button" onClick={() => setAyuda(true)} aria-label="Qué es el precio base" className={cn("-my-2 grid size-8 place-items-center", FOCO)}>
              <Info className="size-4" aria-hidden />
            </button>
          </dt>
          <dd className="text-[17px] font-bold tabular-nums lg:text-2xl">{ultimoConPrecio ? fmtPesos(precio(ultimoConPrecio)) : "—"}</dd>
          <dd className="text-xs text-tinta-suave lg:text-[13px]">
            {ultimoConPrecio ? (
              <>
                por t · {ORDINAL[ultimoConPrecio - 1]} trim.<span className="hidden lg:inline"> (el último publicado)</span>
              </>
            ) : (
              "pendiente UPME"
            )}
          </dd>
        </div>
        <div className="hidden border-l border-linea px-5 py-3.5 lg:block">
          <dt className="text-[13px] text-tinta-suave">Total {anio}</dt>
          <dd className="text-2xl font-bold tabular-nums">{fmtEntero(tTotal)} t</dd>
          <dd className="text-[13px] text-tinta-suave tabular-nums">
            {fmtEntero(tDecl)} declaradas{tPor > 0 && ` + ${fmtEntero(tPor)} por declarar`}
            {tTotal - tDecl - tPor > 0 && ` + ${fmtEntero(tTotal - tDecl - tPor)} en curso`}
          </dd>
        </div>
      </dl>

      {/* Qué falta para declarar */}
      {hecho ? (
        <div role="status" aria-live="polite" className="flex items-center gap-2 bg-riel py-1 pr-1 pl-4 text-stone-100 lg:mt-3.5 lg:rounded-[10px] lg:py-1.5 lg:pr-2">
          <Check className="size-[18px] shrink-0 text-emerald-400" aria-hidden />
          <p className="flex-1 py-2 text-sm leading-5">
            {hecho.length === 1 ? `${Mes(hecho[0].mes)} quedó declarado` : `${may(listaMeses(hecho.map((r) => r.mes)))} quedaron declarados`}:{" "}
            {fmtEntero(hecho.reduce((s, r) => s + r.toneladasDeclaradas, 0))} t.
          </p>
          <button type="button" onClick={deshacer} className="h-11 px-3 font-bold text-marca-claro">
            Deshacer
          </button>
          <button type="button" onClick={() => setHecho(null)} aria-label="Cerrar el aviso" className="grid size-11 place-items-center text-stone-400">
            <X className="size-4" aria-hidden />
          </button>
        </div>
      ) : (
        editor &&
        porDeclarar.length > 0 && (
          <div
            onDragOver={(e) => {
              if (!destinoArrastre || subiendo || !e.dataTransfer.types.includes("Files")) return;
              e.preventDefault();
              setArrastrando(true);
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setArrastrando(false);
            }}
            onDrop={(e) => {
              e.preventDefault();
              setArrastrando(false);
              if (!destinoArrastre || subiendo) return;
              setPdfPara(destinoArrastre);
              subir(e.dataTransfer.files[0], destinoArrastre);
            }}
            className={cn(
              "border-b border-linea bg-panel px-4 py-3 lg:mt-3.5 lg:flex lg:items-center lg:gap-3 lg:rounded-[10px] lg:border lg:px-4",
              arrastrando && "lg:border-2 lg:border-dashed lg:border-marca lg:bg-[#fbf6ea]",
            )}
          >
            {sinPdf.length > 0 && (
              <p id="regalias-falta" className={cn("mb-2.5 flex gap-2 text-sm leading-5 text-amber-800 lg:mb-0 lg:flex-1 lg:text-[15px]", errorPdf && "lg:hidden")}>
                <AlertTriangle className="mt-0.5 size-[18px] shrink-0" aria-hidden />
                <span>
                  {subiendo
                    ? `Subiendo ${archivoSubiendo} para ${nombreMes(subiendo.mes)}…`
                    : arrastrando
                    ? `Suelte el PDF de ${nombreMes(sinPdf[0].mes)} aquí.`
                    : listos.length > 0
                      ? `${may(listaMeses(listos.map((r) => r.mes)))} ${listos.length === 1 ? "tiene" : "tienen"} su PDF. A ${listaMeses(sinPdf.map((r) => r.mes))} le falta el PDF.`
                      : `Para declarar ${listaMeses(sinPdf.map((r) => r.mes))} falta subir el soporte en PDF.`}
                  {!arrastrando && !subiendo && <span className="hidden text-[13px] text-tinta-suave lg:block">Puede arrastrar el archivo hasta esta franja.</span>}
                </span>
              </p>
            )}
            {sinPdf.length === 0 && listos.length > 0 && !errorPdf && (
              <p className="hidden items-center gap-2 text-[15px] leading-5 text-tinta lg:flex lg:flex-1">
                <FileText className="size-[18px] shrink-0 text-marca-fuerte" aria-hidden />
                <span>
                  {listos.length === 1 ? (
                    <>
                      <strong>{Mes(listos[0].mes)}</strong> ya tiene su PDF ({listos[0].soporte}). Revise las cifras y declárelo.
                    </>
                  ) : (
                    <>
                      <strong>{may(listaMeses(listos.map((r) => r.mes)))}</strong> ya tienen su PDF. Revise las cifras y declárelos juntos.
                    </>
                  )}
                </span>
              </p>
            )}
            {errorPdf && (
              <p role="alert" className="mb-2.5 flex gap-2 rounded-md bg-rose-50 px-3 py-2 text-sm leading-5 text-rose-900 lg:order-first lg:mb-0 lg:flex-1">
                <AlertTriangle className="mt-0.5 size-[18px] shrink-0" aria-hidden />
                <span className="flex-1">{errorPdf}</span>
              </p>
            )}
            {sinPdf.length === 0 && listos.length === 1 && (
              <button
                type="button"
                onClick={() => pedirPdf(listos[0])}
                disabled={subiendo !== null}
                className={cn("hidden min-h-11 items-center gap-1.5 px-1 text-sm font-semibold text-marca-fuerte underline lg:inline-flex", FOCO)}
              >
                {subiendo ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Upload className="size-4" aria-hidden />}
                {subiendo ? "Subiendo…" : "Cambiar PDF"}
              </button>
            )}
            {listos.length > 0 ? (
              <button
                type="button"
                onClick={() => setConfirmar(listos)}
                className={cn("h-12 w-full rounded bg-marca font-bold text-riel hover:bg-marca-hover lg:order-last lg:h-11 lg:w-auto lg:rounded-lg lg:px-5", FOCO)}
              >
                {textoDeclarar(listos)}
              </button>
            ) : (
              <button type="button" disabled aria-describedby="regalias-falta" className="h-12 w-full rounded bg-stone-200 font-semibold text-stone-600 lg:order-last lg:h-11 lg:w-auto lg:rounded-lg lg:px-5">
                {textoDeclarar(sinPdf.slice(0, 1))}
              </button>
            )}
            {sinPdf.length > 0 && (
              <button
                type="button"
                onClick={() => pedirPdf(sinPdf[0])}
                disabled={subiendo !== null}
                className={cn("mt-2.5 flex h-12 w-full items-center justify-center gap-2 rounded border border-borde-campo bg-panel font-semibold lg:mt-0 lg:h-11 lg:w-auto lg:rounded-lg lg:px-4 lg:hover:bg-stone-50", FOCO)}
              >
                {subiendo ? <Loader2 className="size-[18px] animate-spin" aria-hidden /> : <Upload className="size-[18px]" aria-hidden />}
                {subiendo ? `Subiendo el PDF de ${nombreMes(subiendo.mes)}…` : errorPdf ? "Elegir otro archivo" : `Subir PDF de ${nombreMes(sinPdf[0].mes)}`}
              </button>
            )}
          </div>
        )
      )}

      {/* Meses por trimestre */}
      <div className="mt-0 bg-panel lg:mt-3.5 lg:overflow-hidden lg:rounded-[10px] lg:border lg:border-linea">
        <div className="grid grid-cols-[1fr_1.15fr_5rem] lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1.1fr)_minmax(0,1.3fr)_6.5rem_7rem_7rem] border-b border-linea bg-stone-100 py-2 pr-2.5 pl-9 text-[13px] font-semibold text-tinta-suave lg:bg-[#efe9dd] lg:pr-4 lg:pl-11">
          <span>Mes</span>
          <span>Estado</span>
          <span className="hidden lg:block">Soporte</span>
          <span className="hidden lg:block">Revisión</span>
          <span className="text-right">Toneladas</span>
          <span className="hidden text-right lg:block">
            <button
              type="button"
              onClick={() => setAbiertos((s) => (s.size >= 4 ? new Set() : new Set([1, 2, 3, 4])))}
              className={cn("font-semibold text-marca-fuerte underline", FOCO)}
            >
              {abiertos.size >= 4 ? "Cerrar todos" : "Abrir todos"}
            </button>
          </span>
        </div>
        {[1, 2, 3, 4].map((t) => {
          const meses = filas.filter((r) => Math.ceil(r.mes / 3) === t);
          const curso = enCursoSinFila && Math.ceil(enCursoSinFila / 3) === t ? enCursoSinFila : null;
          if (meses.length === 0 && !curso) return null;
          const abierto = abiertos.has(t);
          const p = precio(t);
          const nDecl = meses.filter((r) => r.estado === "DECLARADO").length;
          const nTerm = meses.filter((r) => terminado(r)).length;
          return (
            <section key={t} aria-label={`${ORDINAL[t - 1]} trimestre`}>
              <button
                type="button"
                aria-expanded={abierto}
                onClick={() =>
                  setAbiertos((s) => {
                    const n = new Set(s);
                    if (n.has(t)) n.delete(t);
                    else n.add(t);
                    return n;
                  })
                }
                className={cn(
                  "relative grid min-h-12 w-full grid-cols-[auto_1fr_auto] items-center gap-2 border-b border-linea bg-stone-100 py-1.5 pr-2.5 pl-2.5 text-left",
                  "lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1.1fr)_minmax(0,1.3fr)_6.5rem_7rem_7rem] lg:gap-0 lg:bg-[#f7f3ea] lg:pr-4 lg:pl-11 lg:hover:bg-[#f2ecdf]",
                  FOCO,
                )}
              >
                {abierto ? (
                  <ChevronDown className="size-[18px] text-marca-fuerte lg:absolute lg:left-4" aria-hidden />
                ) : (
                  <ChevronRight className="size-[18px] text-marca-fuerte lg:absolute lg:left-4" aria-hidden />
                )}
                <span className="leading-[18px] lg:contents">
                  <span className="lg:flex lg:flex-col">
                    <span className="block font-bold">{ORDINAL[t - 1]} trimestre</span>
                    <span className={cn("text-[13px]", p === null ? "font-semibold text-amber-800" : "text-tinta-suave")}>
                      Precio base {p === null ? "pendiente de la UPME" : `${fmtPesos(p)}/t`}
                    </span>
                  </span>
                  {/* Computador: cuántos meses quedaron declarados, sin tener que abrir el trimestre. */}
                  <span
                    className={cn(
                      "hidden text-sm font-semibold lg:block",
                      nTerm === 0 ? "text-tinta-suave" : nDecl === nTerm ? "text-emerald-800" : "text-amber-800",
                    )}
                  >
                    {nTerm === 0
                      ? "en curso"
                      : `${nDecl} de ${nTerm} ${nTerm === 1 ? "declarado" : "declarados"}`}
                    {nTerm > 0 && nTerm < meses.length + (curso ? 1 : 0) && <span className="font-normal text-tinta-suave"> · 1 en curso</span>}
                  </span>
                  <span className="hidden lg:block" />
                  <span className="hidden lg:block" />
                </span>
                <span className="text-right font-bold tabular-nums">{fmtEntero(meses.reduce((s, r) => s + r.toneladasDeclaradas, 0))}</span>
                <span className="hidden lg:block" />
              </button>
              {abierto && (
                <ul>
                  {meses.map((r) => (
                    <FilaMes
                      key={r.id}
                      r={r}
                      estado={estadoDe(r)}
                      editor={editor}
                      subiendo={subiendo?.id === r.id}
                      onSubir={() => pedirPdf(r)}
                      onCorregir={onCorregir && (() => onCorregir(r))}
                    />
                  ))}
                  {curso && (
                    <li className="grid grid-cols-[1fr_1.15fr_5rem] lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1.1fr)_minmax(0,1.3fr)_6.5rem_7rem_7rem] border-b border-linea py-2.5 pr-2.5 pl-9 text-[15px] lg:pr-4 lg:pl-11">
                      <span className="font-medium">{Mes(curso)}</span>
                      <span className="text-sm leading-[18px]">
                        <span className="font-semibold text-tinta-suave">En curso</span>
                        <br />
                        <span className="text-[13px] text-tinta-suave">mes sin terminar</span>
                      </span>
                      <span className="hidden text-tinta-suave lg:block">—</span>
                      <span className="hidden lg:block" />
                      <span className="text-right font-semibold">—</span>
                      <span className="hidden lg:block" />
                    </li>
                  )}
                </ul>
              )}
            </section>
          );
        })}
        <div className="flex items-baseline justify-between pt-3 pr-2.5 pb-1 pl-9 font-bold lg:pr-32 lg:pl-11">
          <span>Total {anio}</span>
          <span className="border-b-[3px] border-double border-tinta pb-0.5 tabular-nums">{fmtEntero(tTotal)}</span>
        </div>
        <p className="pr-2.5 pb-3 pl-9 text-[13px] text-tinta-suave tabular-nums lg:pl-11">
          {fmtEntero(tDecl)} declaradas{tPor > 0 && ` + ${fmtEntero(tPor)} por declarar`}
          {tTotal - tDecl - tPor > 0 && ` + ${fmtEntero(tTotal - tDecl - tPor)} en curso`}
        </p>
      </div>

      <div className="flex items-center gap-3 px-4 pt-3 pb-2 sm:px-6 lg:hidden">
        <button type="button" onClick={() => setAyuda(true)} className={cn("inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-marca-fuerte underline", FOCO)}>
          <Info className="size-4" aria-hidden /> ¿Cómo se calcula?
        </button>
        <span className="flex-1" />
        <button
          type="button"
          onClick={() => setCertificado(true)}
          className={cn("inline-flex h-11 items-center gap-1.5 rounded border border-borde-campo bg-panel px-3 text-sm font-semibold", FOCO)}
        >
          <Download className="size-4" aria-hidden /> Certificado {anio}
        </button>
      </div>

      {confirmar && (
        <ConfirmarDeclaracion
          meses={confirmar}
          mina={mina}
          tituloCodigo={titulo?.codigo ?? ""}
          precio={precio}
          onClose={() => setConfirmar(null)}
          onHecho={(rs) => {
            setConfirmar(null);
            setHecho(rs);
          }}
        />
      )}
      <Hoja abierta={ayuda} onClose={() => setAyuda(false)} titulo="Cómo se calcula la regalía" sub={`Carbón ${TIPO_CARBON_EN_FRASE[mina.tipoCarbon]} · título ${titulo?.codigo ?? ""}`}>
        <Ayuda filas={filas} precio={precio} tituloCodigo={titulo?.codigo ?? ""} />
      </Hoja>
      <Hoja abierta={certificado} onClose={() => setCertificado(false)} titulo={`Certificado de regalías ${anio}`} sub={`${mina.nombre} · ${rango(declaradas) ? `${rango(declaradas)} declarados` : "sin meses declarados"}`}>
        <div className="grid gap-3 px-4 pt-3 pb-5">
          <p className="text-sm text-tinta-suave">Se descarga la tabla de regalías de la mina, mes por mes, con su estado y el precio base.</p>
          <ExportButtons que={`las regalías de ${mina.nombre} ${anio}`} />
          <Compartir
            texto={`Regalías ${anio} de ${mina.nombre} (título ${titulo?.codigo ?? ""}): declarado ${fmtEntero(tDecl)} t${rango(declaradas) ? ` (${rango(declaradas)})` : ""}, por declarar ${fmtEntero(tPor)} t, total ${fmtEntero(tTotal)} t.`}
          />
        </div>
      </Hoja>
    </div>
  );
}

/** Compartir el resumen por WhatsApp o correo con la hoja de compartir del celular. Solo aparece donde existe. */
function Compartir({ texto }: { texto: string }) {
  const puede = useSyncExternalStore(
    () => () => undefined,
    () => "share" in navigator,
    () => false,
  );
  if (!puede) return null;
  return (
    <button
      type="button"
      onClick={() => navigator.share({ title: "Regalías", text: texto, url: location.href }).catch(() => undefined)}
      className={cn("inline-flex h-11 items-center justify-center gap-1.5 rounded border border-borde-campo bg-panel px-3 text-sm font-semibold", FOCO)}
    >
      <Share2 className="size-4" aria-hidden /> Compartir el resumen
    </button>
  );
}

function FilaMes({
  r,
  estado,
  editor,
  subiendo,
  onSubir,
  onCorregir,
}: {
  r: Regalia;
  estado: Estado;
  editor: boolean;
  subiendo: boolean;
  onSubir: () => void;
  onCorregir?: () => void;
}) {
  const pdf = (
    <a href={`/soportes/regalias/${r.id}`} download title={r.soporte} className="inline-flex min-h-7 items-center gap-1 text-[13px] text-marca-fuerte underline">
      <FileText className="size-3.5" aria-hidden /> Ver PDF
    </a>
  );
  // Computador: columna Soporte con el nombre del archivo, o el botón para subirlo.
  const soporte = r.soporte ? (
    <a href={`/soportes/regalias/${r.id}`} download title={`Descargar ${r.soporte}`} className={cn("inline-flex max-w-full items-center gap-1.5 text-sm text-marca-fuerte underline", FOCO)}>
      <FileText className="size-4 shrink-0" aria-hidden /> <span className="truncate">{r.soporte}</span>
    </a>
  ) : estado === "declarado" ? (
    <span className="text-[13px] text-tinta-suave">sin PDF en el sistema</span>
  ) : estado === "enCurso" ? (
    <span className="text-tinta-suave">—</span>
  ) : editor ? (
    <button type="button" onClick={onSubir} disabled={subiendo} className={cn("inline-flex items-center gap-1.5 text-sm font-semibold text-amber-800 underline", FOCO)}>
      {subiendo ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Upload className="size-4" aria-hidden />} {subiendo ? "Subiendo…" : "Subir PDF"}
    </button>
  ) : (
    <span className="text-sm text-tinta-suave">falta el PDF</span>
  );
  return (
    <li className="grid grid-cols-[1fr_1.15fr_5rem] lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1.1fr)_minmax(0,1.3fr)_6.5rem_7rem_7rem] border-b border-linea py-2.5 pr-2.5 pl-9 text-[15px] lg:items-center lg:py-2 lg:pr-4 lg:pl-11 lg:hover:bg-stone-50">
      <span className="font-medium">
        {Mes(r.mes)}
        {r.revision > 1 && (
          <span className="mt-1 block w-fit rounded-sm bg-amber-400 px-1.5 text-xs leading-5 font-semibold whitespace-nowrap text-riel lg:hidden">Revisión {r.revision}</span>
        )}
      </span>
      <span className="text-sm leading-[18px]">
        {estado === "declarado" ? (
          <>
            <span className="font-semibold text-emerald-800">Declarado</span>
            <br className="lg:hidden" />
            <span className="lg:hidden">{r.soporte && pdf}</span>
          </>
        ) : estado === "enCurso" ? (
          <>
            <span className="font-semibold text-tinta-suave">En curso</span>
            <br />
            <span className="text-[13px] text-tinta-suave">mes sin terminar</span>
          </>
        ) : (
          <>
            <span className="font-semibold text-amber-800">Por declarar</span>
            <br />
            {estado === "listo" ? (
              <span className="text-[13px] text-tinta-suave">PDF listo</span>
            ) : editor ? (
              <>
                <button type="button" onClick={onSubir} disabled={subiendo} className="inline-flex min-h-7 items-center gap-1 text-[13px] text-amber-800 underline lg:hidden">
                  <Upload className="size-3.5" aria-hidden /> {subiendo ? "Subiendo…" : "Subir PDF"}
                </button>
                <span className="hidden text-[13px] text-tinta-suave lg:inline">falta el PDF</span>
              </>
            ) : (
              <span className="text-[13px] text-tinta-suave">falta el PDF</span>
            )}
          </>
        )}
      </span>
      <span className="hidden min-w-0 lg:block">{soporte}</span>
      <span className="hidden text-sm lg:block">
        {estado === "enCurso" ? <span className="text-tinta-suave">—</span> : <RevisionBadge registro={r} titulo={`Regalías de ${nombreMes(r.mes)}`} />}
      </span>
      <span className="text-right font-semibold tabular-nums">{fmtEntero(r.toneladasDeclaradas)}</span>
      <span className="hidden text-right lg:block">
        {onCorregir && estado !== "enCurso" && (
          <button type="button" onClick={onCorregir} className={cn("inline-flex min-h-9 items-center gap-1 text-sm text-marca-fuerte underline", FOCO)}>
            <Pencil className="size-3.5" aria-hidden /> Corregir
          </button>
        )}
      </span>
    </li>
  );
}

/** Hoja que sube desde abajo, del alto de su contenido. */
function Hoja({ abierta, onClose, titulo, sub, children }: { abierta: boolean; onClose: () => void; titulo: string; sub: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (abierta && !d.open) d.showModal();
    if (!abierta && d.open) d.close();
  }, [abierta]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      aria-label={titulo}
      className="mx-0 mt-auto mb-0 max-h-[88dvh] w-full max-w-none overflow-y-auto overscroll-contain rounded-t-xl bg-panel p-0 pb-[env(safe-area-inset-bottom)] text-tinta shadow-xl backdrop:bg-black/50 lg:m-auto lg:max-h-[85dvh] lg:max-w-[34rem] lg:rounded-xl lg:pb-0"
    >
      <div className="flex items-start gap-2 border-b border-linea py-3 pr-2 pl-4">
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-lg font-bold">{titulo}</h2>
          <p className="text-[13px] text-tinta-suave">{sub}</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Cerrar" className={cn("grid size-11 place-items-center rounded-lg text-tinta-suave", FOCO)}>
          <X className="size-5" aria-hidden />
        </button>
      </div>
      {children}
    </dialog>
  );
}

function ConfirmarDeclaracion({
  meses,
  mina,
  tituloCodigo,
  precio,
  onClose,
  onHecho,
}: {
  meses: Regalia[];
  mina: Mina;
  tituloCodigo: string;
  precio: (t: number) => number | null;
  onClose: () => void;
  onHecho: (rs: Regalia[]) => void;
}) {
  const datos = useDatos();
  const [marcados, setMarcados] = useState<Set<string>>(() => new Set(meses.map((r) => r.id)));
  const [enviando, setEnviando] = useState(false);
  const [fallo, setFallo] = useState(false);
  const elegidos = meses.filter((r) => marcados.has(r.id));
  const toneladas = elegidos.reduce((s, r) => s + r.toneladasDeclaradas, 0);
  const uno = meses.length === 1 ? meses[0] : null;
  const sinPrecio = elegidos.some((r) => precio(Math.ceil(r.mes / 3)) === null);
  // Qué precio usa cada mes elegido: "Septiembre usa el precio del 3.er trimestre; octubre espera el del 4.º".
  const notaPrecio = elegidos
    .map((r, i) => {
      const t = Math.ceil(r.mes / 3);
      const mes = i === 0 ? Mes(r.mes) : nombreMes(r.mes);
      return `${mes} ${precio(t) === null ? "espera" : "usa"} el precio del ${ORDINAL[t - 1]} trimestre`;
    })
    .join("; ");
  const etiqueta = uno ? `Declarar ${nombreMes(uno.mes)} · ${fmtEntero(uno.toneladasDeclaradas)} t` : `Declarar ${elegidos.length} ${elegidos.length === 1 ? "mes" : "meses"}`;

  async function declarar() {
    setEnviando(true);
    setFallo(false);
    const ok = await datos.cambiarEstadoRegalias(elegidos.map((r) => r.id), "DECLARADO", true);
    setEnviando(false);
    if (ok) onHecho(elegidos);
    else setFallo(true);
  }

  const fila = (k: string, v: React.ReactNode, sub?: string) => (
    <div className="flex items-start gap-3 border-b border-stone-100 py-2.5">
      <span className="flex-1 text-[15px] text-tinta-suave">{k}</span>
      <span className="text-right font-semibold tabular-nums">
        {v}
        {sub && <span className="block text-[13px] font-normal text-tinta-suave">{sub}</span>}
      </span>
    </div>
  );

  return (
    <Hoja
      abierta
      onClose={enviando ? () => undefined : onClose}
      titulo={uno ? `¿Declarar ${nombreMes(uno.mes)}?` : "Declarar varios meses"}
      sub={uno ? "Revise antes de enviar. Si después hay un error, se corrige con una revisión nueva." : `${mina.nombre} · título ${tituloCodigo}. Marque los que va a declarar.`}
    >
      <div className="px-4 pt-1">
        {uno ? (
          <>
            {fila("Mina", `${mina.nombre} · ${tituloCodigo}`)}
            {fila("Toneladas", `${fmtEntero(uno.toneladasDeclaradas)} t`, `revisión ${uno.revision}`)}
            {(() => {
              // Para cotejar: lo registrado por turno ese mes, si ya está cargado en el celular.
              const mm = String(uno.mes).padStart(2, "0");
              if (`${uno.anio}-${mm}-01` < datos.cargadoDesde) return null;
              const del = datos.produccion.filter((p) => p.minaId === mina.id && p.fecha.startsWith(`${uno.anio}-${mm}`));
              if (del.length === 0) return null;
              const t = del.reduce((s, p) => s + toneladasDeCoches(p.cochesCarbon, p.capacidadCocheTon), 0);
              const dias = new Set(del.map((p) => p.fecha)).size;
              const dif = uno.toneladasDeclaradas - t;
              // Más del 2 % de diferencia se señala: con prisa nadie resta las dos cifras.
              const notable = t > 0 && Math.abs(dif) / t > 0.02;
              return (
                <>
                  {fila("Producción registrada", `${fmtEntero(t)} t`, `${dias} ${dias === 1 ? "día" : "días"} con registro por turno`)}
                  {notable && (
                    <details className="group border-b border-stone-100 py-2.5 text-sm">
                      <summary className={cn("flex min-h-8 cursor-pointer list-none items-center gap-2 font-semibold text-amber-800", FOCO)}>
                        <AlertTriangle className="size-4 shrink-0" aria-hidden />
                        <span className="flex-1">
                          {fmtEntero(Math.abs(dif))} t {dif < 0 ? "menos" : "más"} que la producción registrada
                        </span>
                        <span className="text-marca-fuerte underline">¿Por qué?</span>
                      </summary>
                      <p className="mt-1.5 leading-relaxed text-tinta-suave">
                        Las toneladas a declarar son las del formulario de regalías del mes. La producción registrada es la suma de los coches
                        contados en cada turno por la capacidad del coche. Pueden diferir por coches mal contados, turnos sin registrar o ajustes
                        de báscula. Si la diferencia no tiene explicación, revise el registro del mes antes de declarar.
                      </p>
                    </details>
                  )}
                </>
              );
            })()}
            {fila(
              "Soporte",
              <a href={`/soportes/regalias/${uno.id}`} download className="inline-flex items-center gap-1 text-marca-fuerte underline">
                <FileText className="size-3.5" aria-hidden />
                {uno.soporte}
              </a>,
            )}
            {(() => {
              const p = precio(Math.ceil(uno.mes / 3));
              return p === null
                ? fila("Valor en pesos", "se calcula después", `espera el precio base del ${ORDINAL[Math.ceil(uno.mes / 3) - 1]} trim.`)
                : fila("Base de liquidación", fmtPesos(uno.toneladasDeclaradas * p), `${tExactas(uno.toneladasDeclaradas)} t × ${pesosExactos(p)}`);
            })()}
          </>
        ) : (
          <>
            {meses.map((r) => (
              <label key={r.id} className="flex min-h-14 cursor-pointer items-center gap-3.5 border-b border-stone-100 py-1.5">
                <input
                  type="checkbox"
                  checked={marcados.has(r.id)}
                  disabled={enviando}
                  onChange={(e) =>
                    setMarcados((s) => {
                      const n = new Set(s);
                      if (e.target.checked) n.add(r.id);
                      else n.delete(r.id);
                      return n;
                    })
                  }
                  className="size-[22px] accent-[#c9a24a]"
                />
                <span className="flex-1 leading-5">
                  <span className="block font-semibold">{Mes(r.mes)}</span>
                  <span className="text-[13px] text-tinta-suave">PDF listo · revisión {r.revision}</span>
                </span>
                <span className="font-semibold tabular-nums">{fmtEntero(r.toneladasDeclaradas)} t</span>
              </label>
            ))}
            <div className="flex justify-between pt-3 font-bold">
              <span>
                Se {elegidos.length === 1 ? "declara 1 mes" : `declaran ${elegidos.length} meses`}
              </span>
              <span className="tabular-nums">{fmtEntero(toneladas)} t</span>
            </div>
          </>
        )}
        <p className="mt-3 flex gap-2 rounded bg-stone-100 px-3 py-2.5 text-sm leading-5">
          <Info className="mt-0.5 size-[18px] shrink-0 text-marca-fuerte" aria-hidden />
          <span>
            {sinPrecio
              ? `Queda declarado hoy. ${notaPrecio}: cuando la UPME lo publique, el valor aparece solo y no hay que volver a declarar.`
              : "Queda declarado hoy con el soporte en PDF. Si después hay un error, se corrige con una revisión nueva."}
          </span>
        </p>
        {fallo && (
          <p role="alert" className="mt-3 flex gap-2 rounded bg-rose-50 px-3 py-2.5 text-sm leading-5 text-rose-900">
            <AlertTriangle className="mt-0.5 size-[18px] shrink-0" aria-hidden />
            <span>
              No se pudo declarar {uno ? nombreMes(uno.mes) : "los meses"}. No se envió nada y lo que eligió sigue aquí: revise la conexión y vuelva a
              intentarlo.
            </span>
          </p>
        )}
      </div>
      <div className="grid grid-cols-[1fr_2fr] gap-2.5 px-4 pt-4 pb-5">
        <button type="button" onClick={onClose} disabled={enviando} className={cn("h-12 rounded border border-borde-campo font-semibold disabled:opacity-50", FOCO)}>
          Cancelar
        </button>
        <button
          type="button"
          onClick={declarar}
          disabled={enviando || elegidos.length === 0}
          aria-busy={enviando || undefined}
          className={cn("flex h-12 items-center justify-center gap-2 rounded bg-marca px-2 font-bold text-riel disabled:opacity-70", FOCO)}
        >
          {enviando && <Loader2 className="size-[18px] animate-spin" aria-hidden />}
          {enviando ? `Enviando ${uno ? nombreMes(uno.mes) : "meses"}…` : fallo ? "Intentar de nuevo" : etiqueta}
        </button>
      </div>
    </Hoja>
  );
}

function Ayuda({ filas, precio, tituloCodigo }: { filas: Regalia[]; precio: (t: number) => number | null; tituloCodigo: string }) {
  // Ejemplo con el último mes declarado que tenga precio base publicado.
  const ejemplo = [...filas].reverse().find((r) => r.estado === "DECLARADO" && precio(Math.ceil(r.mes / 3)) !== null);
  const p = ejemplo ? precio(Math.ceil(ejemplo.mes / 3)) : null;
  return (
    <div className="px-4 pt-1 pb-6 text-[15px] leading-[22px]">
      <p className="mt-2.5 mb-1.5">La regalía de cada mes es:</p>
      <p className="rounded bg-stone-100 px-3 py-2.5 text-center font-semibold">toneladas × precio base × % del título</p>
      {ejemplo && p !== null && (
        <>
          <p className="mt-3.5 mb-1.5 font-semibold">Ejemplo con {nombreMes(ejemplo.mes)}</p>
          <dl className="text-[15px] tabular-nums">
            <div className="flex justify-between border-b border-stone-100 py-1.5">
              <dt>Toneladas declaradas</dt>
              <dd>{tExactas(ejemplo.toneladasDeclaradas)} t</dd>
            </div>
            <div className="flex justify-between border-b border-stone-100 py-1.5">
              <dt>× precio base {ORDINAL[Math.ceil(ejemplo.mes / 3) - 1]} trim.</dt>
              <dd>{pesosExactos(p)}</dd>
            </div>
            <div className="flex justify-between border-b border-stone-100 py-1.5 font-semibold">
              <dt>= base de liquidación</dt>
              <dd className="font-bold">{fmtPesos(ejemplo.toneladasDeclaradas * p)}</dd>
            </div>
            <div className="flex justify-between py-1.5">
              <dt>× porcentaje del título {tituloCodigo}</dt>
              <dd className="text-tinta-suave">lo fija el contrato</dd>
            </div>
          </dl>
        </>
      )}
      <p className="mt-2 text-[13px] text-tinta-suave">Se declara mes a mes; el pago se liquida por trimestre, con el precio base de ese trimestre.</p>
      <p className="mt-3.5 mb-1 font-semibold">Qué significa cada estado</p>
      <p>
        <strong className="text-emerald-800">Declarado</strong>: ya se envió; si el PDF se subió aquí, queda en Soporte (los meses de antes pueden no tenerlo). <strong className="text-amber-800">Por declarar</strong>: el mes
        terminó y falta declararlo. <strong className="text-tinta-suave">En curso</strong>: el mes no ha terminado.
      </p>
      <p className="mt-2.5">
        <strong>Precio base</strong>: lo publica la UPME cada trimestre, en pesos por tonelada, según el tipo de carbón.
      </p>
    </div>
  );
}
