import type { Metadata } from "next";
import { NoEncontrado } from "@/components/layout/no-encontrado";

export const metadata: Metadata = { title: "Página no encontrada" };

/** Dirección que no existe: mensaje en español con un enlace al inicio. */
export default function NotFound() {
  return <NoEncontrado que="la página" volver={{ href: "/", etiqueta: "Ir al inicio" }} />;
}
