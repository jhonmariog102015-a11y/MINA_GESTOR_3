"use client";

import { HardHat } from "lucide-react";
import { useDatos } from "@/lib/datos/store";
import { cn } from "@/lib/cn";

/** Logo de la empresa. Mientras no haya archivo, muestra un ícono provisional. */
export function LogoEmpresa({ className }: { className?: string }) {
  const { empresa } = useDatos();
  if (empresa.logoUrl) {
    return (
      // Se usa <img> porque el logo puede ser un archivo elegido en el navegador (URL blob:).
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={empresa.logoUrl}
        alt={`Logo de ${empresa.razonSocial}`}
        width={44}
        height={44}
        className={cn("size-8 rounded-lg object-cover", className)}
      />
    );
  }
  return (
    <span className={cn("grid size-8 place-items-center rounded-lg bg-marca text-white", className)}>
      <HardHat className="size-[55%]" aria-hidden />
    </span>
  );
}
