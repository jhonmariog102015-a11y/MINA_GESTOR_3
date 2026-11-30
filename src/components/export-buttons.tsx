"use client";

import { FileDown, Sheet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAviso } from "@/components/ui/toast";

/** Botones de descarga. La generación de Excel y PDF es la siguiente etapa; por ahora avisan. */
export function ExportButtons({ que }: { que: string }) {
  const avisar = useAviso();
  return (
    <>
      <Button variante="secundario" tamano="sm" onClick={() => avisar(`La descarga de ${que} en Excel estará disponible en la próxima versión.`)}>
        <Sheet className="size-4" aria-hidden /> Excel
      </Button>
      <Button variante="secundario" tamano="sm" onClick={() => avisar(`La descarga de ${que} en PDF estará disponible en la próxima versión.`)}>
        <FileDown className="size-4" aria-hidden /> PDF
      </Button>
    </>
  );
}
