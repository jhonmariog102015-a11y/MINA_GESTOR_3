"use client";

import { useEffect, useState } from "react";
import { ChevronDown, SlidersHorizontal } from "lucide-react";
import { Select } from "@/components/ui/fields";
import { useDatos } from "@/lib/datos/store";
import { useParametro } from "@/lib/use-parametro";
import { PERIODOS, VALORES_PERIODO, fechaCorta, rangoDePeriodo, type Periodo } from "@/lib/fechas";
import { cn } from "@/lib/cn";

/** Período elegido, guardado en la dirección (`?periodo=`). Por defecto, la quincena actual. */
export function usePeriodo(): [Periodo, (p: Periodo) => void] {
  return useParametro<Periodo>("periodo", "quincena", VALORES_PERIODO);
}

/** Título y mina del filtro, guardados en la dirección. Un id que ya no existe vuelve a "todos". */
export function useFiltroTituloMina() {
  const { titulos, minas } = useDatos();
  const [tituloCrudo, setTituloId] = useParametro<string>("titulo", "todos");
  const [minaCrudo, setMinaId] = useParametro<string>("mina", "todas");
  const tituloId = titulos.some((t) => t.id === tituloCrudo) ? tituloCrudo : "todos";
  const mina = minas.find((m) => m.id === minaCrudo && (tituloId === "todos" || m.tituloId === tituloId));
  return { tituloId, minaId: mina ? mina.id : "todas", setTituloId, setMinaId };
}

/**
 * La fila de filtros de una pantalla, con las descargas. En el computador es una fila sin tarjeta bajo el título:
 * las listas a la izquierda y Excel y PDF siempre a la derecha. En el celular sigue en su tarjeta.
 */
export function BarraFiltros({ children, descargas, className }: { children?: React.ReactNode; descargas?: React.ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-start gap-3 rounded-xl border border-linea bg-panel p-4 max-sm:-mx-4 max-sm:rounded-none max-sm:border-x-0 lg:items-center lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0",
        className,
      )}
    >
      {children}
      {descargas && <div className="flex flex-wrap items-center gap-2 lg:ml-auto print:hidden">{descargas}</div>}
    </div>
  );
}

export function SelectorPeriodo({ valor, onChange }: { valor: Periodo; onChange: (p: Periodo) => void }) {
  const { hoy, cargadoDesde, cargarHistorico, cargandoHistorico } = useDatos();
  const r = rangoDePeriodo(valor, hoy);
  // Un período que empieza antes de lo cargado al entrar trae el histórico del servidor.
  const faltaHistorico = r.desde < cargadoDesde;
  useEffect(() => {
    if (faltaHistorico) void cargarHistorico();
  }, [faltaHistorico, cargarHistorico]);
  return (
    <div className="flex flex-col gap-1 lg:flex-row lg:items-center lg:gap-2.5">
      <Select aria-label="Período" value={valor} onChange={(e) => onChange(e.target.value as Periodo)} className="sm:w-48">
        {PERIODOS.map((p) => (
          <option key={p.valor} value={p.valor}>
            {p.etiqueta}
          </option>
        ))}
      </Select>
      <span className="text-xs text-tinta-suave tabular-nums lg:text-[13px]">
        {cargandoHistorico
          ? "Cargando el histórico…"
          : valor === "todo"
            ? "Desde el primer registro"
            : `${fechaCorta(r.desde)} – ${fechaCorta(r.hasta)}`}
      </span>
    </div>
  );
}

export function FiltrosTablero({
  periodo,
  tituloId,
  minaId,
  onPeriodo,
  onTitulo,
  onMina,
}: {
  periodo: Periodo;
  tituloId: string;
  minaId: string;
  onPeriodo: (p: Periodo) => void;
  onTitulo: (t: string) => void;
  onMina: (m: string) => void;
}) {
  const datos = useDatos();
  const minas = datos.minas.filter((m) => tituloId === "todos" || m.tituloId === tituloId);
  // En el celular los filtros se pliegan en una sola línea que dice qué se está viendo.
  const [abierto, setAbierto] = useState(false);
  const resumen = [
    PERIODOS.find((p) => p.valor === periodo)?.etiqueta,
    minaId !== "todas"
      ? datos.minas.find((m) => m.id === minaId)?.nombre
      : tituloId !== "todos"
        ? `Título ${datos.titulos.find((t) => t.id === tituloId)?.codigo}`
        : `${datos.minas.length} minas`,
  ].join(" · ");
  return (
    <div>
      <button
        type="button"
        onClick={() => setAbierto((a) => !a)}
        aria-expanded={abierto}
        className="-my-2 flex min-h-11 w-full items-center gap-2 py-2 text-left text-sm font-medium sm:hidden"
      >
        <SlidersHorizontal className="size-4 shrink-0 text-tinta-suave" aria-hidden />
        <span className="min-w-0 flex-1 truncate">{resumen}</span>
        <span className="text-xs text-tinta-suave">{abierto ? "Cerrar" : "Cambiar"}</span>
        <ChevronDown className={cn("size-4 shrink-0 text-tinta-suave transition-transform", abierto && "rotate-180")} aria-hidden />
      </button>
      <div className={cn("flex-col gap-3 sm:flex sm:flex-row sm:items-start lg:items-center", abierto ? "mt-3 flex" : "hidden")}>
        <SelectorPeriodo valor={periodo} onChange={onPeriodo} />
        <Select
          aria-label="Título minero"
          value={tituloId}
          onChange={(e) => {
            onTitulo(e.target.value);
            onMina("todas");
          }}
          className="sm:w-44"
        >
          <option value="todos">Todos los títulos</option>
          {datos.titulos.map((t) => (
            <option key={t.id} value={t.id}>
              Título {t.codigo}
            </option>
          ))}
        </Select>
        <Select aria-label="Mina" value={minaId} onChange={(e) => onMina(e.target.value)} className="sm:w-56">
          <option value="todas">Todas las minas</option>
          {minas.map((m) => (
            <option key={m.id} value={m.id}>
              {m.nombre}
            </option>
          ))}
        </Select>
      </div>
    </div>
  );
}
