"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { AlertTriangle, Info, X } from "lucide-react";
import { cn } from "@/lib/cn";

type TipoAviso = "info" | "error";

/** Una acción en el aviso, por ejemplo "Deshacer" después de un cambio de un clic. */
interface AccionAviso {
  etiqueta: string;
  alHacer: () => void;
}

interface Aviso {
  id: number;
  texto: string;
  tipo: TipoAviso;
  accion?: AccionAviso;
}

type Avisar = (texto: string, tipo?: TipoAviso, accion?: AccionAviso) => void;

const AvisoContext = createContext<Avisar | null>(null);

/** Una confirmación se lee rápido; un error dura más (y se puede cerrar) para que alcance a leerse al sol. */
const DURACION: Record<TipoAviso, number> = { info: 4000, error: 9000 };

let siguienteId = 1;

export function AvisoProvider({ children }: { children: React.ReactNode }) {
  const [avisos, setAvisos] = useState<Aviso[]>([]);

  // Los diálogos (<dialog> modal) se dibujan en la "capa superior" del navegador, encima de todo.
  // Los avisos también van en esa capa (popover) y se vuelven a mostrar con cada aviso nuevo para quedar
  // encima del diálogo abierto; si no, un error dentro de un diálogo quedaría oculto detrás.
  const capa = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const c = capa.current;
    if (!c?.showPopover) return;
    if (c.matches(":popover-open")) c.hidePopover();
    if (avisos.length > 0) c.showPopover();
  }, [avisos]);

  const quitar = useCallback((id: number) => setAvisos((a) => a.filter((x) => x.id !== id)), []);
  const avisar = useCallback<Avisar>(
    (texto, tipo = "info", accion) => {
      const id = siguienteId++;
      setAvisos((a) => [...a, { id, texto, tipo, accion }]);
      // Con "Deshacer" dura más: hay que alcanzar a leerlo y decidir.
      setTimeout(() => quitar(id), accion ? 12_000 : DURACION[tipo]);
    },
    [quitar],
  );

  return (
    <AvisoContext.Provider value={avisar}>
      {children}
      {/* Arriba, bajo la barra: en el celular no tapan la barra ni el botón Enviar fijo abajo; en el computador van a la derecha, sin tapar la tabla. */}
      <div
        ref={capa}
        popover="manual"
        className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+4rem)] bottom-auto z-50 m-0 h-auto w-auto flex-col items-center gap-2 overflow-visible border-0 bg-transparent p-0 px-4 open:flex lg:top-[calc(env(safe-area-inset-top)+4.25rem)] lg:right-6 lg:left-auto lg:items-end lg:px-0"
      >
        <div aria-live="polite" className="contents">
          {avisos.filter((a) => a.tipo === "info").map((a) => (
            <div key={a.id} className={cn("pointer-events-auto flex max-w-md items-start gap-2 rounded-xl bg-tinta px-4 py-3 text-sm text-white shadow-lg", a.accion && "items-center py-1.5 pr-1.5")}>
              <Info className={cn("size-4 shrink-0 text-marca-suave", !a.accion && "mt-0.5")} aria-hidden />
              <span className="flex-1">{a.texto}</span>
              {a.accion && (
                <button
                  type="button"
                  onClick={() => {
                    a.accion?.alHacer();
                    quitar(a.id);
                  }}
                  className="h-11 shrink-0 rounded-lg px-3 font-bold text-marca-claro hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-marca-claro"
                >
                  {a.accion.etiqueta}
                </button>
              )}
            </div>
          ))}
        </div>
        <div role="alert" className="contents">
          {avisos.filter((a) => a.tipo === "error").map((a) => (
            <div key={a.id} className="pointer-events-auto flex max-w-md items-start gap-2 rounded-xl border border-error-borde bg-error-suave py-3 pr-2 pl-4 text-sm text-error shadow-lg">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span className="flex-1">{a.texto}</span>
              <button
                type="button"
                onClick={() => quitar(a.id)}
                aria-label="Cerrar el aviso"
                className="-my-2 grid size-11 shrink-0 place-items-center rounded-lg hover:bg-error-borde/50 focus-visible:outline-2 focus-visible:outline-error"
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>
          ))}
        </div>
      </div>
    </AvisoContext.Provider>
  );
}

/** Muestra un mensaje temporal. Con "error" sale en rojo, se anuncia de inmediato y dura más. */
export function useAviso() {
  const avisar = useContext(AvisoContext);
  if (!avisar) throw new Error("useAviso debe usarse dentro de <AvisoProvider>");
  return avisar;
}

