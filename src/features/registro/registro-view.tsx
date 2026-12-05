"use client";

import { useId, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AlertTriangle, CheckCircle2, Minus, Plus, WifiOff } from "lucide-react";
import { describirPendiente, porEnviar, rechazados } from "@/lib/datos/pendientes";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input, Segmented, Select, Textarea } from "@/components/ui/fields";
import { Tabs } from "@/components/ui/tabs";
import { PageHeader, Restringido } from "@/components/layout/page-header";
import { useDatos } from "@/lib/datos/store";
import { useSesion } from "@/lib/datos/sesion";
import { toneladas } from "@/lib/calculos";
import { permite } from "@/lib/estado-mina";
import { ORDEN_TIPOS_NOVEDAD, etiquetaTipoNovedad } from "@/lib/tipo-novedad";
import { fechaLarga, sumarDias } from "@/lib/fechas";
import { fmtUno } from "@/lib/formato";
import { puedeRegistrar } from "@/lib/permisos";
import { useParametro } from "@/lib/use-parametro";
import type { Mina, ProduccionTurno, TipoNovedad } from "@/lib/types";

type Tipo = "produccion" | "despacho" | "novedad";
const TIPOS_ACOPIO: readonly Tipo[] = ["despacho"];
const TIPOS_MINA: readonly Tipo[] = ["produccion", "despacho", "novedad"];

/**
 * Registro diario.
 * - Encargado de mina: producción, despachos y novedades de turno de su mina.
 * - Encargado de acopio (sin mina asignada): solo despachos, de cualquier mina.
 * - Administración: todo.
 */
export function RegistroView() {
  const datos = useDatos();
  const { usuario } = useSesion();
  const esAcopio = usuario.rol === "OPERADOR" && !usuario.minaId;
  const tipos = esAcopio ? TIPOS_ACOPIO : TIPOS_MINA;
  // El tipo queda en la dirección (?tipo=novedad): la pestaña Novedades de la mina enlaza directo al formulario.
  const [tipo, setTipo] = useParametro<Tipo>("tipo", tipos[0], tipos);
  const [enviado, setEnviado] = useState<{ texto: string; pendiente: boolean } | null>(null);
  const alEnviar = (texto: string, pendiente: boolean) => setEnviado({ texto, pendiente });
  const nombreConTitulo = useNombreConTitulo();
  // ?mina=… : la pestaña Novedades de una mina abre el formulario con esa mina elegida.
  const minaPedida = useSearchParams().get("mina");

  // Qué minas admite cada formulario lo decide el estado de la mina (src/lib/estado-mina.ts).
  const propias = (m: Mina) => usuario.rol !== "OPERADOR" || !usuario.minaId || m.id === usuario.minaId;
  const minasProduccion = datos.minas.filter((m) => propias(m) && permite(m.estado, "produce"));
  const minasDespacho = datos.minas.filter((m) => propias(m) && permite(m.estado, "despacha"));
  const minasNovedad = datos.minas.filter((m) => propias(m) && permite(m.estado, "novedades"));

  return (
    <Restringido permitido={puedeRegistrar}>
      <div className="mx-auto max-w-xl">
        <PageHeader
          titulo="Registro diario"
          descripcion={
            usuario.rol === "OPERADOR"
              ? esAcopio
                ? "Registre los despachos del acopio."
                : `Registre la producción, los despachos y las novedades de turno de ${nombreConTitulo(datos.minas[0])}.`
              : "Formulario rápido para los encargados de mina y de acopio."
          }
        />
        {tipos.length > 1 && (
          <Tabs
            etiqueta="Tipo de registro"
            activa={tipo}
            onChange={(t) => {
              setTipo(t);
              setEnviado(null);
            }}
            pestanas={[
              { valor: "produccion", etiqueta: "Producción" },
              { valor: "despacho", etiqueta: "Despacho" },
              { valor: "novedad", etiqueta: "Novedad" },
            ]}
          />
        )}
        <Pendientes />
        <div className="mt-5">
          {enviado ? (
            <Card className="p-8 text-center" role="status">
              {enviado.pendiente ? (
                <WifiOff className="mx-auto size-10 text-amber-600" aria-hidden />
              ) : (
                <CheckCircle2 className="mx-auto size-10 text-emerald-600" aria-hidden />
              )}
              <h2 className="mt-3 font-display text-lg font-bold">{enviado.pendiente ? "Guardado en el celular" : "Registro guardado"}</h2>
              <p className="mt-1 text-sm text-tinta-suave">{enviado.texto}</p>
              <p className="mt-3 text-sm text-tinta-suave">
                {enviado.pendiente
                  ? "No hubo respuesta del servidor (sin señal o señal débil). Se enviará solo cuando vuelva la conexión. Deje esta página abierta hasta que se envíe."
                  : tipo === "novedad"
                    ? "Ya aparece en la pestaña Novedades de la mina."
                    : "Ya aparece en el tablero y en la página de la mina."}
              </p>
              <Button className="mt-5" onClick={() => setEnviado(null)}>
                Hacer otro registro
              </Button>
            </Card>
          ) : tipo === "produccion" ? (
            minasProduccion.length ? (
              <FormProduccion minas={minasProduccion} inicial={minaPedida} onEnviado={alEnviar} />
            ) : (
              <SinMinas texto="Su mina no tiene producción habilitada (está en mantenimiento, en cierre o abandonada)." />
            )
          ) : tipo === "despacho" ? (
            minasDespacho.length ? (
              <FormDespacho minas={minasDespacho} inicial={minaPedida} onEnviado={alEnviar} />
            ) : (
              <SinMinas texto="No hay minas disponibles para registrar despachos." />
            )
          ) : minasNovedad.length ? (
            <FormNovedad minas={minasNovedad} inicial={minaPedida} onEnviado={alEnviar} />
          ) : (
            <SinMinas texto="No hay minas disponibles para registrar novedades." />
          )}
        </div>
      </div>
    </Restringido>
  );
}

