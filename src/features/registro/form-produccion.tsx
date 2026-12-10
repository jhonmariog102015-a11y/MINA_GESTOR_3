"use client";

import { useState } from "react";
import { porEnviar } from "@/lib/datos/pendientes";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Segmented, Textarea } from "@/components/ui/fields";
import { useDatos } from "@/lib/datos/store";
import { toneladas } from "@/lib/calculos";
import { fechaLarga, sumarDias } from "@/lib/fechas";
import { fmtUno } from "@/lib/formato";
import type { ProduccionTurno } from "@/lib/types";
import { BarraEnviar, CampoFecha, Contador, Falta, SelectMina, TURNOS, minaInicial, type PropsFormulario, type Turno } from "./campos";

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

export function FormProduccion({
  minas,
  inicial,
  fechaInicial,
  sinProduccionInicial = false,
  onEnviado,
}: PropsFormulario & { fechaInicial?: string | null; sinProduccionInicial?: boolean }) {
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
  // La fecha pedida (desde la campana) vale si está entre los últimos 60 días, como permite el campo.
  const fechaValida = fechaInicial && fechaInicial <= datos.hoy && fechaInicial >= sumarDias(datos.hoy, -60) ? fechaInicial : datos.hoy;
  const [fecha, setFechaBase] = useState(fechaValida);
  // Propone el primer turno que falta: después de guardar el turno 1, el formulario abre en el turno 2.
  const [turno, setTurno] = useState<Turno>(() => siguienteTurno(turnosDelDia(hechos, minaInicial(minas, inicial).id, fechaValida)));
  const [carbon, setCarbon] = useState(0);
  const [pena, setPena] = useState(0);
  const [observaciones, setObservaciones] = useState("");
  // Turno sin producción (paro, falla, inundación…): cuenta como registrado, con el motivo obligatorio.
  const [sinProduccion, setSinProduccion] = useState(sinProduccionInicial);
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
