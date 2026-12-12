import type { Metadata } from "next";
import { NoEncontrado } from "@/components/layout/no-encontrado";

export const metadata: Metadata = { title: "Página no encontrada" };

/** Dirección que no existe: la barra con la marca (para que se note que sigue en Mina Gestor) y un enlace al inicio. */
export default function NotFound() {
  return (
    <div className="min-h-dvh bg-fondo">
      <header className="flex h-14 items-center gap-3 bg-riel px-4 text-white sm:px-6">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icon.png" alt="" className="size-8 rounded-md" />
        <span className="font-display text-[15px] font-bold tracking-wide">
          MINA <span className="text-marca-claro">GESTOR</span>
        </span>
      </header>
      <NoEncontrado que="la página" volver={{ href: "/", etiqueta: "Ir al inicio" }} />
    </div>
  );
}
