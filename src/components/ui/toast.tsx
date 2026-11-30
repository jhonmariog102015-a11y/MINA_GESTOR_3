"use client";

import { createContext, useCallback, useContext, useState } from "react";
import { Info } from "lucide-react";

interface Aviso {
  id: number;
  texto: string;
}

const AvisoContext = createContext<((texto: string) => void) | null>(null);

let siguienteId = 1;

export function AvisoProvider({ children }: { children: React.ReactNode }) {
  const [avisos, setAvisos] = useState<Aviso[]>([]);

  const avisar = useCallback((texto: string) => {
    const id = siguienteId++;
    setAvisos((a) => [...a, { id, texto }]);
    setTimeout(() => setAvisos((a) => a.filter((x) => x.id !== id)), 3800);
  }, []);

  return (
    <AvisoContext.Provider value={avisar}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex flex-col items-center gap-2 px-4 lg:bottom-6"
      >
        {avisos.map((a) => (
          <div
            key={a.id}
            className="pointer-events-auto flex max-w-md items-start gap-2 rounded-xl bg-tinta px-4 py-3 text-sm text-white shadow-lg"
          >
            <Info className="mt-0.5 size-4 shrink-0 text-marca-suave" aria-hidden />
            <span>{a.texto}</span>
          </div>
        ))}
      </div>
    </AvisoContext.Provider>
  );
}

/** Muestra un mensaje temporal (confirmaciones y errores). */
export function useAviso() {
  const avisar = useContext(AvisoContext);
  if (!avisar) throw new Error("useAviso debe usarse dentro de <AvisoProvider>");
  return avisar;
}

