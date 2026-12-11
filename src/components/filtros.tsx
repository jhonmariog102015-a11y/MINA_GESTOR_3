"use client";

import { useEffect, useState } from "react";
import { ChevronDown, SlidersHorizontal } from "lucide-react";
import { Field, FOCO, Select } from "@/components/ui/fields";
import { Button } from "@/components/ui/button";
import { Hoja } from "@/components/ui/hoja";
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
        "flex flex-wrap items-start gap-3 rounded-xl border border-linea bg-panel p-4 max-sm:-mx-4 max-sm:rounded-none max-sm:border-x-0 max-sm:py-1 lg:items-center lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0",
        className,
      )}
    >
      {children}
      {descargas && <div className="flex flex-wrap items-center gap-2 lg:ml-auto print:hidden">{descargas}</div>}
    </div>
  );
}

/** "1 al 10 dic", o lo que abarca el período. */
function textoRango(valor: Periodo, hoy: string) {
  if (valor === "todo") return "desde el primer registro";
  const r = rangoDePeriodo(valor, hoy);
  const [d1, d2] = [fechaCorta(r.desde), fechaCorta(r.hasta)];
  const mismoMes = r.desde.slice(0, 7) === r.hasta.slice(0, 7);
  return mismoMes ? `${Number(r.desde.slice(8))} al ${d2}` : `${d1} al ${d2}`;
}

function useHistorico(valor: Periodo) {
  const { hoy, cargadoDesde, cargarHistorico, cargandoHistorico } = useDatos();
  // Un período que empieza antes de lo cargado al entrar trae el histórico del servidor.
  const faltaHistorico = rangoDePeriodo(valor, hoy).desde < cargadoDesde;
  useEffect(() => {
    if (faltaHistorico) void cargarHistorico();
  }, [faltaHistorico, cargarHistorico]);
  return cargandoHistorico;
}

