"use client";

import { useState } from "react";
import { AlertTriangle, WifiOff } from "lucide-react";
import { describirPendiente, porEnviar, rechazados } from "@/lib/datos/pendientes";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useDatos } from "@/lib/datos/store";

const horaCorta = (ms: number) => new Date(ms).toLocaleTimeString("es-CO", { hour: "numeric", minute: "2-digit" });

/** Registros guardados en el celular: los que esperan señal y los que el servidor no aceptó. */
export function Pendientes() {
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
