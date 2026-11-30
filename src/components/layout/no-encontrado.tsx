import Link from "next/link";
import { SearchX } from "lucide-react";
import { buttonClass } from "@/components/ui/button";

/** Mensaje cuando el título o la mina de la dirección no existe (o fue desactivado). */
export function NoEncontrado({ que, volver }: { que: string; volver: { href: string; etiqueta: string } }) {
  return (
    <div className="mx-auto mt-16 max-w-sm text-center">
      <SearchX className="mx-auto size-8 text-tinta-suave" aria-hidden />
      <h1 className="mt-3 font-display text-lg font-bold">No se encontró {que}</h1>
      <p className="mt-1 text-sm text-tinta-suave">Puede que la dirección esté mal o que ya no exista.</p>
      <Link href={volver.href} className={buttonClass("secundario", "md", "mt-5")}>
        {volver.etiqueta}
      </Link>
    </div>
  );
}
