"use client";

import { useEffect, useState } from "react";
import { Fingerprint, Trash2 } from "lucide-react";
import { startRegistration } from "@simplewebauthn/browser";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useAviso } from "@/components/ui/toast";
import { mensajeErrorHuella } from "@/lib/huella";
import { useHuellaDisponible } from "@/lib/use-huella";
import { useSesion } from "@/lib/datos/sesion";
import { completarRecordado } from "@/lib/recordar-ingreso";
import { empezarActivarHuella, misLlaves, quitarHuella, terminarActivarHuella, type LlaveDeUsuario } from "@/server/acciones-llaves";

const fecha = (iso: string) =>
  new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short", year: "numeric", timeZone: "America/Bogota" }).format(new Date(iso));

/** El usuario activa o quita la entrada con huella (o cara) en sus aparatos. */
export function HuellaDialog({ onClose }: { onClose: () => void }) {
  const avisar = useAviso();
  const { usuario } = useSesion();
  const [llaves, setLlaves] = useState<LlaveDeUsuario[] | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const soportada = useHuellaDisponible();

  useEffect(() => {
    misLlaves()
      .then((r) => (r.ok ? setLlaves(r.dato) : (avisar(r.error, "error"), setLlaves([]))))
      .catch(() => (avisar("No hubo conexión con el servidor.", "error"), setLlaves([])));
  }, [avisar]);

  async function activar() {
    setOcupado(true);
    try {
      const opciones = await empezarActivarHuella();
      if (!opciones.ok) return avisar(opciones.error, "error");
      let respuesta;
      try {
        respuesta = await startRegistration({ optionsJSON: opciones.dato });
      } catch (e) {
        return avisar(mensajeErrorHuella(e), "error");
      }
      const r = await terminarActivarHuella(respuesta);
      if (!r.ok) return avisar(r.error, "error");
      setLlaves(r.dato);
      // Este celular ya tiene huella: la próxima vez el inicio saluda y ofrece entrar con ella primero.
      completarRecordado(usuario.email, usuario.nombre, true);
      avisar("Listo. La próxima vez use «Entrar con huella» en la pantalla de inicio.");
    } catch {
      avisar("No hubo conexión con el servidor. Revise el internet e intente de nuevo.", "error");
    } finally {
      setOcupado(false);
    }
  }

  async function quitar(l: LlaveDeUsuario) {
    if (!window.confirm(`¿Quitar la huella de «${l.nombre}»? En ese aparato tendrá que entrar con la contraseña.`)) return;
    setOcupado(true);
    try {
      const r = await quitarHuella(l.id);
      if (!r.ok) return avisar(r.error, "error");
      setLlaves(r.dato);
      avisar(`Huella de «${l.nombre}» quitada.`);
    } catch {
      avisar("No hubo conexión con el servidor. Revise el internet e intente de nuevo.", "error");
    } finally {
      setOcupado(false);
    }
  }

  return (
    <Dialog
      abierto
      onClose={onClose}
      titulo="Entrar con huella"
      descripcion="Use la huella, la cara o el PIN de este aparato en lugar de la contraseña. La huella no sale del aparato: la página nunca la ve."
      pie={
        <>
          <Button variante="secundario" onClick={onClose}>Cerrar</Button>
          <Button disabled={ocupado || !soportada} onClick={activar}>
            <Fingerprint className="size-4" aria-hidden />
            {ocupado ? "Esperando…" : "Activar en este aparato"}
          </Button>
        </>
      }
    >
      {!soportada && (
        <p role="alert" className="mb-3 rounded-lg bg-aviso-suave/60 px-3 py-2 text-sm text-aviso">
          Este navegador no permite entrar con huella. Pruebe con Chrome o Safari actualizados.
        </p>
      )}
      <h3 className="text-sm font-semibold">Aparatos con huella activada</h3>
      {llaves === null ? (
        <p className="mt-2 text-sm text-tinta-suave">Cargando…</p>
      ) : llaves.length === 0 ? (
        <p className="mt-2 text-sm text-tinta-suave">Ninguno todavía. Elija «Activar en este aparato» y siga lo que pida el aparato.</p>
      ) : (
        <ul className="mt-2 divide-y divide-linea rounded-lg border border-linea">
          {llaves.map((l) => (
            <li key={l.id} className="flex items-center gap-3 px-3 py-2">
              <Fingerprint className="size-5 text-tinta-suave" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{l.nombre}</p>
                <p className="text-xs text-tinta-suave">
                  Activada el {fecha(l.creada)}
                  {l.ultimoUso ? ` · último uso ${fecha(l.ultimoUso)}` : " · sin usar todavía"}
                </p>
              </div>
              <Button variante="fantasma" tamano="sm" disabled={ocupado} onClick={() => quitar(l)} aria-label={`Quitar la huella de ${l.nombre}`}>
                <Trash2 className="size-4" aria-hidden />
                Quitar
              </Button>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-xs text-tinta-suave">
        Si pierde el celular, quite aquí ese aparato o pida al administrador que le restablezca la contraseña: eso también quita todas sus huellas.
      </p>
    </Dialog>
  );
}
