"use client";

import { useState } from "react";
import { porEnviar } from "@/lib/datos/pendientes";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/fields";
import { useDatos } from "@/lib/datos/store";
import { fechaConDia, fechaLarga } from "@/lib/fechas";
import { fmtUno } from "@/lib/formato";
import { BarraEnviar, CampoFecha, Contador, Falta, SelectMina, minaInicial, type PropsFormulario } from "./campos";

export function FormDespacho({ minas, inicial, onEnviado }: PropsFormulario) {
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
  // Lo de antes en esta mina: sugiere placa y destino, y sirve para cotejar las toneladas por viaje.
  const previos = datos.despachos.filter((d) => d.minaId === mina.id).sort((a, b) => b.fecha.localeCompare(a.fecha));
  const ultimo = previos[0];
  const placas = [...new Set(previos.flatMap((d) => (d.placa ? d.placa.split(/\s*,\s*/) : [])))].slice(0, 12);
  const destinos = [...new Set(previos.map((d) => d.destino))].slice(0, 12);
  const tonViajes = previos.reduce((s, d) => s + d.viajes, 0);
  const promedio = tonViajes > 0 ? previos.reduce((s, d) => s + d.toneladas, 0) / tonViajes : null;
  const porViaje = Number(ton) > 0 ? Number(ton) / viajes : null;
  const raro = promedio !== null && porViaje !== null && (porViaje > promedio * 1.5 || porViaje < promedio * 0.5);
  const valido =
    Number(ton) > 0 && cenizas !== "" && Number(cenizas) >= 0 && Number(cenizas) <= 100 && destino.trim().length > 1 && placaLimpia.length >= 3;

  return (
    <Card className="p-4 sm:p-6">
      <form
        className="grid gap-5 lg:grid-cols-[1fr_20rem] lg:items-start lg:gap-8"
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
        <div className="grid gap-5">
        <SelectMina minas={minas} valor={mina.id} onChange={setMinaId} />
        <CampoFecha valor={fecha} onChange={setFecha} />
        <div className="grid gap-5 sm:grid-cols-2">
          <Contador etiqueta="Viajes de camión" valor={viajes} onChange={setViajes} minimo={1} />
          <div className="grid content-start gap-1.5">
            <Field etiqueta="Toneladas">
              {(id) => (
                <Input id={id} type="number" inputMode="decimal" step="0.1" min="0" value={ton} onChange={(e) => setTon(e.target.value)} required className="h-14 text-lg font-semibold tabular-nums" />
              )}
            </Field>
            {porViaje !== null && (
              <p className={raro ? "text-[13px] font-medium text-aviso" : "text-[13px] text-tinta-suave"} aria-live="polite">
                {raro
                  ? `Son ${fmtUno(porViaje)} t por viaje; en esta mina suelen ser ${fmtUno(promedio!)}. Revise antes de enviar.`
                  : `${fmtUno(porViaje)} t por viaje`}
              </p>
            )}
          </div>
          <Field etiqueta="Cenizas (%)" ayuda="Calidad medida en el acopio">
            {(id) => (
              <Input id={id} type="number" inputMode="decimal" step="0.1" min="0" max="100" value={cenizas} onChange={(e) => setCenizas(e.target.value)} required />
            )}
          </Field>
          <Field etiqueta="Placa del carro" ayuda={viajes > 1 ? "Si fueron varios carros, separe las placas con comas." : undefined}>
            {(id) => (
              <Input
                id={id}
                placeholder="Ej. TKR482"
                list="placas-usadas"
                autoCapitalize="characters"
                autoComplete="off"
                maxLength={60}
                value={placa}
                onChange={(e) => setPlaca(e.target.value.toUpperCase())}
                className="uppercase placeholder:normal-case"
                required
              />
            )}
          </Field>
          <Field etiqueta="Destino" className="sm:col-span-2">
            {(id) => (
              <Input id={id} placeholder="Ej. Termoeléctrica" list="destinos-usados" value={destino} onChange={(e) => setDestino(e.target.value)} required />
            )}
          </Field>
          <datalist id="placas-usadas">
            {placas.map((p) => (
              <option key={p} value={p} />
            ))}
          </datalist>
          <datalist id="destinos-usados">
            {destinos.map((d) => (
              <option key={d} value={d} />
            ))}
          </datalist>
        </div>
        </div>
        <div className="grid gap-5 lg:sticky lg:top-20">
        {ultimo && (
          <div className="rounded-xl border border-linea p-3 text-sm">
            <p className="font-medium">Último despacho de la mina</p>
            <p className="mt-1 text-tinta-suave tabular-nums">
              {ultimo.fecha === datos.hoy ? "hoy" : fechaConDia(ultimo.fecha)} · {ultimo.viajes} {ultimo.viajes === 1 ? "viaje" : "viajes"} ·{" "}
              {fmtUno(ultimo.toneladas)} t · cenizas {fmtUno(ultimo.cenizasPct)} %
            </p>
            <p className="text-tinta-suave">
              {ultimo.placa ?? "Sin placa"} → {ultimo.destino}
            </p>
            {(placa === "" || destino === "") && (
              <button
                type="button"
                onClick={() => {
                  if (placa === "" && ultimo.placa) setPlaca(ultimo.placa);
                  if (destino === "") setDestino(ultimo.destino);
                }}
                className="mt-1.5 font-medium text-marca-fuerte hover:underline"
              >
                Usar la misma placa y destino
              </button>
            )}
          </div>
        )}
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
        </div>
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
              {d.pendiente && <span className="ml-1 text-aviso">(sin enviar)</span>}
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