function useNombreConTitulo() {
  const { titulos } = useDatos();
  return (mina: Mina | undefined) => {
    if (!mina) return "su mina";
    const titulo = titulos.find((t) => t.id === mina.tituloId);
    return titulo ? `${mina.nombre} (título ${titulo.codigo})` : mina.nombre;
  };
}

const horaCorta = (ms: number) => new Date(ms).toLocaleTimeString("es-CO", { hour: "numeric", minute: "2-digit" });

/** Registros guardados en el celular: los que esperan señal y los que el servidor no aceptó. */
function Pendientes() {
  const { pendientes } = useDatos();
  const sinEnviar = porEnviar(pendientes);
  const noEnviados = rechazados(pendientes);
  if (pendientes.length === 0) return null;
  return (
    <>
      {noEnviados.length > 0 && <Rechazados lista={noEnviados} />}
      {sinEnviar.length > 0 && <SinEnviar cantidad={sinEnviar.length} lista={sinEnviar.map(describirPendiente)} />}
    </>
  );
}

function SinEnviar({ cantidad, lista }: { cantidad: number; lista: string[] }) {
  const { enviarPendientes, ultimoIntento } = useDatos();
  const [enviando, setEnviando] = useState(false);
  const [sinSenal, setSinSenal] = useState(false);
  return (
    <Card className="mt-4 border-amber-300 bg-amber-50 p-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex items-center gap-2 font-medium text-amber-900">
          <WifiOff className="size-4" aria-hidden />
          {cantidad === 1 ? "1 registro guardado en el celular, sin enviar" : `${cantidad} registros guardados en el celular, sin enviar`}
        </p>
        <Button
          variante="secundario"
          tamano="sm"
          disabled={enviando}
          onClick={async () => {
            setEnviando(true);
            setSinSenal((await enviarPendientes()) === "sin-senal");
            setEnviando(false);
          }}
        >
          {enviando ? "Enviando…" : "Enviar ahora"}
        </Button>
      </div>
      {sinSenal && ultimoIntento && (
        <p role="status" className="mt-2 font-medium text-amber-900">
          Sin señal todavía. Último intento: {horaCorta(ultimoIntento)}.
        </p>
      )}
      <ul className="mt-2 grid gap-1 text-amber-900/80">
        {lista.map((texto, i) => (
          <li key={i}>{texto}</li>
        ))}
      </ul>
      <p className="mt-2 text-amber-900/80">Se envían solos cuando vuelve la señal. Deje esta página abierta y no borre los datos del navegador.</p>
    </Card>
  );
}

