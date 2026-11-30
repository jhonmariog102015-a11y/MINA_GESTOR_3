"use client";

import { useId, useState } from "react";
import { CheckCircle2, Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input, Segmented, Select, Textarea } from "@/components/ui/fields";
import { Tabs } from "@/components/ui/tabs";
import { PageHeader, Restringido } from "@/components/layout/page-header";
import { useDatos } from "@/lib/datos/store";
import { useSesion } from "@/lib/datos/sesion";
import { toneladas } from "@/lib/calculos";
import { fechaLarga, sumarDias } from "@/lib/fechas";
import { fmtUno } from "@/lib/formato";
import { puedeRegistrar } from "@/lib/permisos";
import type { Mina } from "@/lib/types";

type Tipo = "produccion" | "despacho";

/**
 * Registro diario.
 * - Encargado de mina: producción y despachos de su mina.
 * - Encargado de acopio (sin mina asignada): solo despachos, de cualquier mina.
 * - Administración: todo.
 */
export function RegistroView() {
  const datos = useDatos();
  const { usuario } = useSesion();
  const esAcopio = usuario.rol === "OPERADOR" && !usuario.minaId;
  const tipos: Tipo[] = esAcopio ? ["despacho"] : ["produccion", "despacho"];
  const [tipo, setTipo] = useState<Tipo>(tipos[0]);
  const [enviado, setEnviado] = useState<string | null>(null);

  // Producción: no en depósitos ni minas suspendidas. Despachos: cualquier mina salvo depósitos.
  const propias = (m: Mina) => usuario.rol !== "OPERADOR" || !usuario.minaId || m.id === usuario.minaId;
  const minasProduccion = datos.minas.filter((m) => propias(m) && m.estado !== "DEPOSITO" && m.estado !== "SUSPENDIDA");
  const minasDespacho = datos.minas.filter((m) => propias(m) && m.estado !== "DEPOSITO");

  return (
    <Restringido permitido={puedeRegistrar}>
      <div className="mx-auto max-w-xl">
        <PageHeader
          titulo="Registro diario"
          descripcion={
            usuario.rol === "OPERADOR"
              ? esAcopio
                ? "Registre los despachos del acopio."
                : `Registre la producción y los despachos de ${datos.minas[0]?.nombre ?? "su mina"}.`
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
              { valor: "produccion", etiqueta: "Producción de la mina" },
              { valor: "despacho", etiqueta: "Despacho en acopio" },
            ]}
          />
        )}
        <div className="mt-5">
          {enviado ? (
            <Card className="p-8 text-center">
              <CheckCircle2 className="mx-auto size-10 text-emerald-600" aria-hidden />
              <h2 className="mt-3 font-display text-lg font-bold">Registro guardado</h2>
              <p className="mt-1 text-sm text-tinta-suave">{enviado}</p>
              <p className="mt-3 text-xs text-tinta-suave">Ya aparece en el tablero y en la página de la mina.</p>
              <Button className="mt-5" onClick={() => setEnviado(null)}>
                Hacer otro registro
              </Button>
            </Card>
          ) : tipo === "produccion" ? (
            minasProduccion.length ? (
              <FormProduccion minas={minasProduccion} onEnviado={setEnviado} />
            ) : (
              <SinMinas texto="Su mina no tiene producción habilitada (está suspendida o es un depósito)." />
            )
          ) : minasDespacho.length ? (
            <FormDespacho minas={minasDespacho} onEnviado={setEnviado} />
          ) : (
            <SinMinas texto="No hay minas disponibles para registrar despachos." />
          )}
        </div>
      </div>
    </Restringido>
  );
}

function SinMinas({ texto }: { texto: string }) {
  return <Card className="p-8 text-center text-sm text-tinta-suave">{texto}</Card>;
}

