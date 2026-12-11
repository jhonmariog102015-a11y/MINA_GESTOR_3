"use client";

import { useRef, useState } from "react";
import { FechaEscrita } from "@/components/ui/fecha-escrita";
import { useCerrarDetalles } from "@/lib/use-cerrar-detalles";
import { Check, ChevronDown, Pencil, Plus, Search, StickyNote } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/fields";
import { TableWrap, Td, Th } from "@/components/ui/table";
import { useAviso } from "@/components/ui/toast";
import { ExportButtons, ExportarCelular } from "@/components/export-buttons";
import { SoloSi } from "@/components/layout/page-header";
import { useDatos } from "@/lib/datos/store";
import { useSesion } from "@/lib/datos/sesion";
import { ETIQUETA_ESTADO, ORDEN_ESTADOS, conteoPorEstado, nominaActiva, personalEfectivo } from "@/lib/calculos";
import { fechaCorta } from "@/lib/fechas";
import { puedeEditar, puedeVerObservacionesTrabajador } from "@/lib/permisos";
import { cn } from "@/lib/cn";
import type { EstadoTrabajador, Mina, Trabajador } from "@/lib/types";

const COLOR_ESTADO: Record<EstadoTrabajador, string> = {
  BAJO_TIERRA: "bg-carbon",
  SUPERFICIE: "border-2 border-carbon bg-panel",
  INCAPACITADO: "bg-error",
  REUBICADO: "bg-stone-500",
  RETIRADO: "bg-stone-300",
};