/** Registros que el servidor rechazó: no se borran solos, el encargado decide qué hacer con cada uno. */
function Rechazados({ lista }: { lista: ReturnType<typeof rechazados> }) {
  const { reintentarPendiente, descartarPendiente } = useDatos();
  const [ocupado, setOcupado] = useState<string | null>(null);
  return (
    <Card className="mt-4 border-rose-300 bg-rose-50 p-4 text-sm" role="alert">
      <p className="flex items-center gap-2 font-medium text-rose-900">
        <AlertTriangle className="size-4" aria-hidden />
        {lista.length === 1 ? "1 registro no se pudo enviar" : `${lista.length} registros no se pudieron enviar`}
      </p>
      <ul className="mt-3 grid gap-3">
        {lista.map((p) => (
          <li key={p.id} className="rounded-lg border border-rose-200 bg-panel p-3">
            <p className="font-medium text-tinta">{describirPendiente(p)}</p>
            <p className="mt-1 text-rose-900">Motivo: {p.rechazo}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                variante="secundario"
                disabled={ocupado === p.id}
                onClick={async () => {
                  setOcupado(p.id);
                  await reintentarPendiente(p.id);
                  setOcupado(null);
                }}
              >
                {ocupado === p.id ? "Enviando…" : "Intentar de nuevo"}
              </Button>
              <Button
                variante="fantasma"
                onClick={() => {
                  if (window.confirm(`¿Descartar este registro? Se borra del celular y no se envía.

${describirPendiente(p)}`)) descartarPendiente(p.id);
                }}
              >
                Descartar
              </Button>
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-rose-900/80">
        Si el dato está mal, regístrelo de nuevo con el formulario y descarte este. Si ya lo corrigió el administrador, intente de nuevo.
      </p>
    </Card>
  );
}

/** Dice qué falta para poder enviar, en vez de dejar el botón apagado sin explicación. */
function Falta({ items }: { items: (string | false)[] }) {
  const faltan = items.filter((x): x is string => Boolean(x));
  if (faltan.length === 0) return null;
  return <p className="mb-2 text-sm font-medium text-amber-800">Falta: {faltan.join("; ")}.</p>;
}

/** La mina con que arranca un formulario: la pedida en la dirección, si está en la lista, o la primera. */
const minaInicial = (minas: Mina[], pedida: string | null) => minas.find((m) => m.id === pedida) ?? minas[0];

type PropsFormulario = { minas: Mina[]; inicial: string | null; onEnviado: (msg: string, pendiente: boolean) => void };

function SinMinas({ texto }: { texto: string }) {
  return <Card className="p-8 text-center text-sm text-tinta-suave">{texto}</Card>;
}

/**
 * En el celular el botón de enviar queda fijo abajo (encima de la barra de navegación, si la hay),
 * para no tener que bajar hasta el final del formulario.
 */
function BarraEnviar({ children }: { children: React.ReactNode }) {
  return (
    <div className="sticky bottom-[var(--alto-barra,0px)] z-10 -mx-4 -mb-4 rounded-b-xl border-t border-linea bg-panel/95 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur sm:static sm:mx-0 sm:mb-0 sm:border-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none">
      {children}
    </div>
  );
}

/** Con una sola mina no hay nada que elegir: el nombre ya está en el encabezado. */
function SelectMina({ minas, valor, onChange }: { minas: Mina[]; valor: string; onChange: (v: string) => void }) {
  const datos = useDatos();
  if (minas.length === 1) return null;
  return (
    <Field etiqueta="Mina">
      {(id) => (
        <Select id={id} value={valor} onChange={(e) => onChange(e.target.value)}>
          {minas.map((m) => (
            <option key={m.id} value={m.id}>
              {m.nombre} · Título {datos.titulos.find((t) => t.id === m.tituloId)?.codigo}
            </option>
          ))}
        </Select>
      )}
    </Field>
  );
}

function CampoFecha({ valor, onChange }: { valor: string; onChange: (v: string) => void }) {
  const { hoy } = useDatos();
  return (
    <Field etiqueta="Fecha" ayuda={valor === hoy ? `Hoy, ${fechaLarga(hoy)}` : fechaLarga(valor)}>
      {(id) => (
        <Input id={id} type="date" value={valor} max={hoy} min={sumarDias(hoy, -60)} onChange={(e) => onChange(e.target.value)} required />
      )}
    </Field>
  );
}

type Turno = "1" | "2" | "3";
const TURNOS: Turno[] = ["1", "2", "3"];

/** Un turno ya registrado, o guardado en el celular esperando señal (pendiente). */
type TurnoHecho = Pick<ProduccionTurno, "id" | "minaId" | "fecha" | "turno" | "cochesCarbon" | "cochesPena" | "capacidadCocheTon"> & {
  pendiente?: boolean;
};

/** Turnos registrados (y los guardados sin señal) de una mina en una fecha, ordenados. */
function turnosDelDia(produccion: TurnoHecho[], minaId: string, fecha: string) {
  return produccion.filter((p) => p.minaId === minaId && p.fecha === fecha).sort((a, b) => a.turno - b.turno);
}

/** El primer turno sin registrar (o el 1 si ya están todos). */
function siguienteTurno(registrados: TurnoHecho[]): Turno {
  return TURNOS.find((t) => !registrados.some((p) => String(p.turno) === t)) ?? "1";
}

function FormProduccion({ minas, inicial, onEnviado }: PropsFormulario) {
  const datos = useDatos();
  // Lo registrado más lo guardado en el celular sin señal: ambos cuentan para proponer el turno siguiente.
  const hechos: TurnoHecho[] = [
    ...datos.produccion,
    ...porEnviar(datos.pendientes).flatMap((p) =>
      p.tipo === "produccion"
        ? [{ ...p.entrada, id: p.id, capacidadCocheTon: minas.find((m) => m.id === p.entrada.minaId)?.capacidadCocheTon ?? 0, pendiente: true }]
        : [],
    ),
  ];
  const [minaId, setMinaIdBase] = useState(() => minaInicial(minas, inicial).id);
  const [fecha, setFechaBase] = useState(datos.hoy);
  // Propone el primer turno que falta: después de guardar el turno 1, el formulario abre en el turno 2.
  const [turno, setTurno] = useState<Turno>(() => siguienteTurno(turnosDelDia(hechos, minaInicial(minas, inicial).id, datos.hoy)));
  const [carbon, setCarbon] = useState(0);
  const [pena, setPena] = useState(0);
  const [observaciones, setObservaciones] = useState("");
  // Turno sin producción (paro, falla, inundación…): cuenta como registrado, con el motivo obligatorio.
  const [sinProduccion, setSinProduccion] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const mina = minas.find((m) => m.id === minaId) ?? minas[0];
  const registrados = turnosDelDia(hechos, mina.id, fecha);
  const yaRegistrado = registrados.some((p) => String(p.turno) === turno);
  const completo = registrados.length >= TURNOS.length;

  // Al cambiar de mina o de fecha se vuelve a proponer el turno que falta.
  const setMinaId = (id: string) => {
    setMinaIdBase(id);
    setTurno(siguienteTurno(turnosDelDia(hechos, id, fecha)));
  };
  const setFecha = (f: string) => {
    setFechaBase(f);
    setTurno(siguienteTurno(turnosDelDia(hechos, mina.id, f)));
  };

  return (
    <Card className="p-4 sm:p-6">
      <form
        className="grid gap-5"
        onSubmit={async (e) => {
          e.preventDefault();
          setGuardando(true);
          const resultado = await datos.registrarOGuardar({
            tipo: "produccion",
            entrada: {
              minaId: mina.id,
              fecha,
              turno: Number(turno) as 1 | 2 | 3,
              cochesCarbon: sinProduccion ? 0 : carbon,
              cochesPena: sinProduccion ? 0 : pena,
              observaciones: observaciones.trim() || undefined,
            },
          });
          setGuardando(false);
          if (resultado !== "error") {
            onEnviado(
              sinProduccion
                ? `${mina.nombre}, turno ${turno} del ${fechaLarga(fecha)}: sin producción.`
                : `${mina.nombre}, turno ${turno} del ${fechaLarga(fecha)}: ${carbon} coches de carbón (${fmtUno(toneladas(carbon, mina.capacidadCocheTon))} t) y ${pena} de peña.`,
              resultado === "pendiente",
            );
          }
        }}
      >
        <SelectMina minas={minas} valor={mina.id} onChange={setMinaId} />
        <div className="grid gap-5 sm:grid-cols-2">
          <CampoFecha valor={fecha} onChange={setFecha} />
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Turno</span>
            <Segmented
              grande
              etiqueta="Turno"
              valor={turno}
              onChange={setTurno}
              opciones={TURNOS.map((t) => ({
                valor: t,
                etiqueta: registrados.some((p) => String(p.turno) === t) ? `Turno ${t} ✓` : `Turno ${t}`,
              }))}
            />
            {yaRegistrado && (
              <p className="text-sm font-medium text-amber-800">
                El turno {turno} de este día ya está registrado. Si tiene un error, pídale al administrador que lo corrija.
              </p>
            )}
          </div>
        </div>
        <TurnosRegistrados registrados={registrados} capacidad={mina.capacidadCocheTon} fecha={fecha} completo={completo} />
        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium">
          <input type="checkbox" className="size-5 accent-tinta" checked={sinProduccion} onChange={(e) => setSinProduccion(e.target.checked)} />
          Turno sin producción (paro, falla, inundación…)
        </label>
        {!sinProduccion && (
          <>
        <div className="grid gap-4 sm:grid-cols-2">
          <Contador etiqueta="Coches de carbón" valor={carbon} onChange={setCarbon} />
          <Contador etiqueta="Coches de peña" valor={pena} onChange={setPena} />
        </div>
        <div className="rounded-xl bg-stone-50 p-4 text-sm">
          <p className="text-tinta-suave">
            Con coche de <strong className="text-tinta">{fmtUno(mina.capacidadCocheTon)} t</strong> esto equivale a:
          </p>
          <p className="mt-1 text-lg font-semibold tabular-nums">
            {fmtUno(toneladas(carbon, mina.capacidadCocheTon))} t de carbón · {fmtUno(toneladas(pena, mina.capacidadCocheTon))} t de peña
          </p>
        </div>
          </>
        )}
        <Field etiqueta={sinProduccion ? "¿Por qué no hubo producción?" : "Observaciones (opcional)"}>
          {(id) => (
            <Textarea id={id} rows={2} value={observaciones} onChange={(e) => setObservaciones(e.target.value)} maxLength={500} required={sinProduccion} />
          )}
        </Field>
        <BarraEnviar>
          <Falta
            items={[
              yaRegistrado && "elegir un turno que no esté registrado",
              !sinProduccion && carbon === 0 && pena === 0 && "contar al menos un coche (o marcar turno sin producción)",
              sinProduccion && observaciones.trim().length < 3 && "escribir por qué no hubo producción",
            ]}
          />
          <Button
            type="submit"
            tamano="lg"
            className="w-full"
            disabled={(sinProduccion ? observaciones.trim().length < 3 : carbon === 0 && pena === 0) || yaRegistrado || guardando}
          >
            {guardando ? "Guardando…" : "Enviar registro"}
          </Button>
        </BarraEnviar>
      </form>
    </Card>
  );
}

/** Lo ya registrado ese día en la mina: turnos, coches y toneladas, con el total. */
function TurnosRegistrados({
  registrados,
  capacidad,
  fecha,
  completo,
}: {
  registrados: TurnoHecho[];
  capacidad: number;
  fecha: string;
  completo: boolean;
}) {
  const { hoy } = useDatos();
  const dia = fecha === hoy ? "hoy" : `el ${fechaLarga(fecha)}`;
  if (registrados.length === 0) {
    return <p className="text-sm text-tinta-suave">Aún no hay turnos registrados {dia}.</p>;
  }
  const total = registrados.reduce((s, p) => s + toneladas(p.cochesCarbon, p.capacidadCocheTon), 0);
  return (
    <div className="rounded-xl border border-linea p-3 text-sm">
      <p className="font-medium">
        Registrado {dia}
        {completo && <span className="ml-1 font-normal text-emerald-700">· los 3 turnos completos</span>}
      </p>
      <ul className="mt-1.5 grid gap-1 text-tinta-suave">
        {registrados.map((p) => (
          <li key={p.id} className="flex justify-between gap-2 tabular-nums">
            <span>
              Turno {p.turno}
              {p.pendiente && <span className="ml-1 text-amber-700">(sin enviar)</span>}
            </span>
            <span>
              {p.cochesCarbon} coches de carbón ({fmtUno(toneladas(p.cochesCarbon, p.capacidadCocheTon))} t) · {p.cochesPena} de peña
            </span>
          </li>
        ))}
      </ul>
      {registrados.length > 1 && (
        <p className="mt-1.5 border-t border-linea pt-1.5 text-right font-medium tabular-nums">
          Total: {fmtUno(total)} t de carbón
          {registrados.some((p) => p.capacidadCocheTon !== capacidad) && " (con el coche de cada día)"}
        </p>
      )}
    </div>
  );
}

function FormDespacho({ minas, inicial, onEnviado }: PropsFormulario) {
  const datos = useDatos();
  const [minaId, setMinaId] = useState(() => minaInicial(minas, inicial).id);
  const [fecha, setFecha] = useState(datos.hoy);
  const [viajes, setViajes] = useState(1);
  const [ton, setTon] = useState("");
  const [cenizas, setCenizas] = useState("");
  const [destino, setDestino] = useState("");
  const [placa, setPlaca] = useState("");
  const [guardando, setGuardando] = useState(false);
  const mina = minas.find((m) => m.id === minaId) ?? minas[0];
  const placaLimpia = placa.trim().toUpperCase();
  const valido =
    Number(ton) > 0 && cenizas !== "" && Number(cenizas) >= 0 && Number(cenizas) <= 100 && destino.trim().length > 1 && placaLimpia.length >= 3;

  return (
    <Card className="p-4 sm:p-6">
      <form
        className="grid gap-5"
        onSubmit={async (e) => {
          e.preventDefault();
          setGuardando(true);
          const resultado = await datos.registrarOGuardar({
            tipo: "despacho",
            entrada: {
              minaId: mina.id,
              fecha,
              viajes,
              toneladas: Number(ton),
              cenizasPct: Number(cenizas),
              destino: destino.trim(),
              placa: placaLimpia,
            },
          });
          setGuardando(false);
          if (resultado !== "error") {
            onEnviado(
              `Despacho de ${mina.nombre} del ${fechaLarga(fecha)}: ${viajes} ${viajes === 1 ? "viaje" : "viajes"}, ${fmtUno(Number(ton))} t, cenizas ${fmtUno(Number(cenizas))} %, placa ${placaLimpia}.`,
              resultado === "pendiente",
            );
          }
        }}
      >
        <SelectMina minas={minas} valor={mina.id} onChange={setMinaId} />
        <CampoFecha valor={fecha} onChange={setFecha} />
        <Contador etiqueta="Viajes de camión" valor={viajes} onChange={setViajes} minimo={1} />
        <div className="grid gap-5 sm:grid-cols-2">
          <Field etiqueta="Toneladas">
            {(id) => <Input id={id} type="number" inputMode="decimal" step="0.1" min="0" value={ton} onChange={(e) => setTon(e.target.value)} required />}
          </Field>
          <Field etiqueta="Cenizas (%)" ayuda="Calidad medida en el acopio">
            {(id) => (
              <Input id={id} type="number" inputMode="decimal" step="0.1" min="0" max="100" value={cenizas} onChange={(e) => setCenizas(e.target.value)} required />
            )}
          </Field>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field etiqueta="Placa del carro" ayuda={viajes > 1 ? "Si fueron varios carros, separe las placas con comas." : undefined}>
            {(id) => (
              <Input
                id={id}
                placeholder="Ej. TKR482"
                autoCapitalize="characters"
                autoComplete="off"
                maxLength={60}
                value={placa}
                onChange={(e) => setPlaca(e.target.value.toUpperCase())}
                className="uppercase"
                required
              />
            )}
          </Field>
          <Field etiqueta="Destino">
            {(id) => <Input id={id} placeholder="Ej. Termoeléctrica" value={destino} onChange={(e) => setDestino(e.target.value)} required />}
          </Field>
        </div>
        <DespachosDelDia minaId={mina.id} fecha={fecha} />
        <BarraEnviar>
          <Falta
            items={[
              !(Number(ton) > 0) && "toneladas",
              !(cenizas !== "" && Number(cenizas) >= 0 && Number(cenizas) <= 100) && "cenizas (entre 0 y 100)",
              placaLimpia.length < 3 && "placa",
              destino.trim().length <= 1 && "destino",
            ]}
          />
          <Button type="submit" tamano="lg" className="w-full" disabled={!valido || guardando}>
            {guardando ? "Guardando…" : "Enviar despacho"}
          </Button>
        </BarraEnviar>
      </form>
    </Card>
  );
}

/** Novedades de turno: lo que pasó en el turno (seguridad, gases, equipos…), aparte de la producción. */
function FormNovedad({ minas, inicial, onEnviado }: PropsFormulario) {
  const datos = useDatos();
  const [minaId, setMinaId] = useState(() => minaInicial(minas, inicial).id);
  const [fecha, setFecha] = useState(datos.hoy);
  const [turno, setTurno] = useState<Turno>("1");
  // Sin tipo por defecto: si arrancara en "Seguridad", quien no lo cambia inflaría esas estadísticas.
  const [tipo, setTipo] = useState<TipoNovedad | "">("");
  const [descripcion, setDescripcion] = useState("");
  const [guardando, setGuardando] = useState(false);
  const mina = minas.find((m) => m.id === minaId) ?? minas[0];
  // Lo registrado y lo guardado en el celular sin enviar: así no se repite una novedad sin darse cuenta.
  const delDia = [
    ...datos.novedades,
    ...porEnviar(datos.pendientes).flatMap((p) => (p.tipo === "novedad" ? [{ ...p.entrada, id: p.id, pendiente: true }] : [])),
  ]
    .filter((n) => n.minaId === mina.id && n.fecha === fecha)
    .sort((a, b) => a.turno - b.turno);
  const valido = descripcion.trim().length >= 3 && tipo !== "";

  return (
    <Card className="p-4 sm:p-6">
      <form
        className="grid gap-5"
        onSubmit={async (e) => {
          e.preventDefault();
          if (tipo === "") return;
          setGuardando(true);
          const resultado = await datos.registrarOGuardar({
            tipo: "novedad",
            entrada: { minaId: mina.id, fecha, turno: Number(turno) as 1 | 2 | 3, tipo, descripcion: descripcion.trim() },
          });
          setGuardando(false);
          if (resultado !== "error") {
            onEnviado(`${mina.nombre}, turno ${turno} del ${fechaLarga(fecha)}: ${etiquetaTipoNovedad(tipo)}.`, resultado === "pendiente");
          }
        }}
      >
        <SelectMina minas={minas} valor={mina.id} onChange={setMinaId} />
        <div className="grid gap-5 sm:grid-cols-2">
          <CampoFecha valor={fecha} onChange={setFecha} />
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Turno</span>
            <Segmented grande etiqueta="Turno" valor={turno} onChange={setTurno} opciones={TURNOS.map((t) => ({ valor: t, etiqueta: `Turno ${t}` }))} />
          </div>
        </div>
        <Field etiqueta="Tipo de novedad">
          {(id) => (
            <Select id={id} value={tipo} onChange={(e) => setTipo(e.target.value as TipoNovedad)} required>
              <option value="" disabled>
                Elija el tipo
              </option>
              {ORDEN_TIPOS_NOVEDAD.map((t) => (
                <option key={t} value={t}>
                  {etiquetaTipoNovedad(t)}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field etiqueta="¿Qué pasó?">
          {(id) => (
            <Textarea
              id={id}
              rows={4}
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              maxLength={1000}
              placeholder="Ej. Se dañó el malacate a media jornada; se reparó en dos horas."
              required
            />
          )}
        </Field>
        {delDia.length > 0 && (
          <div className="rounded-xl border border-linea p-3 text-sm">
            <p className="font-medium">Novedades ya registradas {fecha === datos.hoy ? "hoy" : `el ${fechaLarga(fecha)}`}</p>
            <ul className="mt-1.5 grid gap-1 text-tinta-suave">
              {delDia.map((n) => (
                <li key={n.id}>
                  Turno {n.turno} · {etiquetaTipoNovedad(n.tipo)}: {n.descripcion}
                  {"pendiente" in n && <span className="ml-1 text-amber-700">(sin enviar)</span>}
                </li>
              ))}
            </ul>
          </div>
        )}
        <BarraEnviar>
          <Falta items={[tipo === "" && "el tipo de novedad", descripcion.trim().length < 3 && "contar qué pasó"]} />
          <Button type="submit" tamano="lg" className="w-full" disabled={!valido || guardando}>
            {guardando ? "Guardando…" : "Enviar novedad"}
          </Button>
        </BarraEnviar>
      </form>
    </Card>
  );
}

/** Despachos ya registrados (y los guardados sin señal) de la mina en la fecha, para no repetirlos. */
function DespachosDelDia({ minaId, fecha }: { minaId: string; fecha: string }) {
  const datos = useDatos();
  const lista = [
    ...datos.despachos.map((d) => ({ ...d, pendiente: false })),
    ...porEnviar(datos.pendientes).flatMap((p) => (p.tipo === "despacho" ? [{ ...p.entrada, id: p.id, pendiente: true }] : [])),
  ].filter((d) => d.minaId === minaId && d.fecha === fecha);
  const dia = fecha === datos.hoy ? "hoy" : `el ${fechaLarga(fecha)}`;
  if (lista.length === 0) return <p className="text-sm text-tinta-suave">Aún no hay despachos registrados {dia} en esta mina.</p>;
  const total = lista.reduce((s, d) => s + d.toneladas, 0);
  return (
    <div className="rounded-xl border border-linea p-3 text-sm">
      <p className="font-medium">Despachos registrados {dia}</p>
      <ul className="mt-1.5 grid gap-1 text-tinta-suave">
        {lista.map((d) => (
          <li key={d.id} className="flex justify-between gap-2 tabular-nums">
            <span>
              {d.placa || "Sin placa"}
              {d.pendiente && <span className="ml-1 text-amber-700">(sin enviar)</span>}
            </span>
            <span>
              {d.viajes} {d.viajes === 1 ? "viaje" : "viajes"} · {fmtUno(d.toneladas)} t
            </span>
          </li>
        ))}
      </ul>
      {lista.length > 1 && <p className="mt-1.5 border-t border-linea pt-1.5 text-right font-medium tabular-nums">Total: {fmtUno(total)} t</p>}
    </div>
  );
}

/** Contador con botones grandes, cómodo para el celular. */
function Contador({
  etiqueta,
  valor,
  onChange,
  minimo = 0,
}: {
  etiqueta: string;
  valor: number;
  onChange: (v: number) => void;
  minimo?: number;
}) {
  const idEtiqueta = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-medium" id={idEtiqueta}>
        {etiqueta}
      </span>
      <div className="flex items-center gap-2" role="group" aria-labelledby={idEtiqueta}>
        <Button
          variante="secundario"
          tamano="lg"
          className="h-14! w-14 shrink-0 px-0!"
          aria-label={`Restar uno a ${etiqueta.toLowerCase()}`}
          onClick={() => onChange(Math.max(minimo, valor - 1))}
        >
          <Minus className="size-5" aria-hidden />
        </Button>
        <Input
          type="number"
          inputMode="numeric"
          min={minimo}
          aria-label={etiqueta}
          value={valor}
          onChange={(e) => onChange(Math.max(minimo, Number(e.target.value) || 0))}
          className="h-14 min-w-0 text-center text-lg font-semibold tabular-nums"
        />
        <Button variante="secundario" tamano="lg" className="h-14! w-14 shrink-0 px-0!" aria-label={`Sumar uno a ${etiqueta.toLowerCase()}`} onClick={() => onChange(valor + 1)}>
          <Plus className="size-5" aria-hidden />
        </Button>
      </div>
    </div>
  );
}
