"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Bell, ChevronDown, Info, X } from "lucide-react";
import { useDatos } from "@/lib/datos/store";
import { diaHabilAnterior, minasSinRegistro } from "@/lib/calculos";
import { diaSemana, fechaLarga, horaEnColombia } from "@/lib/fechas";
import { FOCO } from "@/components/ui/fields";
import { NombreMina } from "@/components/nombre-mina";
import { cn } from "@/lib/cn";
import { useSesion } from "@/lib/datos/sesion";
import { puedeRegistrar } from "@/lib/permisos";
import type { Mina } from "@/lib/types";

/** Cuántas filas se ven antes de "Ver más" en el grupo de hoy. */
const VISIBLES = 4;

/**
 * Desde esta hora (Colombia) el registro de hoy ya cuenta en la campana: los turnos del día ya cerraron.
 * Antes, las minas sin registro de hoy se listan en la hoja pero no suman, para que la campana no amanezca llena.
 */
export const HORA_CIERRE_REGISTRO = 18;
const CIERRE_TEXTO = "6:00 p. m.";

export type Falta = { mina: Mina; anterior: boolean; hoy: boolean };
type Tono = "rojo" | "ambar" | "neutro";

/**
 * Minas que no han registrado producción: el último día hábil (ya debió quedar) y hoy (aún pueden).
 * Los domingos no se espera registro. Es lo que antes ocupaba una tarjeta grande en el tablero.
 * `enAviso` es lo que suma la campana: el día anterior siempre, y hoy solo desde la hora de cierre.
 */
export function usePendientesRegistro() {
  const datos = useDatos();
  const anterior = diaHabilAnterior(datos.hoy);
  const sinAnterior = new Set(minasSinRegistro(datos.minas, datos.produccion, anterior).map((m) => m.id));
  const sinHoy = new Set(diaSemana(datos.hoy) === 0 ? [] : minasSinRegistro(datos.minas, datos.produccion, datos.hoy).map((m) => m.id));
  const faltas: Falta[] = datos.minas
    .filter((m) => sinAnterior.has(m.id) || sinHoy.has(m.id))
    .map((m) => ({ mina: m, anterior: sinAnterior.has(m.id), hoy: sinHoy.has(m.id) }));
  const hoyCuenta = horaEnColombia(datos.actualizadoEn) >= HORA_CIERRE_REGISTRO;
  const enAviso = faltas.filter((f) => f.anterior || hoyCuenta).length;
  return { faltas, anterior, hoy: datos.hoy, atrasadas: faltas.filter((f) => f.anterior).length, hoyCuenta, enAviso };
}

/** "lun 7": el día anterior en corto, para las filas. */
function diaCorto(fecha: string) {
  const dias = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
  return `${dias[diaSemana(fecha)]} ${Number(fecha.slice(8, 10))}`;
}

export function textoFalta(f: Falta, anterior: string, hoyCuenta: boolean) {
  if (f.anterior && f.hoy) return `Falta ${diaCorto(anterior)} y hoy`;
  if (f.anterior) return `Falta ${diaCorto(anterior)}`;
  return hoyCuenta ? "Sin registro de hoy" : "Sin registro aún";
}

/** Dirección del registro de producción para una mina, en una fecha, dentro de la cola del aviso. */
function hrefRegistro(minaId: string, fecha: string, cola: string[], sinProduccion = false, losDos = false) {
  const q = new URLSearchParams({ tipo: "produccion", mina: minaId, fecha });
  if (cola.length > 1) q.set("cola", cola.join(","));
  if (sinProduccion) q.set("sin", "1");
  // Sin producción los dos días: al terminar el primero, el segundo abre con el mismo motivo.
  if (losDos) q.set("dos", "1");
  return `/registro?${q.toString()}`;
}

