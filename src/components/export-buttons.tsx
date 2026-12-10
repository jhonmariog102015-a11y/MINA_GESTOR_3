"use client";

import { useState } from "react";
import { Download, FileDown, Sheet } from "lucide-react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/button";
import { useAviso } from "@/components/ui/toast";
import { useDatos } from "@/lib/datos/store";
import { leerTabla, nombreArchivo, nombreHoja } from "@/lib/exportar";

/**
 * Descargas de la página:
 * - Excel: cada tabla visible es una hoja, con los mismos filtros que se ven en pantalla.
 * - PDF: abre la impresión del navegador ("Guardar como PDF"); el menú y los botones no salen en la hoja.
 */
function useExportar(que: string) {
  const avisar = useAviso();
  const { hoy, empresa } = useDatos();
  const [generando, setGenerando] = useState(false);

  async function excel() {
    const tablas = [...document.querySelectorAll<HTMLTableElement>("main table")];
    if (tablas.length === 0) {
      avisar("No hay tablas para descargar en esta página.");
      return;
    }
    setGenerando(true);
    try {
      // Se carga solo al pedir el Excel, para no hacer más pesada la página.
      const { default: writeExcelFile } = await import("write-excel-file/browser");
      const usados = new Set<string>();
      const hojas = tablas.map((t) => {
        const filas = leerTabla(t);
        const columnas = Math.max(...filas.map((f) => f.length));
        const ancho = Array.from({ length: columnas }, (_, i) => ({
          width: Math.min(45, Math.max(10, ...filas.map((f) => String(f[i]?.value ?? "").length + 2))),
        }));
        const titulo = t.caption?.textContent?.trim() || que;
        return { data: filas, sheet: nombreHoja(titulo, usados), columns: ancho };
      });
      await writeExcelFile(hojas).toFile(nombreArchivo(`${empresa.nombreCorto} ${que}`, hoy, "xlsx"));
    } catch (e) {
      console.error(e);
      avisar("No se pudo crear el archivo de Excel. Intente de nuevo.", "error");
    } finally {
      setGenerando(false);
    }
  }

  function pdf() {
    // El nombre que el navegador propone para el PDF sale del título de la página.
    const titulo = document.title;
    document.title = nombreArchivo(`${empresa.nombreCorto} ${que}`, hoy, "pdf").replace(/\.pdf$/, "");
    window.print();
    document.title = titulo;
  }

  return { excel, pdf, generando };
}

/** Botones de Excel y PDF. En el celular no se muestran aquí: van al final de la página con ExportarCelular. */
export function ExportButtons({ que, enCelular }: { que: string; /** También en el celular (p. ej. dentro de una hoja). */ enCelular?: boolean }) {
  const { excel, pdf, generando } = useExportar(que);
  const soloEscritorio = !enCelular && "exportar-escritorio max-sm:hidden";
  return (
    <>
      <Button variante="secundario" tamano="sm" onClick={excel} disabled={generando} className={cn("max-lg:h-11 print:hidden", soloEscritorio)}>
        <Sheet className="size-4" aria-hidden /> {generando ? "Creando…" : "Excel"}
      </Button>
      <Button variante="secundario" tamano="sm" onClick={pdf} className={cn("max-lg:h-11 print:hidden", soloEscritorio)}>
        <FileDown className="size-4" aria-hidden /> PDF
      </Button>
    </>
  );
}

/** Celular: un solo botón al final de la página; al tocarlo ofrece Excel o PDF. */
export function ExportarCelular({ que, className }: { que: string; className?: string }) {
  const { excel, pdf, generando } = useExportar(que);
  const [abierto, setAbierto] = useState(false);
  return (
    <div className={cn("mt-5 flex flex-wrap gap-2 sm:hidden print:hidden", className)}>
      {abierto ? (
        <>
          <Button variante="secundario" onClick={excel} disabled={generando} className="h-11">
            <Sheet className="size-4" aria-hidden /> {generando ? "Creando…" : "Descargar Excel"}
          </Button>
          <Button variante="secundario" onClick={pdf} className="h-11">
            <FileDown className="size-4" aria-hidden /> Guardar PDF
          </Button>
        </>
      ) : (
        <Button variante="secundario" onClick={() => setAbierto(true)} aria-expanded={false} className="h-11">
          <Download className="size-4" aria-hidden /> Exportar · Excel o PDF
        </Button>
      )}
    </div>
  );
}
