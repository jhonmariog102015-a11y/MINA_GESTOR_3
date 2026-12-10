"use client";

import { useState } from "react";
import { FileDown, Sheet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAviso } from "@/components/ui/toast";
import { useDatos } from "@/lib/datos/store";
import { leerTabla, nombreArchivo, nombreHoja } from "@/lib/exportar";

/**
 * Descargas de la página:
 * - Excel: cada tabla visible es una hoja, con los mismos filtros que se ven en pantalla.
 * - PDF: abre la impresión del navegador ("Guardar como PDF"); el menú y los botones no salen en la hoja.
 */
export function ExportButtons({ que }: { que: string }) {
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

  return (
    <>
      <Button variante="secundario" tamano="sm" onClick={excel} disabled={generando} className="max-lg:h-11 print:hidden">
        <Sheet className="size-4" aria-hidden /> {generando ? "Creando…" : "Excel"}
      </Button>
      <Button variante="secundario" tamano="sm" onClick={pdf} className="max-lg:h-11 print:hidden">
        <FileDown className="size-4" aria-hidden /> PDF
      </Button>
    </>
  );
}