/** Campana de la barra superior: cuántas minas no han registrado producción, con la lista al tocarla. */
export function CampanaRegistro() {
  const { faltas, anterior, hoy, atrasadas, hoyCuenta, enAviso: n } = usePendientesRegistro();
  const [abierta, setAbierta] = useState(false);
  const etiqueta =
    n === 0
      ? faltas.length
        ? `Avisos: ninguna mina atrasada; ${faltas.length === 1 ? "1 aún no registra" : `${faltas.length} aún no registran`} hoy`
        : "Avisos: todas las minas tienen su registro"
      : `Avisos: ${n === 1 ? "1 mina" : `${n} minas`} sin registro${atrasadas ? `, ${atrasadas === 1 ? "1 lleva" : `${atrasadas} llevan`} desde el ${fechaLarga(anterior)}` : ""}`;

  return (
    <>
      <button
        type="button"
        onClick={() => setAbierta(true)}
        aria-haspopup="dialog"
        aria-label={etiqueta}
        className={cn("group relative grid size-11 place-items-center rounded-lg text-stone-100 hover:bg-white/10 lg:order-last", abierta && "bg-white/10", FOCO)}
      >
        {/* Computador: al pasar el ratón o con el foco del teclado, qué cuenta el número (sin abrir el panel). */}
        {!abierta && (
          <span
            aria-hidden
            className="pointer-events-none absolute top-full right-0 z-30 mt-2 hidden rounded-lg bg-panel px-3 py-2 text-left text-[13px] leading-5 whitespace-nowrap text-tinta shadow-lg ring-1 ring-black/10 lg:group-hover:block lg:group-focus-visible:block"
          >
            {n === 0 ? (
              faltas.length ? `Ninguna mina atrasada · ${faltas.length} aún sin registro de hoy` : "Todas las minas tienen su registro"
            ) : (
              <>
                <strong>{n === 1 ? "1 mina" : `${n} minas`} sin registro</strong>
                {atrasadas > 0 && <span className="text-error"> · {atrasadas === 1 ? "1 lleva" : `${atrasadas} llevan`} desde el {diaCorto(anterior)}</span>}
              </>
            )}
          </span>
        )}
        <Bell className="size-[21px]" aria-hidden />
        {n > 0 && (
          <span
            aria-hidden
            className={cn(
              "absolute top-1 right-0.5 min-w-[18px] rounded-full px-1 text-center text-[11px] leading-[18px] font-bold tabular-nums",
              atrasadas ? "bg-error text-white" : "bg-marca text-riel",
            )}
          >
            {n}
          </span>
        )}
      </button>
      <HojaAvisos abierta={abierta} onClose={() => setAbierta(false)} faltas={faltas} anterior={anterior} hoy={hoy} hoyCuenta={hoyCuenta} />
    </>
  );
}