function SelectMina({ minas, valor, onChange }: { minas: Mina[]; valor: string; onChange: (v: string) => void }) {
  const datos = useDatos();
  if (minas.length === 1) {
    const titulo = datos.titulos.find((t) => t.id === minas[0].tituloId);
    return (
      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">Mina</span>
        <p className="rounded-lg bg-stone-50 px-3 py-2.5 text-sm font-medium">
          {minas[0].nombre} <span className="font-normal text-tinta-suave">· Título {titulo?.codigo}</span>
        </p>
      </div>
    );
  }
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

function FormProduccion({ minas, onEnviado }: { minas: Mina[]; onEnviado: (msg: string) => void }) {
  const datos = useDatos();
  const [minaId, setMinaId] = useState(minas[0].id);
  const [fecha, setFecha] = useState(datos.hoy);
  const [turno, setTurno] = useState<"1" | "2" | "3">("1");
  const [carbon, setCarbon] = useState(0);
  const [pena, setPena] = useState(0);
  const [observaciones, setObservaciones] = useState("");
  const [guardando, setGuardando] = useState(false);
  const mina = minas.find((m) => m.id === minaId) ?? minas[0];

  return (
    <Card className="p-4 sm:p-6">
      <form
        className="grid gap-5"
        onSubmit={async (e) => {
          e.preventDefault();
          setGuardando(true);
          const ok = await datos.registrarProduccion({
            minaId: mina.id,
            fecha,
            turno: Number(turno) as 1 | 2 | 3,
            cochesCarbon: carbon,
            cochesPena: pena,
            observaciones: observaciones.trim() || undefined,
          });
          setGuardando(false);
          if (ok) {
            onEnviado(
              `${mina.nombre}, turno ${turno} del ${fechaLarga(fecha)}: ${carbon} coches de carbón (${fmtUno(toneladas(carbon, mina.capacidadCocheTon))} t) y ${pena} de peña.`,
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
              etiqueta="Turno"
              valor={turno}
              onChange={setTurno}
              opciones={[
                { valor: "1", etiqueta: "Turno 1" },
                { valor: "2", etiqueta: "Turno 2" },
                { valor: "3", etiqueta: "Turno 3" },
              ]}
            />
          </div>
        </div>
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
        <Field etiqueta="Observaciones (opcional)">
          {(id) => <Textarea id={id} rows={2} value={observaciones} onChange={(e) => setObservaciones(e.target.value)} maxLength={500} />}
        </Field>
        <Button type="submit" tamano="lg" disabled={(carbon === 0 && pena === 0) || guardando}>
          {guardando ? "Guardando…" : "Enviar registro"}
        </Button>
      </form>
    </Card>
  );
}

function FormDespacho({ minas, onEnviado }: { minas: Mina[]; onEnviado: (msg: string) => void }) {
  const datos = useDatos();
  const [minaId, setMinaId] = useState(minas[0].id);
  const [fecha, setFecha] = useState(datos.hoy);
  const [viajes, setViajes] = useState(1);
  const [ton, setTon] = useState("");
  const [cenizas, setCenizas] = useState("");
  const [destino, setDestino] = useState("");
  const [guardando, setGuardando] = useState(false);
  const mina = minas.find((m) => m.id === minaId) ?? minas[0];
  const valido = Number(ton) > 0 && cenizas !== "" && Number(cenizas) >= 0 && Number(cenizas) <= 100 && destino.trim().length > 1;

  return (
    <Card className="p-4 sm:p-6">
      <form
        className="grid gap-5"
        onSubmit={async (e) => {
          e.preventDefault();
          setGuardando(true);
          const ok = await datos.registrarDespacho({
            minaId: mina.id,
            fecha,
            viajes,
            toneladas: Number(ton),
            cenizasPct: Number(cenizas),
            destino: destino.trim(),
          });
          setGuardando(false);
          if (ok) {
            onEnviado(`Despacho de ${mina.nombre} del ${fechaLarga(fecha)}: ${viajes} ${viajes === 1 ? "viaje" : "viajes"}, ${fmtUno(Number(ton))} t, cenizas ${fmtUno(Number(cenizas))} %.`);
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
        <Field etiqueta="Destino">
          {(id) => <Input id={id} placeholder="Ej. Termoeléctrica" value={destino} onChange={(e) => setDestino(e.target.value)} required />}
        </Field>
        <Button type="submit" tamano="lg" disabled={!valido || guardando}>
          {guardando ? "Guardando…" : "Enviar despacho"}
        </Button>
      </form>
    </Card>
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
        <Button variante="secundario" tamano="lg" className="w-12 px-0!" aria-label="Restar uno" onClick={() => onChange(Math.max(minimo, valor - 1))}>
          <Minus className="size-5" aria-hidden />
        </Button>
        <Input
          type="number"
          inputMode="numeric"
          min={minimo}
          aria-label={etiqueta}
          value={valor}
          onChange={(e) => onChange(Math.max(minimo, Number(e.target.value) || 0))}
          className="h-12 text-center text-lg font-semibold tabular-nums"
        />
        <Button variante="secundario" tamano="lg" className="w-12 px-0!" aria-label="Sumar uno" onClick={() => onChange(valor + 1)}>
          <Plus className="size-5" aria-hidden />
        </Button>
      </div>
    </div>
  );
}
