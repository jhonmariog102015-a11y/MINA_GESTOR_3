"use client";

import { useEffect } from "react";

/** Pone un nombre propio (de la mina, del título) en la pestaña del navegador; el de la ruta es genérico. */
export function useTituloDePestana(nombre: string | undefined) {
  useEffect(() => {
    if (!nombre) return;
    const anterior = document.title;
    document.title = `${nombre} · Mina Gestor`;
    return () => {
      document.title = anterior;
    };
  }, [nombre]);
}
