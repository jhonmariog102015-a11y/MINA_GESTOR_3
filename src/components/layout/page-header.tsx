"use client";

import Link from "next/link";
import { ChevronRight, Lock } from "lucide-react";
import { useSesion } from "@/lib/datos/sesion";
import type { Rol } from "@/lib/types";
import { usePonerBarra } from "./barra-titulo";
import { cn } from "@/lib/cn";
import { EtiquetaTitulo } from "@/components/ui/titulo-mina";
import { buttonClass } from "@/components/ui/button";

export function PageHeader({
  titulo,
  descripcion,
  migas,
  acciones,
  icono,
  junto,
  subtitulo,
  accionesSoloEscritorio,
  tituloBarra,
}: {
  titulo: string;
  /** Marca antes del nombre: ficha oscura si es un título, pico si es una mina. */
  icono?: React.ReactNode;
  /** Algo pequeño al lado del nombre, como la ficha del título de una mina. */
  junto?: React.ReactNode;
  descripcion?: React.ReactNode;
  migas?: { href: string; etiqueta: string; ficha?: string }[];
  acciones?: React.ReactNode;
  /** Texto corto bajo el título en la barra del celular. Sin él, la barra dice de qué hora son los datos. */
  subtitulo?: string;
  /** En el celular las acciones van en otro lugar de la página (p. ej. junto al buscador). */
  accionesSoloEscritorio?: boolean;
  /** Otro título para la barra del celular, si el de la página es largo o genérico. */
  tituloBarra?: string;
}) {
  // En el celular el título va en la barra oscura de arriba (con la flecha a la página anterior, si hay migas);
  // aquí queda para lectores de pantalla y para pantallas medianas y grandes.
  usePonerBarra(tituloBarra ?? titulo, subtitulo, migas?.at(-1));
  return (
    <div className={cn("flex flex-wrap items-end justify-between gap-4 sm:mb-5", acciones && "mb-4 max-sm:has-[.exportar-escritorio]:mb-0", accionesSoloEscritorio && "max-sm:mb-0")}>
      <div className="min-w-0 max-sm:sr-only">
        {migas && (
          <nav aria-label="Ruta" className="mb-1.5 flex flex-wrap items-center gap-1 text-sm text-tinta-suave">
            {migas.map((m, i) => (
              <span key={m.href} className="flex items-center gap-1">
                {i > 0 && <ChevronRight className="size-3.5" aria-hidden />}
                {m.ficha ? (
                  <Link href={m.href} aria-label={m.etiqueta} className="rounded-md hover:opacity-85">
                    <EtiquetaTitulo codigo={m.ficha} pequena />
                  </Link>
                ) : (
                  <Link href={m.href} className="hover:text-tinta hover:underline">
                    {m.etiqueta}
                  </Link>
                )}
              </span>
            ))}
          </nav>
        )}
        {icono || junto ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {icono}
            <h1 className="font-display text-2xl font-bold tracking-tight">{titulo}</h1>
            {junto}
          </div>
        ) : (
          <h1 className="font-display text-2xl font-bold tracking-tight">{titulo}</h1>
        )}
        {descripcion && <p className="mt-1 text-sm text-tinta-suave">{descripcion}</p>}
      </div>
      {acciones && <div className={cn("flex flex-wrap gap-2 max-sm:has-[.exportar-escritorio]:hidden", accionesSoloEscritorio && "max-sm:hidden")}>{acciones}</div>}
    </div>
  );
}

/** Muestra el contenido solo a los roles permitidos. */
export function Restringido({ permitido, children }: { permitido: (rol: Rol) => boolean; children: React.ReactNode }) {
  const { rol } = useSesion();
  if (permitido(rol)) return children;
  return (
    <div className="mx-auto mt-16 max-w-sm text-center">
      <Lock className="mx-auto size-8 text-tinta-suave" aria-hidden />
      <h1 className="mt-3 text-lg font-semibold">Sin acceso</h1>
      <p className="mt-1 text-sm text-tinta-suave">Su usuario no tiene permiso para ver esta sección.</p>
      <p className="mt-1 text-sm text-tinta-suave">Si necesita entrar, pídaselo al administrador.</p>
      <Link href="/" className={buttonClass("secundario", "md", "mt-5")}>
        Ir a mi inicio
      </Link>
    </div>
  );
}

/** Muestra el contenido solo si el rol cumple la condición (sin mensaje alterno). */
export function SoloSi({ permitido, children }: { permitido: (rol: Rol) => boolean; children: React.ReactNode }) {
  const { rol } = useSesion();
  return permitido(rol) ? children : null;
}
