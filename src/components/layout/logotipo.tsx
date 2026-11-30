"use client";

import { useDatos } from "@/lib/datos/store";
import { cn } from "@/lib/cn";

/**
 * Nombre de la empresa con el estilo del logotipo de Carbotrans: letras gruesas en mayúscula,
 * "CARBO" en el color del texto y "TRANS" en dorado, con la fila de puntos y "COLOMBIA S.A.S" debajo.
 * Se usa mientras no exista el logotipo original en SVG.
 */
export function Logotipo({ sobreOscuro = false, conSubtitulo = true, className }: { sobreOscuro?: boolean; conSubtitulo?: boolean; className?: string }) {
  const { empresa } = useDatos();
  const nombre = empresa.nombreCorto.toUpperCase();
  const corte = nombre.startsWith("CARBO") ? 5 : nombre.length;
  // Lo que sigue al nombre corto en la razón social, por ejemplo "COLOMBIA S.A.S."
  const resto = empresa.razonSocial.toUpperCase().replace(nombre, "").trim();

  return (
    <span className={cn("inline-flex flex-col leading-none", className)} role="img" aria-label={empresa.razonSocial}>
      <span className="font-display text-[1.05em] font-extrabold tracking-[0.03em]" aria-hidden>
        <span className={sobreOscuro ? "text-white" : "text-tinta"}>{nombre.slice(0, corte)}</span>
        <span className="text-marca">{nombre.slice(corte)}</span>
      </span>
      {conSubtitulo && resto && (
        <span className="mt-1 flex items-center justify-between gap-2 text-[0.5em] font-semibold tracking-[0.16em]" aria-hidden>
          <span className="flex gap-[0.35em]">
            {[0, 1, 2, 3, 4].map((i) => (
              <span key={i} className="size-[0.55em] rounded-full bg-marca" />
            ))}
          </span>
          <span className={sobreOscuro ? "text-marca-claro" : "text-tinta-suave"}>{resto}</span>
        </span>
      )}
    </span>
  );
}
