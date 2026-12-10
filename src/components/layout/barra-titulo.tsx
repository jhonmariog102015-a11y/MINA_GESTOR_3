"use client";

import { createContext, useContext, useEffect, useState } from "react";

/**
 * En el celular la barra oscura de arriba dice dónde está la persona: el título de la página en una línea
 * y, debajo, un dato corto (la hora de los datos, o el título y el estado de la mina). Las páginas hijas
 * (una mina, un título) llevan además la flecha para volver. Cada página lo pone con su PageHeader.
 */
export type Barra = { titulo: string; subtitulo?: string; atras?: { href: string; etiqueta: string } };

const Contexto = createContext<{ barra: Barra | null; poner: (b: Barra | null) => void } | null>(null);

export function ProveedorBarra({ children }: { children: React.ReactNode }) {
  const [barra, poner] = useState<Barra | null>(null);
  return <Contexto.Provider value={{ barra, poner }}>{children}</Contexto.Provider>;
}

export function useBarra() {
  return useContext(Contexto)?.barra ?? null;
}

/** La página pone su título en la barra mientras está abierta. */
export function usePonerBarra(titulo: string, subtitulo?: string, atras?: { href: string; etiqueta: string }) {
  const poner = useContext(Contexto)?.poner;
  const href = atras?.href;
  const etiqueta = atras?.etiqueta;
  useEffect(() => {
    if (!poner) return;
    poner({ titulo, subtitulo, atras: href && etiqueta ? { href, etiqueta } : undefined });
    return () => poner(null);
  }, [poner, titulo, subtitulo, href, etiqueta]);
}
