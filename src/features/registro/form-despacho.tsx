"use client";

import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import { porEnviar } from "@/lib/datos/pendientes";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/fields";
import { useDatos } from "@/lib/datos/store";
import { fechaConDia, fechaLarga } from "@/lib/fechas";
import { fmtUno } from "@/lib/formato";
import { cn } from "@/lib/cn";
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
  const cenizasMal = cenizas !== "" && (Number(cenizas) < 0 || Number(cenizas) > 100);
  // Destinos recientes de la mina (o de todas, en el acopio), para tocarlos en vez de escribirlos.
  const destinos = [...new Set([...datos.despachos].filter((d) => minas.length > 1 || d.minaId === mina.id).sort((a, b) => b.fecha.localeCompare(a.fecha)).map((d) => d.destino))].slice(0, 3);
  // El mismo carro ya despachado ese día (por el acopio o por la mina): puede ser el mismo viaje contado dos veces.
  const repetido =
    placaLimpia.length >= 3
      ? datos.despachos.find((d) => d.fecha === fecha && (d.placa ?? "").toUpperCase().split(/\s*,\s*/).includes(placaLimpia))
      : undefined;
  const delDia = (id: string) => datos.despachos.filter((d) => d.minaId === id && d.fecha === fecha);
  // Lo de antes en esta mina: sugiere placa y destino, y sirve para cotejar las toneladas por viaje.
  const previos = datos.despachos.filter((d) => d.minaId === mina.id).sort((a, b) => b.fecha.localeCompare(a.fecha));
  const ultimo = previos[0];
  const placas = [...new Set(previos.flatMap((d) => (d.placa ? d.placa.split(/\s*,\s*/) : [])))].slice(0, 12);
  const destinosUsados = [...new Set(previos.map((d) => d.destino))].slice(0, 12);
  const tonViajes = previos.reduce((s, d) => s + d.viajes, 0);
  const promedio = tonViajes > 0 ? previos.reduce((s, d) => s + d.toneladas, 0) / tonViajes : null;
  const porViaje = Number(ton) > 0 ? Number(ton) / viajes : null;
  const raro = promedio !== null && porViaje !== null && (porViaje > promedio * 1.5 || porViaje < promedio * 0.5);
  const valido =
    Number(ton) > 0 && cenizas !== "" && Number(cenizas) >= 0 && Number(cenizas) <= 100 && destino.trim().length > 1 && placaLimpia.length >= 3;

  return (
    <Card className="p-4 sm:p-6 max-sm:border-t-0">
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
        {minas.length > 1 && (
          <div className="grid gap-1.5">
            <SelectMina minas={minas} valor={mina.id} onChange={setMinaId} />
            <p className="text-[13px] text-tinta-suave tabular-nums">
              {(() => {
                const ds = delDia(mina.id);
                const dia = fecha === datos.hoy ? "Hoy" : fechaLarga(fecha);
                return ds.length
                  ? `${dia}: ${ds.reduce((n, d) => n + d.viajes, 0)} viajes · ${fmtUno(ds.reduce((n, d) => n + d.toneladas, 0))} t`
                  : `${dia}: sin despachos de esta mina`;
              })()}
            </p>
          </div>
        )}
        <CampoFecha valor={fecha} onChange={setFecha} />
        {/* Computador: viajes, toneladas y cenizas en una sola fila. */}
        <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-[13rem_1fr_1fr]">
          <div className="col-span-2 lg:col-span-1">
            <Contador etiqueta="Viajes de camión" valor={viajes} onChange={setViajes} minimo={1} />
          </div>
          <Field etiqueta="Toneladas">
            {(id) => (
              <span className="relative">
                <Input id={id} type="number" inputMode="decimal" step="0.1" min="0" value={ton} onChange={(e) => setTon(e.target.value)} required className="pr-8 tabular-nums lg:h-14 lg:text-lg lg:font-semibold" />
                <span aria-hidden className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-tinta-suave">t</span>
              </span>
            )}
          </Field>
          <Field etiqueta="Cenizas" ayuda={cenizasMal ? undefined : "medida en el acopio"}>
            {(id) => (
              <span className="block">
                <span className="relative block">
                <Input
                  id={id}
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  min="0"
                  max="100"
                  value={cenizas}
                  onChange={(e) => setCenizas(e.target.value)}
                  required
                  aria-invalid={cenizasMal || undefined}
                  aria-describedby={cenizasMal ? `${id}-error` : undefined}
                  className={cn("pr-8 tabular-nums lg:h-14 lg:text-lg lg:font-semibold", cenizasMal && "border-error ring-1 ring-error")}
                />
                <span aria-hidden className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-tinta-suave">%</span>
                </span>
                {cenizasMal && (
                  <span id={`${id}-error`} className="mt-1.5 block text-sm font-medium text-error">
                    Debe estar entre 0 y 100 %
                  </span>
                )}
              </span>
            )}
          </Field>
        </div>
        {porViaje !== null && (
          <p className={cn("-mt-2 text-[13px]", raro ? "font-medium text-aviso" : "text-tinta-suave")} aria-live="polite">
            {raro
              ? `Son ${fmtUno(porViaje)} t por viaje; en esta mina suelen ser ${fmtUno(promedio!)}. Revise antes de enviar.`
              : `${fmtUno(porViaje)} t por viaje`}
          </p>
        )}
        <div className="grid gap-5 sm:grid-cols-2">
          <Field etiqueta="Placa del carro" ayuda={viajes > 1 ? "Si fueron varios carros, separe las placas con comas." : undefined}>
            {(id) => (
              <Input
                id={id}
                placeholder="Ej. TKR482"
                autoCapitalize="characters"
                autoComplete="off"
                maxLength={60}
                list="placas-usadas"
                value={placa}
                onChange={(e) => setPlaca(e.target.value.toUpperCase())}
                className="uppercase placeholder:normal-case"
                required
              />
            )}
          </Field>
          <div className="grid gap-1.5">
            <Field etiqueta="Destino">
              {(id) => <Input id={id} placeholder="Ej. Termoeléctrica" list="destinos-usados" value={destino} onChange={(e) => setDestino(e.target.value)} required />}
            </Field>
            {destinos.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 text-[13px] text-tinta-suave">
                <span>Recientes:</span>
                {destinos.map((d) => (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={destino === d}
                    onClick={() => setDestino(d)}
                    className={cn(
                      "inline-flex min-h-8 items-center rounded-full border px-2.5 font-medium whitespace-nowrap",
                      destino === d ? "border-riel bg-riel text-white" : "border-linea bg-panel text-tinta hover:bg-stone-50",
                    )}
                  >
                    {d}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
        <datalist id="placas-usadas">
          {placas.map((p) => (
            <option key={p} value={p} />
          ))}
        </datalist>
        <datalist id="destinos-usados">
          {destinosUsados.map((d) => (
            <option key={d} value={d} />
          ))}
        </datalist>
        {repetido && (
          <p role="status" className="flex gap-2 rounded-lg bg-aviso-suave px-3 py-2.5 text-sm text-aviso">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>
              Ya hay un despacho de <strong>{placaLimpia}</strong> {fecha === datos.hoy ? "hoy" : `el ${fechaLarga(fecha)}`}, registrado por{" "}
              {repetido.historial[0]?.usuario ?? "otra persona"} para {datos.minas.find((m) => m.id === repetido.minaId)?.nombre} ({fmtUno(repetido.toneladas)} t). Si es otro
              viaje, envíelo; si es el mismo, no hace falta.
            </span>
          </p>
        )}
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
                className="mt-1.5 min-h-8 font-medium text-marca-fuerte hover:underline"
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
            {guardando ? "Guardando…" : Number(ton) > 0 ? `Enviar despacho · ${fmtUno(Number(ton))} t` : "Enviar despacho"}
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
