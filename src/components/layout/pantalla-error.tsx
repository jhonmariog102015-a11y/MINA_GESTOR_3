"use client";

import { useEffect } from "react";
import { TriangleAlert } from "lucide-react";
import Link from "next/link";
import { Button, buttonClass } from "@/components/ui/button";

/**
 * Lo que se ve si algo falla al mostrar una pantalla (por ejemplo, el servidor no responde),
 * en vez de la página genérica de Next en inglés. "Reintentar" vuelve a pedir la pantalla.
 */
export function PantallaError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  const codigo = error instanceof Error && "digest" in error ? String((error as Error & { digest?: string }).digest ?? "") : "";
  return (
    <div className="mx-auto mt-16 max-w-sm px-4 text-center">
      <TriangleAlert className="mx-auto size-8 text-aviso-punto" aria-hidden />
      <h1 className="mt-3 font-display text-lg font-bold">No se pudo mostrar esta pantalla</h1>
      <p className="mt-1 text-sm text-tinta-suave">
        Puede ser la conexión o un problema del servidor. Lo registrado no se perdió. Intente de nuevo en un momento.
      </p>
      {codigo && <p className="mt-2 font-mono text-xs text-tinta-suave">Código para soporte: {codigo}</p>}
      <div className="mt-5 flex justify-center gap-2">
        <Button onClick={retry}>Reintentar</Button>
        <Link href="/" className={buttonClass("secundario")}>
          Ir al inicio
        </Link>
      </div>
    </div>
  );
}