function HojaAvisos({
  abierta,
  onClose,
  faltas,
  anterior,
  hoy,
  hoyCuenta,
}: {
  abierta: boolean;
  onClose: () => void;
  faltas: Falta[];
  anterior: string;
  hoy: string;
  hoyCuenta: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [todas, setTodas] = useState(false);
  const [porQue, setPorQue] = useState(false);
  const { actualizadoEn } = useDatos();
  // Quien solo consulta ve la lista, pero no los botones de registrar: entra a la mina para ver su producción.
  const registra = puedeRegistrar(useSesion().rol);
  // Cuántas minas quedan bajo el borde de la lista: se avisa para que nadie crea que la lista terminó.
  const lista = useRef<HTMLDivElement>(null);
  const [debajo, setDebajo] = useState(0);
  const medir = () => {
    const l = lista.current;
    if (!l) return;
    const borde = l.getBoundingClientRect().bottom;
    setDebajo([...l.querySelectorAll("li")].filter((li) => li.offsetParent !== null && li.getBoundingClientRect().bottom > borde + 4).length);
  };
  useEffect(() => {
    if (!abierta || porQue) return;
    const t = window.setTimeout(medir, 0);
    // También cuando una fila se abre (el selector de día) o cambia la lista.
    const obs = new MutationObserver(() => window.setTimeout(medir, 0));
    if (lista.current) obs.observe(lista.current, { childList: true, subtree: true });
    return () => {
      window.clearTimeout(t);
      obs.disconnect();
    };
  }, [abierta, porQue, todas]);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (abierta && !d.open) d.showModal();
    if (!abierta && d.open) d.close();
  }, [abierta]);

  const dosDias = faltas.filter((f) => f.anterior && f.hoy);
  const soloAnterior = faltas.filter((f) => f.anterior && !f.hoy);
  const soloHoy = faltas.filter((f) => !f.anterior && f.hoy);
  // Cola: primero las más atrasadas. Cada mina abre en su día más viejo sin registro.
  const cola = [...dosDias, ...soloAnterior, ...soloHoy];
  const fechaDe = (f: Falta) => (f.anterior ? anterior : hoy);
  // Un registro por día que falta: la mina que debe el día anterior y hoy entra dos veces (primero el día más viejo).
  const colaIds = cola.flatMap((f) => (f.anterior && f.hoy ? [`${f.mina.id}@${anterior}`, `${f.mina.id}@${hoy}`] : [`${f.mina.id}@${fechaDe(f)}`]));
  const hora = new Date(actualizadoEn).toLocaleTimeString("es-CO", { hour: "numeric", minute: "2-digit", timeZone: "America/Bogota" });

  const grupo = (titulo: string, tono: Tono, lista: Falta[], limitar = false, nota?: string) => {
    if (lista.length === 0) return null;
    // En el computador caben todas: las que en el celular esperan a "Ver más" solo se ocultan en pantallas chicas.
    const oculta = (k: number) => limitar && !todas && k >= VISIBLES;
    return (
      <section aria-label={`${titulo}: ${lista.length}`}>
        <h3 className={cn("bg-stone-100 px-4 py-2 text-[13px] font-bold", COLOR_TEXTO[tono])}>
          {titulo} · {lista.length}
          {nota && <span className="block font-normal text-tinta-suave">{nota}</span>}
        </h3>
        <ul>
          {lista.map((f, k) => (
            <FilaMina key={f.mina.id} className={oculta(k) ? "max-lg:hidden" : undefined} f={f} tono={tono} texto={textoFalta(f, anterior, hoyCuenta)} anterior={anterior} hoy={hoy} cola={colaIds} onIr={onClose} fecha={fechaDe(f)} soloVer={!registra} />
          ))}
        </ul>
        {limitar && !todas && lista.length > VISIBLES && (
          <button
            type="button"
            onClick={() => setTodas(true)}
            className={cn("flex min-h-11 w-full items-center justify-center gap-1.5 text-sm font-semibold text-marca-fuerte lg:hidden", FOCO)}
          >
            Ver {lista.length - VISIBLES} más <ChevronDown className="size-4" aria-hidden />
          </button>
        )}
      </section>
    );
  };

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      aria-labelledby="avisos-titulo"
      className={cn(
        "mx-0 mt-auto mb-0 flex max-h-[88dvh] w-full max-w-none flex-col overflow-hidden rounded-t-xl bg-panel p-0 pb-[env(safe-area-inset-bottom)] text-tinta shadow-xl backdrop:bg-black/50 open:flex sm:m-auto sm:max-w-lg sm:rounded-xl [&:not([open])]:hidden",
        // Computador: panel anclado bajo la campana, sin oscurecer la página (se cierra con clic afuera o Esc).
        "panel-anclado lg:fixed lg:inset-auto lg:top-[calc(3.5rem+env(safe-area-inset-top)+0.5rem)] lg:right-6 lg:m-0 lg:max-h-[calc(100dvh-5rem)] lg:w-[34rem] lg:max-w-[calc(100vw-3rem)] lg:rounded-xl lg:pb-0 lg:shadow-[0_18px_48px_rgb(0_0_0/0.28),0_0_0_1px_rgb(0_0_0/0.06)] lg:backdrop:bg-transparent",
      )}
    >
      <div className="flex items-start gap-2 border-b border-linea py-3 pr-2 pl-4">
        <div className="min-w-0 flex-1">
          <h2 id="avisos-titulo" className="font-display text-lg font-bold">
            {porQue ? "¿Por qué aparece este aviso?" : "Minas sin registro"}
          </h2>
          <p className="text-[13px] text-tinta-suave">{porQue ? "Registro de producción por turno" : `Conteo de las ${hora} · día hábil anterior y hoy`}</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Cerrar" className={cn("grid size-11 place-items-center rounded-lg text-tinta-suave hover:bg-stone-100", FOCO)}>
          <X className="size-5" aria-hidden />
        </button>
      </div>

      {porQue ? (
        <div className="grid gap-3 px-4 pt-3 pb-6 text-[15px] leading-relaxed">
          <p>
            Cada mina debe registrar su producción <strong>por turno, todos los días</strong>. La campana cuenta las minas a las que les falta el
            registro del día hábil anterior y, desde las {CIERRE_TEXTO}, cuando ya cerraron los turnos, también las que no registraron hoy.
          </p>
          <p>
            <strong className="text-error">Rojo</strong>: le falta el día anterior. <strong className="text-aviso">Ámbar</strong>: le
            falta hoy y ya pasó la hora de cierre. Antes de las {CIERRE_TEXTO}, las de hoy aparecen en la lista en gris, sin sumar en la campana.
          </p>
          <p>
            Los domingos no se espera registro. Si una mina no trabajó, use <strong>Sin producción</strong> en su fila y elija el motivo (Paro, Falla, Inundación u Otro):
            cuenta como registrada y sale del aviso.
          </p>
          <button
            type="button"
            onClick={() => setPorQue(false)}
            className={cn("mt-1 h-11 rounded-lg border border-borde-campo text-[15px] font-semibold", FOCO)}
          >
            Volver a la lista
          </button>
        </div>
      ) : faltas.length === 0 ? (
        <div className="flex flex-col items-center gap-2 px-6 pt-6 pb-8 text-center">
          <p className="font-semibold">Ninguna. Todas las minas activas tienen el registro de hoy y del {fechaLarga(anterior)}.</p>
          <p className="text-[13px] text-tinta-suave">Cuando a una mina le falte el registro, la campana mostrará cuántas son.</p>
        </div>
      ) : (
        <>
          <div ref={lista} onScroll={medir} className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain">
            {grupo(`Faltan ${fechaCortaLarga(anterior)} y hoy`, "rojo", dosDias)}
            {grupo(`Falta ${fechaCortaLarga(anterior)}`, "rojo", soloAnterior)}
            {hoyCuenta
              ? grupo("Solo hoy", "ambar", soloHoy, true)
              : grupo("Hoy, aún a tiempo", "neutro", soloHoy, true, `No suman en la campana hasta las ${CIERRE_TEXTO}`)}
          </div>
          {debajo > 0 && (
            <p aria-hidden className="pointer-events-none border-t border-linea bg-stone-50 py-1.5 text-center text-[13px] font-semibold text-tinta-suave shadow-[0_-6px_12px_rgb(0_0_0/0.06)]">
              Desplace para ver {debajo === 1 ? "1 más" : `${debajo} más`}
            </p>
          )}
          <div className="border-t border-linea bg-panel px-4 pt-3 pb-4">
            {registra ? (
              <Link
                href={hrefRegistro(cola[0].mina.id, fechaDe(cola[0]), colaIds)}
                onClick={onClose}
                className={cn("flex h-12 items-center justify-center rounded-lg bg-marca font-bold text-riel hover:bg-marca-hover", FOCO)}
              >
                {colaIds.length === 1
                  ? "Registrar esta mina"
                  : colaIds.length > cola.length
                    ? `Registrar los ${colaIds.length} días que faltan, uno tras otro`
                    : `Registrar las ${cola.length}, una tras otra`}
              </Link>
            ) : (
              <p className="rounded-lg bg-stone-100 px-3 py-2.5 text-center text-[13px] text-tinta-suave">
                Su usuario es de consulta: el registro lo hace el encargado de cada mina o la administración.
              </p>
            )}
            <button
              type="button"
              onClick={() => setPorQue(true)}
              className={cn("mt-1 flex min-h-11 w-full items-center justify-center gap-1.5 text-sm font-semibold text-marca-fuerte underline", FOCO)}
            >
              <Info className="size-4" aria-hidden /> ¿Por qué aparece este aviso?
            </button>
          </div>
        </>
      )}
    </dialog>
  );
}