export function TabPersonal({ mina }: { mina: Mina }) {
  const { rol } = useSesion();
  const datos = useDatos();
  const avisar = useAviso();
  const gente = datos.trabajadores.filter((t) => t.minaId === mina.id);
  const [filtro, setFiltro] = useState<EstadoTrabajador | "TODOS">("TODOS");
  const [busqueda, setBusqueda] = useState("");
  const [nuevo, setNuevo] = useState(false);
  const [anotando, setAnotando] = useState<Trabajador | null>(null);
  const editor = puedeEditar(rol);
  // Las observaciones (pueden tener datos de salud) solo las ve la administración.
  const verObs = puedeVerObservacionesTrabajador(rol);

  const conteo = conteoPorEstado(gente);
  const q = busqueda.trim().toLowerCase();
  const visibles = gente
    .filter((t) => filtro === "TODOS" || t.estado === filtro)
    .filter((t) => !q || t.nombre.toLowerCase().includes(q) || t.cedula.includes(q) || (verObs && t.observaciones?.toLowerCase().includes(q)))
    .sort((a, b) => a.nombre.localeCompare(b.nombre));

  const [ficha, setFicha] = useState<Trabajador | null>(null);
  // Un cambio de un clic se puede deshacer desde el aviso (vuelve a guardar el estado anterior).
  async function cambiarEstado(t: Trabajador, estado: EstadoTrabajador) {
    const antes = t.estado;
    if (await datos.cambiarEstadoTrabajador(t.id, estado)) {
      avisar(`${t.nombre} quedó ${ETIQUETA_ESTADO[estado].toLowerCase()}.`, "info", {
        etiqueta: "Deshacer",
        alHacer: () => void datos.cambiarEstadoTrabajador(t.id, antes),
      });
    }
  }
  // Sin ninguna observación escrita, la columna no ocupa la tabla: la nota se abre desde la fila.
  const hayObs = gente.some((t) => t.observaciones);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5 max-sm:gap-3">
      <Card className="p-4 sm:p-5 max-sm:border-t-0">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-sm text-tinta-suave max-sm:hidden">
            Personal efectivo:{" "}
            <span className="text-lg font-semibold text-tinta tabular-nums">{personalEfectivo(gente)}</span> bajo tierra de{" "}
            <span className="font-semibold text-tinta tabular-nums">{nominaActiva(gente)}</span> en nómina activa
          </p>
          <p className="text-[15px] sm:hidden">
            <strong className="font-display text-xl tabular-nums">{personalEfectivo(gente)}</strong> bajo tierra de{" "}
            <strong className="tabular-nums">{nominaActiva(gente)}</strong> en nómina activa
          </p>
        </div>
        <p className="mt-1 text-[13px] text-tinta-suave max-sm:hidden">
          Solo «Bajo tierra» cuenta para el rendimiento por hombre. «Reubicado» sigue en la nómina pero en otra labor,
          por ejemplo por recomendación médica; «Retirado» ya no está en la nómina activa.
        </p>
        <div className="mt-4 flex flex-wrap gap-2 max-sm:mt-2" role="group" aria-label="Filtrar por estado">
          <Chip activo={filtro === "TODOS"} onClick={() => setFiltro("TODOS")} etiqueta="Todos" cantidad={gente.length} />
          {ORDEN_ESTADOS.map((e) => (
            <Chip
              key={e}
              activo={filtro === e}
              onClick={() => setFiltro(e)}
              etiqueta={ETIQUETA_ESTADO[e]}
              cantidad={conteo[e]}
              color={COLOR_ESTADO[e]}
            />
          ))}
        </div>
      </Card>

      {/* Celular: buscar y agregar en una fila, y una fila por trabajador con su estado. */}
      <div className="-mx-4 border-y border-linea bg-panel sm:hidden">
        <div className="flex items-center gap-2 border-b border-linea py-2 pr-2 pl-4">
          <Search className="size-4 shrink-0 text-tinta-suave" aria-hidden />
          <input
            type="search"
            aria-label={verObs ? "Buscar trabajador por nombre, cédula u observaciones" : "Buscar trabajador por nombre o cédula"}
            placeholder="Buscar trabajador"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            className="h-11 min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-tinta-suave"
          />
          <SoloSi permitido={puedeEditar}>
            <Button onClick={() => setNuevo(true)} className="h-11 shrink-0">
              <Plus className="size-4" aria-hidden /> Agregar
            </Button>
          </SoloSi>
        </div>
        <ul className="divide-y divide-linea">
          {visibles.map((t) => (
            <li key={t.id} className="flex items-center gap-2 px-4 py-2">
              <button type="button" onClick={() => setFicha(t)} className="min-w-0 flex-1 text-left" aria-label={`Ficha de ${t.nombre}`}>
                <span className="block truncate font-semibold">{t.nombre}</span>
                <span className="block truncate text-sm text-tinta-suave tabular-nums">
                  C.C. {t.cedula} · ver ficha
                </span>
              </button>
              {editor ? (
                <span className="relative shrink-0">
                  <span className={cn("pointer-events-none absolute top-1/2 left-3 size-2 -translate-y-1/2 rounded-full", COLOR_ESTADO[t.estado])} aria-hidden />
                  <select
                    aria-label={`Estado de ${t.nombre}`}
                    value={t.estado}
                    onChange={(e) => void cambiarEstado(t, e.target.value as EstadoTrabajador)}
                    className="h-10 appearance-none rounded-full border border-stone-300 bg-panel pr-8 pl-7 text-sm font-semibold"
                  >
                    {ORDEN_ESTADOS.map((e) => (
                      <option key={e} value={e}>
                        {ETIQUETA_ESTADO[e]}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-tinta-suave" aria-hidden />
                </span>
              ) : (
                <span className="inline-flex shrink-0 items-center gap-2 text-sm font-semibold">
                  <span className={cn("size-2 rounded-full", COLOR_ESTADO[t.estado])} aria-hidden />
                  {ETIQUETA_ESTADO[t.estado]}
                </span>
              )}
            </li>
          ))}
          {visibles.length === 0 && <li className="px-4 py-10 text-center text-sm text-tinta-suave">Nadie coincide con la búsqueda.</li>}
        </ul>
      </div>

      <Card className="max-sm:hidden">
        <CardHeader
          titulo="Trabajadores"
          descripcion={verObs ? "Busque por nombre, cédula u observaciones" : "Busque por nombre o cédula"}
          accion={
            <div className="flex flex-wrap gap-2">
              <ExportButtons que="la lista de personal" />
              <SoloSi permitido={puedeEditar}>
                <Button tamano="sm" onClick={() => setNuevo(true)}>
                  <Plus className="size-4" aria-hidden /> Agregar
                </Button>
              </SoloSi>
            </div>
          }
        />
        <div className="border-b border-linea p-3 sm:px-5">
          <div className="relative max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-tinta-suave" aria-hidden />
            <Input
              type="search"
              aria-label={verObs ? "Buscar trabajador por nombre, cédula u observaciones" : "Buscar trabajador por nombre o cédula"}
              placeholder={verObs ? "Nombre, cédula u observación" : "Nombre o cédula"}
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="pl-9"
            />
          </div>
        </div>
        <TableWrap titulo="Trabajadores de la mina" className="lg:max-h-none lg:overflow-visible">
          <thead>
            <tr>
              <Th>Nombre</Th>
              <Th className="hidden sm:table-cell">Cédula</Th>
              <Th>Estado</Th>
              <Th className="hidden md:table-cell">Ingreso</Th>
              {verObs && hayObs && <Th className="hidden lg:table-cell">Observaciones</Th>}
              {verObs && <Th className={cn(hayObs && "lg:hidden")}><span className="sr-only">Observaciones</span></Th>}
            </tr>
          </thead>
          <tbody>
            {visibles.map((t) => (
              <tr key={t.id} className="hover:bg-stone-50">
                <th scope="row" className="border-b border-linea px-3 py-2 text-left font-medium">
                  {t.nombre}
                  {/* En el celular la cédula va debajo del nombre para que el estado quepa completo. */}
                  <span className="block font-mono text-xs font-normal text-tinta-suave sm:hidden">C.C. {t.cedula}</span>
                  {/* En pantallas angostas la observación va debajo del nombre. */}
                  {verObs && t.observaciones && (
                    <span className="block max-w-64 text-xs font-normal whitespace-pre-line text-tinta-suave lg:hidden">{t.observaciones}</span>
                  )}
                </th>
                <Td className="hidden font-mono text-xs sm:table-cell">{t.cedula}</Td>
                <Td className="w-0">
                  {editor && <MenuEstado trabajador={t} onCambiar={(e) => void cambiarEstado(t, e)} />}
                  {editor ? (
                    <Select
                      aria-label={`Estado de ${t.nombre}`}
                      value={t.estado}
                      onChange={(e) => void cambiarEstado(t, e.target.value as EstadoTrabajador)}
                      className="h-9 w-40 min-w-40 pl-2.5 lg:hidden"
                    >
                      {ORDEN_ESTADOS.map((e) => (
                        <option key={e} value={e}>
                          {ETIQUETA_ESTADO[e]}
                        </option>
                      ))}
                    </Select>
                  ) : (
                    <span className="inline-flex items-center gap-2">
                      <span className={cn("size-2 rounded-full", COLOR_ESTADO[t.estado])} aria-hidden />
                      {ETIQUETA_ESTADO[t.estado]}
                    </span>
                  )}
                </Td>
                <Td className="hidden text-tinta-suave md:table-cell">{fechaCorta(t.fechaIngreso)} {t.fechaIngreso.slice(0, 4)}</Td>
                {verObs && hayObs && (
                  <Td className="hidden min-w-48 lg:table-cell">
                    <span className="flex items-start justify-between gap-2">
                      <span className={cn("whitespace-pre-line", !t.observaciones && "text-tinta-suave")}>{t.observaciones ?? "—"}</span>
                      <BotonObservaciones trabajador={t} onClick={() => setAnotando(t)} />
                    </span>
                  </Td>
                )}
                {verObs && (
                  <Td className={cn("w-0", hayObs && "lg:hidden")}>
                    <BotonObservaciones trabajador={t} onClick={() => setAnotando(t)} />
                  </Td>
                )}
              </tr>
            ))}
            {visibles.length === 0 && (
              <tr>
                <td colSpan={verObs ? 6 : 4} className="px-3 py-10 text-center text-tinta-suave">
                  Nadie coincide con la búsqueda.
                </td>
              </tr>
            )}
          </tbody>
        </TableWrap>
      </Card>

      {nuevo && <NuevoTrabajadorDialog mina={mina} onClose={() => setNuevo(false)} />}
      {anotando && <ObservacionesDialog key={anotando.id} trabajador={anotando} onClose={() => setAnotando(null)} />}
      {ficha && (
        <FichaTrabajador
          key={ficha.id}
          trabajador={ficha}
          mina={mina}
          editor={editor}
          verObs={verObs}
          onEstado={cambiarEstado}
          onClose={() => setFicha(null)}
        />
      )}
      <ExportarCelular que="la lista de personal" className="mt-0" />
    </div>
  );
}

function BotonObservaciones({ trabajador, onClick }: { trabajador: Trabajador; onClick: () => void }) {
  const tiene = Boolean(trabajador.observaciones);
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={tiene ? `Ver o cambiar la nota de ${trabajador.nombre}` : `Agregar una nota a ${trabajador.nombre}`}
      className="inline-flex h-8 min-w-8 shrink-0 items-center justify-center gap-1 rounded-lg text-sm whitespace-nowrap text-marca-fuerte hover:bg-stone-100 lg:px-2 lg:underline print:hidden"
    >
      {tiene ? <StickyNote className="size-3.5 fill-marca-suave" aria-hidden /> : <Pencil className="size-3.5" aria-hidden />}
      <span className="hidden lg:inline" aria-hidden>
        {tiene ? "Ver nota" : "Agregar nota"}
      </span>
    </button>
  );
}

/**
 * En computador el estado se ve como ficha y se cambia desde un menú: una lista desplegable en cada fila
 * pesa más que los nombres, y la rueda del ratón podía cambiarla sin querer.
 */
function MenuEstado({ trabajador: t, onCambiar }: { trabajador: Trabajador; onCambiar: (e: EstadoTrabajador) => void }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const [abierto, setAbierto] = useState(false);
  useCerrarDetalles(ref);
  return (
    <details ref={ref} className="relative hidden lg:block" onToggle={(e) => setAbierto(e.currentTarget.open)}>
      <summary
        aria-label={`Estado de ${t.nombre}: ${ETIQUETA_ESTADO[t.estado]}. Cambiar`}
        className="inline-flex h-8 cursor-pointer list-none items-center gap-2 rounded-full border border-linea bg-panel px-3 text-sm hover:border-borde-campo [&::-webkit-details-marker]:hidden"
      >
        <span className={cn("size-2 rounded-full", COLOR_ESTADO[t.estado])} aria-hidden />
        {ETIQUETA_ESTADO[t.estado]}
        <ChevronDown className="size-3.5 text-tinta-suave" aria-hidden />
      </summary>
      {abierto && (
        <ul className="absolute left-0 z-30 mt-1 w-48 rounded-xl border border-linea bg-panel p-1 shadow-lg" role="menu">
          {ORDEN_ESTADOS.map((e) => (
            <li key={e} role="none">
              <button
                type="button"
                role="menuitemradio"
                aria-checked={e === t.estado}
                onClick={() => {
                  if (ref.current) ref.current.open = false;
                  if (e !== t.estado) onCambiar(e);
                }}
                className={cn("flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-stone-50", e === t.estado && "font-semibold")}
              >
                <span className={cn("size-2 rounded-full", COLOR_ESTADO[e])} aria-hidden />
                {ETIQUETA_ESTADO[e]}
                {e === t.estado && <Check className="ml-auto size-4 text-marca-fuerte" aria-hidden />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </details>
  );
}

function ObservacionesDialog({ trabajador, onClose }: { trabajador: Trabajador; onClose: () => void }) {
  const datos = useDatos();
  const avisar = useAviso();
  const [texto, setTexto] = useState(trabajador.observaciones ?? "");
  const [guardando, setGuardando] = useState(false);
  const sinCambios = texto.trim() === (trabajador.observaciones ?? "");

  async function guardar() {
    setGuardando(true);
    const ok = await datos.editarObservacionesTrabajador(trabajador.id, texto.trim());
    setGuardando(false);
    if (ok) {
      avisar(`Observaciones de ${trabajador.nombre} guardadas.`);
      onClose();
    }
  }

  return (
    <Dialog
      abierto
      onClose={onClose}
      titulo="Observaciones del trabajador"
      descripcion={`${trabajador.nombre} · C.C. ${trabajador.cedula}`}
      pie={
        <>
          <Button variante="secundario" onClick={onClose}>Cancelar</Button>
          <Button disabled={sinCambios || guardando} onClick={guardar}>
            {guardando ? "Guardando…" : "Guardar"}
          </Button>
        </>
      }
    >
      <Field etiqueta="Observaciones" ayuda="Restricciones médicas, dotación, permisos, etc. Déjelo vacío para borrarlas.">
        {(id) => <Textarea id={id} rows={4} maxLength={500} value={texto} onChange={(e) => setTexto(e.target.value)} />}
      </Field>
    </Dialog>
  );
}

function Chip({
  activo,
  onClick,
  etiqueta,
  cantidad,
  color,
}: {
  activo: boolean;
  onClick: () => void;
  etiqueta: string;
  cantidad: number;
  color?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={activo}
      onClick={onClick}
      className={cn(
        "inline-flex h-9 items-center gap-2 rounded-full border px-3 text-sm transition-colors",
        activo ? "border-tinta bg-tinta text-white" : "border-linea bg-panel hover:border-stone-400",
      )}
    >
      {color && <span className={cn("size-2 rounded-full", color)} aria-hidden />}
      {etiqueta}
      <span className={cn("font-semibold tabular-nums", activo ? "text-white" : "text-tinta")}>{cantidad}</span>
    </button>
  );
}

function NuevoTrabajadorDialog({ mina, onClose }: { mina: Mina; onClose: () => void }) {
  const datos = useDatos();
  const avisar = useAviso();
  const [guardando, setGuardando] = useState(false);
  const [form, setForm] = useState({ nombre: "", cedula: "", fechaIngreso: datos.hoy, estado: "BAJO_TIERRA" as EstadoTrabajador, observaciones: "" });
  const valido = form.nombre.trim().length > 3 && /^\d{5,12}$/.test(form.cedula.trim());

  async function guardar() {
    setGuardando(true);
    const ok = await datos.agregarTrabajador({
      minaId: mina.id,
      ...form,
      nombre: form.nombre.trim(),
      cedula: form.cedula.trim(),
      observaciones: form.observaciones.trim() || undefined,
    });
    setGuardando(false);
    if (ok) {
      avisar(`${form.nombre.trim()} quedó registrado en ${mina.nombre}.`);
      onClose();
    }
  }

  return (
    <Dialog
      abierto
      onClose={onClose}
      titulo="Agregar trabajador"
      descripcion={`Mina ${mina.nombre}`}
      pie={
        <>
          <Button variante="secundario" onClick={onClose}>Cancelar</Button>
          <Button disabled={!valido || guardando} onClick={guardar}>
            {guardando ? "Guardando…" : "Guardar"}
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Field etiqueta="Nombre completo">
            {(id) => <Input id={id} autoComplete="off" value={form.nombre} onChange={(e) => setForm((f) => ({ ...f, nombre: e.target.value }))} />}
          </Field>
        </div>
        <Field etiqueta="Cédula" ayuda="Solo números.">
          {(id) => <Input id={id} inputMode="numeric" value={form.cedula} onChange={(e) => setForm((f) => ({ ...f, cedula: e.target.value }))} />}
        </Field>
        <FechaEscrita etiqueta="Fecha de ingreso" valor={form.fechaIngreso} max={datos.hoy} hoy={datos.hoy} onChange={(v) => setForm((f) => ({ ...f, fechaIngreso: v }))} />
        <Field etiqueta="Estado" ayuda="Al ingresar, normalmente queda bajo tierra.">
          {(id) => (
            <Select id={id} value={form.estado} onChange={(e) => setForm((f) => ({ ...f, estado: e.target.value as EstadoTrabajador }))}>
              {ORDEN_ESTADOS.map((e) => (
                <option key={e} value={e}>
                  {ETIQUETA_ESTADO[e]}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <div className="sm:col-span-2">
          <Field etiqueta="Observaciones (opcional)" ayuda="Restricciones médicas, dotación, permisos, etc.">
            {(id) => (
              <Textarea
                id={id}
                rows={3}
                maxLength={500}
                value={form.observaciones}
                onChange={(e) => setForm((f) => ({ ...f, observaciones: e.target.value }))}
              />
            )}
          </Field>
        </div>
      </div>
    </Dialog>
  );
}

/** Celular: la ficha del trabajador en una hoja. Quien edita cambia el estado y, si puede verlas, las observaciones. */
function FichaTrabajador({
  trabajador,
  mina,
  editor,
  verObs,
  onEstado,
  onClose,
}: {
  trabajador: Trabajador;
  mina: Mina;
  editor: boolean;
  verObs: boolean;
  onEstado: (t: Trabajador, e: EstadoTrabajador) => Promise<void>;
  onClose: () => void;
}) {
  const datos = useDatos();
  const avisar = useAviso();
  const [estado, setEstado] = useState(trabajador.estado);
  const [obs, setObs] = useState(trabajador.observaciones ?? "");
  const [guardando, setGuardando] = useState(false);
  const [nombre, setNombre] = useState(trabajador.nombre);
  const [cedula, setCedula] = useState(trabajador.cedula);
  const cambioObs = verObs && obs.trim() !== (trabajador.observaciones ?? "");
  const cambioDatos = nombre.trim() !== trabajador.nombre || cedula.trim() !== trabajador.cedula;
  const datosValidos = nombre.trim().length > 2 && /^\d{5,12}$/.test(cedula.trim());
  const cambio = estado !== trabajador.estado || cambioObs || cambioDatos;

  async function guardar() {
    setGuardando(true);
    let ok = true;
    if (cambioDatos) {
      ok = await datos.editarDatosTrabajador(trabajador.id, { nombre: nombre.trim(), cedula: cedula.trim() });
      if (ok && !cambioObs && estado === trabajador.estado) avisar(`Datos de ${nombre.trim()} corregidos.`);
    }
    if (ok && cambioObs) {
      ok = await datos.editarObservacionesTrabajador(trabajador.id, obs.trim());
      if (ok && estado === trabajador.estado) avisar(`Observaciones de ${trabajador.nombre} guardadas.`);
    }
    if (ok && estado !== trabajador.estado) await onEstado(trabajador, estado);
    setGuardando(false);
    if (ok) onClose();
  }

  return (
    <Dialog
      abierto
      onClose={onClose}
      titulo={trabajador.nombre}
      descripcion={`${mina.nombre} · C.C. ${trabajador.cedula} · en nómina desde el ${fechaCorta(trabajador.fechaIngreso)} de ${trabajador.fechaIngreso.slice(0, 4)}`}
      pie={
        editor ? (
          <>
            <Button variante="secundario" onClick={onClose}>Cancelar</Button>
            <Button disabled={!cambio || !datosValidos || guardando} onClick={guardar}>
              {guardando ? "Guardando…" : "Guardar cambios"}
            </Button>
          </>
        ) : (
          <Button variante="secundario" onClick={onClose}>Cerrar</Button>
        )
      }
    >
      {editor && (
        <div className="mb-4 grid grid-cols-[1fr_9rem] gap-3">
          <Field etiqueta="Nombre completo">
            {(id) => <Input id={id} value={nombre} onChange={(e) => setNombre(e.target.value)} autoComplete="off" />}
          </Field>
          <Field etiqueta="Cédula" ayuda={/^\d{5,12}$/.test(cedula.trim()) ? undefined : "Solo números, 5 a 12"}>
            {(id) => <Input id={id} inputMode="numeric" value={cedula} onChange={(e) => setCedula(e.target.value.replace(/\D/g, ""))} autoComplete="off" />}
          </Field>
        </div>
      )}
      <fieldset disabled={!editor}>
        <legend className="mb-2 text-sm font-medium">Estado</legend>
        <div className="grid grid-cols-2 gap-2">
          {ORDEN_ESTADOS.map((e) => (
            <button
              key={e}
              type="button"
              aria-pressed={estado === e}
              onClick={() => setEstado(e)}
              className={cn(
                "flex h-12 items-center justify-center gap-2 rounded-lg border text-sm font-semibold disabled:opacity-100",
                estado === e ? "border-tinta bg-tinta text-white" : "border-stone-300 bg-panel",
              )}
            >
              <span className={cn("size-2 rounded-full", COLOR_ESTADO[e])} aria-hidden />
              {ETIQUETA_ESTADO[e]}
            </button>
          ))}
        </div>
      </fieldset>
      {verObs && (
        <div className="mt-4">
          <Field etiqueta="Observación (opcional)" ayuda="Solo la ve la administración: puede traer datos de salud.">
            {(id) => (
              <Textarea id={id} rows={3} maxLength={500} value={obs} onChange={(e) => setObs(e.target.value)} placeholder="Ej. incapacidad hasta el 20 de diciembre" />
            )}
          </Field>
        </div>
      )}
    </Dialog>
  );
}