/** Botones de período en una cuadrícula de dos columnas (dentro de la hoja de filtros del celular). */
function BotonesPeriodo({ valor, onChange }: { valor: Periodo; onChange: (p: Periodo) => void }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">Período</legend>
      <div className="grid grid-cols-2 gap-2">
        {PERIODOS.map((p) => (
          <button
            key={p.valor}
            type="button"
            aria-pressed={valor === p.valor}
            onClick={() => onChange(p.valor)}
            className={cn(
              "h-12 rounded-lg border px-2 text-sm font-semibold",
              FOCO,
              valor === p.valor ? "border-tinta bg-tinta text-white" : "border-stone-300 bg-panel text-tinta",
            )}
          >
            {p.etiqueta}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/** Celular: una línea que dice qué se está viendo; al tocarla sube la hoja para cambiarlo. */
export function LineaFiltro({ resumen, onAbrir, className }: { resumen: string; onAbrir: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onAbrir}
      aria-haspopup="dialog"
      className={cn("flex min-h-12 w-full items-center gap-2.5 text-left sm:hidden", FOCO, className)}
    >
      <SlidersHorizontal className="size-4 shrink-0 text-tinta-suave" aria-hidden />
      <span className="min-w-0 flex-1 truncate text-[15px] font-semibold">{resumen}</span>
      <span className="flex shrink-0 items-center gap-1 text-sm font-semibold text-marca-fuerte">
        Cambiar <ChevronDown className="size-4" aria-hidden />
      </span>
    </button>
  );
}

/** Hoja de filtros del celular: período y, si se pasan, otros campos. Se aplica con el botón de abajo. */
function HojaFiltros({
  abierta,
  onClose,
  sub,
  periodo,
  onAplicar,
  children,
}: {
  abierta: boolean;
  onClose: () => void;
  sub: string;
  periodo: Periodo;
  onAplicar: (p: Periodo) => void;
  children?: React.ReactNode;
}) {
  const [borrador, setBorrador] = useState(periodo);
  const etiqueta = PERIODOS.find((p) => p.valor === borrador)?.etiqueta ?? "";
  return (
    <Hoja abierta={abierta} onClose={onClose} titulo="Qué quiere ver" sub={sub}>
      <div className="grid gap-4 px-4 pt-4 pb-5">
        <BotonesPeriodo valor={borrador} onChange={setBorrador} />
        {children}
        <div className="mt-1 grid grid-cols-[auto_1fr] gap-2">
          <Button variante="secundario" className="h-12 px-5" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            className="h-12"
            onClick={() => {
              onAplicar(borrador);
              onClose();
            }}
          >
            Ver {etiqueta.toLowerCase()}
          </Button>
        </div>
      </div>
    </Hoja>
  );
}

export function SelectorPeriodo({
  valor,
  onChange,
  detalle,
  sub = "Se aplica a esta pestaña y a sus exportaciones",
  className,
  extra,
}: {
  valor: Periodo;
  onChange: (p: Periodo) => void;
  /** Lo que se suma a la línea del celular, p. ej. "todos los tipos". Por defecto, las fechas. */
  detalle?: string;
  sub?: string;
  className?: string;
  /** Otros campos para la hoja del celular (se aplican al cambiarlos). */
  extra?: React.ReactNode;
}) {
  const { hoy } = useDatos();
  const r = rangoDePeriodo(valor, hoy);
  const cargandoHistorico = useHistorico(valor);
  const [abierta, setAbierta] = useState(false);
  const etiqueta = PERIODOS.find((p) => p.valor === valor)?.etiqueta ?? "";
  return (
    <>
      <LineaFiltro
        className={className}
        resumen={cargandoHistorico ? "Cargando el histórico…" : `${etiqueta} · ${detalle ?? textoRango(valor, hoy)}`}
        onAbrir={() => setAbierta(true)}
      />
      {abierta && (
        <HojaFiltros abierta onClose={() => setAbierta(false)} sub={sub} periodo={valor} onAplicar={onChange}>
          {extra}
        </HojaFiltros>
      )}
      <SelectPeriodo valor={valor} onChange={onChange} rango={r} cargando={cargandoHistorico} />
    </>
  );
}

function SelectPeriodo({
  valor,
  onChange,
  rango: r,
  cargando: cargandoHistorico,
}: {
  valor: Periodo;
  onChange: (p: Periodo) => void;
  rango: { desde: string; hasta: string };
  cargando: boolean;
}) {
  return (
    <div className="hidden flex-col gap-1 sm:flex lg:flex-row lg:items-center lg:gap-2.5">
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
  const cargandoHistorico = useHistorico(periodo);
  // En el celular los filtros se pliegan en una sola línea que dice qué se está viendo.
  const [abierta, setAbierta] = useState(false);
  const resumen = [
    PERIODOS.find((p) => p.valor === periodo)?.etiqueta,
    minaId !== "todas"
      ? datos.minas.find((m) => m.id === minaId)?.nombre
      : tituloId !== "todos"
        ? `Título ${datos.titulos.find((t) => t.id === tituloId)?.codigo}`
        : textoRango(periodo, datos.hoy),
  ].join(" · ");
  return (
    <div>
      <LineaFiltro resumen={cargandoHistorico ? "Cargando el histórico…" : resumen} onAbrir={() => setAbierta(true)} className="-my-2" />
      {abierta && (
        <HojaTablero
          onClose={() => setAbierta(false)}
          periodo={periodo}
          tituloId={tituloId}
          minaId={minaId}
          onAplicar={(p, t, m) => {
            onPeriodo(p);
            onTitulo(t);
            onMina(m);
          }}
        />
      )}
      <div className="hidden gap-3 sm:flex sm:flex-row sm:items-start lg:items-center">
        <SelectPeriodo valor={periodo} onChange={onPeriodo} rango={rangoDePeriodo(periodo, datos.hoy)} cargando={cargandoHistorico} />
        <SelectTituloMina
          tituloId={tituloId}
          minaId={minaId}
          onTitulo={(t) => {
            onTitulo(t);
            onMina("todas");
          }}
          onMina={onMina}
        />
      </div>
    </div>
  );
}

function SelectTituloMina({
  tituloId,
  minaId,
  onTitulo,
  onMina,
  conEtiquetas,
}: {
  tituloId: string;
  minaId: string;
  onTitulo: (t: string) => void;
  onMina: (m: string) => void;
  conEtiquetas?: boolean;
}) {
  const datos = useDatos();
  const minas = datos.minas.filter((m) => tituloId === "todos" || m.tituloId === tituloId);
  const titulo = (id?: string) => (
    <Select id={id} aria-label={conEtiquetas ? undefined : "Título minero"} value={tituloId} onChange={(e) => onTitulo(e.target.value)} className="h-12 sm:h-auto sm:w-44">
      <option value="todos">Todos los títulos</option>
      {datos.titulos.map((t) => (
        <option key={t.id} value={t.id}>
          Título {t.codigo}
        </option>
      ))}
    </Select>
  );
  const mina = (id?: string) => (
    <Select id={id} aria-label={conEtiquetas ? undefined : "Mina"} value={minaId} onChange={(e) => onMina(e.target.value)} className="h-12 sm:h-auto sm:w-56">
      <option value="todas">Todas las minas</option>
      {minas.map((m) => (
        <option key={m.id} value={m.id}>
          {m.nombre}
        </option>
      ))}
    </Select>
  );
  if (!conEtiquetas) {
    return (
      <>
        {titulo()}
        {mina()}
      </>
    );
  }
  return (
    <>
      <Field etiqueta="Título">{(id) => titulo(id)}</Field>
      <Field etiqueta="Mina">{(id) => mina(id)}</Field>
    </>
  );
}

function HojaTablero({
  onClose,
  periodo,
  tituloId,
  minaId,
  onAplicar,
}: {
  onClose: () => void;
  periodo: Periodo;
  tituloId: string;
  minaId: string;
  onAplicar: (p: Periodo, t: string, m: string) => void;
}) {
  const [t, setT] = useState(tituloId);
  const [m, setM] = useState(minaId);
  return (
    <HojaFiltros abierta onClose={onClose} sub="Se aplica al tablero y a sus exportaciones" periodo={periodo} onAplicar={(p) => onAplicar(p, t, m)}>
      <SelectTituloMina
        conEtiquetas
        tituloId={t}
        minaId={m}
        onTitulo={(v) => {
          setT(v);
          setM("todas");
        }}
        onMina={setM}
      />
    </HojaFiltros>
  );
}