const COLOR_TEXTO: Record<Tono, string> = { rojo: "text-error", ambar: "text-aviso", neutro: "text-tinta-suave" };

/** "el lunes 7" para los encabezados de grupo. */
function fechaCortaLarga(fecha: string) {
  const dias = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
  return `el ${dias[diaSemana(fecha)]} ${Number(fecha.slice(8, 10))}`;
}

function FilaMina({
  className,
  f,
  tono,
  texto,
  anterior,
  hoy,
  cola,
  fecha,
  onIr,
  soloVer = false,
}: {
  className?: string;
  soloVer?: boolean;
  f: Falta;
  tono: Tono;
  texto: string;
  anterior: string;
  hoy: string;
  cola: string[];
  fecha: string;
  onIr: () => void;
}) {
  const [eligiendoDia, setEligiendoDia] = useState(false);
  const dosDias = f.anterior && f.hoy;
  const enlace = cn("inline-flex h-10 items-center rounded-lg px-3 text-sm font-semibold lg:h-9", FOCO);
  return (
    <li className={cn("border-b border-stone-100", className)}>
      <div className="flex items-center gap-1 py-1.5 pr-2 pl-4 lg:py-1 lg:pr-4">
        <span className="min-w-0 flex-1 leading-5 lg:leading-[18px]">
          <NombreMina nombre={f.mina.nombre} icono className="line-clamp-2 font-semibold break-words" />
          <span className={cn("inline-flex items-center gap-1.5 text-[13px] font-semibold", COLOR_TEXTO[tono])}>
            <span aria-hidden className={cn("size-2 rounded-full", tono === "rojo" ? "bg-error" : tono === "ambar" ? "bg-aviso-punto" : "bg-stone-400")} />
            {texto}
          </span>
        </span>
        {soloVer ? (
          <Link href={`/minas/${f.mina.id}?pestana=produccion`} onClick={onIr} className={cn(enlace, "text-marca-fuerte hover:bg-stone-100")}>
            Ver mina ›
          </Link>
        ) : dosDias ? (
          <button
            type="button"
            aria-expanded={eligiendoDia}
            onClick={() => setEligiendoDia((v) => !v)}
            className={cn(enlace, "text-marca-fuerte hover:bg-stone-100 lg:border lg:border-borde-campo lg:text-tinta", eligiendoDia && "bg-stone-100")}
          >
            Sin producción
          </button>
        ) : (
          <Link href={hrefRegistro(f.mina.id, fecha, cola, true)} onClick={onIr} className={cn(enlace, "text-marca-fuerte hover:bg-stone-100 lg:border lg:border-borde-campo lg:text-tinta")}>
            Sin producción
          </Link>
        )}
        {!soloVer && (
          <Link href={hrefRegistro(f.mina.id, fecha, cola)} onClick={onIr} className={cn(enlace, "border border-borde-campo hover:bg-stone-50")}>
            Registrar
          </Link>
        )}
      </div>
      {dosDias && eligiendoDia && (
        <div role="group" aria-label={`${f.mina.nombre}: ¿qué día no hubo producción?`} className="mx-4 mb-3 rounded-lg bg-stone-100 p-2">
          <p className="px-2 pt-1 pb-2 text-[13px] font-semibold text-tinta-suave">¿Qué día no hubo producción? Después elija el motivo.</p>
          <div className="grid gap-1">
            <Link href={hrefRegistro(f.mina.id, anterior, cola, true, true)} onClick={onIr} className={cn("flex min-h-11 flex-col justify-center rounded-md bg-panel px-3 py-1.5 leading-5", FOCO)}>
              Los dos días ({diaCorto(anterior)} y hoy)
              <span className="text-[13px] text-tinta-suave">Elija el motivo una vez: el segundo día lo trae listo.</span>
            </Link>
            <Link href={hrefRegistro(f.mina.id, anterior, cola, true)} onClick={onIr} className={cn("flex min-h-11 items-center rounded-md bg-panel px-3", FOCO)}>
              Solo {fechaCortaLarga(anterior)}
            </Link>
            <Link href={hrefRegistro(f.mina.id, hoy, cola, true)} onClick={onIr} className={cn("flex min-h-11 items-center rounded-md bg-panel px-3", FOCO)}>
              Solo hoy
            </Link>
            <button
              type="button"
              onClick={() => setEligiendoDia(false)}
              className={cn("min-h-11 justify-self-end rounded-md px-3 text-sm font-semibold text-marca-fuerte underline", FOCO)}
            >
              Cancelar
            </button>
          </div>
        </div>
      )}
    </li>
  );
}
