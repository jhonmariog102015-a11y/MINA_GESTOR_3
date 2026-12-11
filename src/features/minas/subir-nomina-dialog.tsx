"use client";

import { useState } from "react";
import { Download, FileUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { FOCO, Field, Input, Select } from "@/components/ui/fields";
import { cn } from "@/lib/cn";
import { TableWrap, Td, Th } from "@/components/ui/table";
import { useAviso } from "@/components/ui/toast";
import { useDatos } from "@/lib/datos/store";
import { mesesRecientes, nombreMes } from "@/lib/fechas";
import { fmtPesos } from "@/lib/formato";
import { leerCsvNomina, totalesRaros, type FilaNomina } from "@/lib/nomina-csv";
import type { Mina, Trabajador } from "@/lib/types";

/** Subir la nómina del mes. Un CSV se lee completo; con un Excel se escriben a mano el total y el número de trabajadores. */
export function SubirNominaDialog({
  mina,
  trabajadores,
  onClose,
}: {
  mina: Mina;
  trabajadores: Trabajador[];
  onClose: () => void;
}) {
  const datos = useDatos();
  const avisar = useAviso();
  const meses = mesesRecientes(datos.hoy, 3);
  // La nómina se sube cuando el mes ya cerró: se sugiere el mes anterior, no el que va en curso.
  const sugerido = meses[1] ?? meses[0];
  const [mesSel, setMesSel] = useState(`${sugerido.anio}-${sugerido.mes}`);
  const [arrastrando, setArrastrando] = useState(false);
  const [archivo, setArchivo] = useState<string | null>(null);
  const [filasArchivo, setFilasArchivo] = useState<FilaNomina[] | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  // Sin un CSV legible, el total y el número de trabajadores se escriben a mano (como dice el archivo).
  const activos = trabajadores.filter((t) => t.estado !== "RETIRADO");
  const [totalManual, setTotalManual] = useState("");
  const [personasManual, setPersonasManual] = useState(String(activos.length));
  const [anio, mes] = mesSel.split("-").map(Number);
  const existente = datos.nominas.find((n) => n.minaId === mina.id && n.anio === anio && n.mes === mes);
  const total = filasArchivo ? filasArchivo.reduce((s, f) => s + f.total, 0) : Math.round(Number(totalManual) || 0);
  const personas = filasArchivo ? filasArchivo.length : Math.round(Number(personasManual) || 0);
  const listo = Boolean(archivo) && total > 0 && personas > 0;

  async function elegirArchivo(f: File | undefined) {
    setFilasArchivo(null);
    setAviso(null);
    if (!f) return setArchivo(null);
    setArchivo(f.name);
    if (f.name.toLowerCase().endsWith(".csv")) {
      const leidas = leerCsvNomina(await f.text());
      if (leidas) {
        setFilasArchivo(leidas);
        const raros = totalesRaros(leidas);
        if (raros.length) {
          setAviso(
            `Revise ${raros.length === 1 ? "este total, que se sale" : "estos totales, que se salen"} de lo normal: ` +
              raros.map((r) => `${r.nombre} ${fmtPesos(r.total)}`).join("; ") +
              ". Si está mal, corrija el archivo y vuelva a elegirlo.",
          );
        }
      }
      else setAviso("No se encontraron filas con cédula, nombre y total en el CSV. Escriba abajo el total y el número de trabajadores.");
    } else {
      setAviso("Por ahora se lee el contenido de archivos CSV. Para este Excel, escriba abajo el total y el número de trabajadores.");
    }
  }

  /** Plantilla CSV con los trabajadores activos de la mina: solo falta escribir el total devengado de cada uno. */
  function descargarPlantilla() {
    const lineas = ["cedula;nombre;total", ...activos.map((t) => `${t.cedula};${t.nombre.replace(/;/g, ",")};`)];
    // BOM para que Excel abra las tildes bien.
    const blob = new Blob(["﻿" + lineas.join("\r\n") + "\r\n"], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `plantilla-nomina-${mina.nombre.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-")}-${anio}-${String(mes).padStart(2, "0")}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function guardar() {
    if (!archivo || !listo) return;
    setGuardando(true);
    const ok = await datos.subirNomina({ minaId: mina.id, anio, mes, archivo, trabajadores: personas, totalPesos: total });
    setGuardando(false);
    if (!ok) return;
    avisar(
      existente
        ? `Nómina de ${nombreMes(mes)} reemplazada: pasa a la revisión ${existente.revision + 1}.`
        : `Nómina de ${nombreMes(mes)} cargada. El margen ya se recalculó.`,
    );
    onClose();
  }

  return (
    <Dialog
      abierto
      onClose={onClose}
      titulo={`Subir nómina · ${mina.nombre}`}
      descripcion="Archivo CSV (cédula; nombre; total devengado). Con un Excel, escriba a mano el total y el número de trabajadores."
      pie={
        <>
          <Button variante="secundario" onClick={onClose}>
            Cancelar
          </Button>
          <Button disabled={!listo || guardando} onClick={guardar}>
            {guardando ? "Guardando…" : existente ? "Reemplazar nómina" : "Cargar nómina"}
          </Button>
        </>
      }
    >
      <div className="grid gap-4">
        <Field etiqueta="Mes de la nómina">
          {(id) => (
            <Select id={id} value={mesSel} onChange={(e) => setMesSel(e.target.value)} className="capitalize">
              {meses.map((x) => (
                <option key={`${x.anio}-${x.mes}`} value={`${x.anio}-${x.mes}`}>
                  {nombreMes(x.mes)} {x.anio}
                  {x === meses[0] ? " (en curso)" : ""}
                </option>
              ))}
            </Select>
          )}
        </Field>
        {existente && (
          <p className="rounded-lg bg-aviso-suave px-3 py-2 text-sm text-aviso">
            Ya hay una nómina de {nombreMes(mes)} (revisión {existente.revision}). Si sube otra, la reemplaza y queda en la
            revisión {existente.revision + 1}.
          </p>
        )}

        <div className="grid gap-2">
          <span className="text-sm font-medium">Archivo</span>
          <label
            onDragOver={(e) => {
              e.preventDefault();
              setArrastrando(true);
            }}
            onDragLeave={() => setArrastrando(false)}
            onDrop={(e) => {
              e.preventDefault();
              setArrastrando(false);
              void elegirArchivo(e.dataTransfer.files?.[0]);
            }}
            className={cn(
              "flex cursor-pointer flex-wrap items-center gap-3 rounded-xl border-2 border-dashed px-4 py-3.5 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-marca-fuerte",
              arrastrando ? "border-marca bg-marca-suave" : "border-borde-campo/60 hover:bg-stone-50",
            )}
          >
            <input type="file" accept=".csv,.xlsx,.xls" onChange={(e) => elegirArchivo(e.target.files?.[0])} className={cn("sr-only", FOCO)} />
            <span className="inline-flex h-10 items-center gap-2 rounded-lg border border-borde-campo bg-panel px-3.5 text-sm font-semibold">
              <FileUp className="size-4" aria-hidden /> Elegir archivo CSV o Excel
            </span>
            <span className="min-w-0 flex-1 text-sm">
              {archivo ? <strong className="break-all">{archivo}</strong> : <span className="text-tinta-suave">Ningún archivo elegido · o arrástrelo aquí</span>}
            </span>
          </label>
          <div className="flex flex-wrap gap-2">
            <Button variante="fantasma" tamano="sm" onClick={descargarPlantilla}>
              <Download className="size-4" aria-hidden /> Descargar plantilla
            </Button>
          </div>
          {aviso && <p className="text-sm text-aviso">{aviso}</p>}
        </div>

        {archivo && !filasArchivo && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field etiqueta="Total de la nómina del mes (COP)">
              {(id) => (
                <Input id={id} type="number" inputMode="numeric" min={0} step={1} value={totalManual} onChange={(e) => setTotalManual(e.target.value)} />
              )}
            </Field>
            <Field etiqueta="Trabajadores en la nómina">
              {(id) => (
                <Input id={id} type="number" inputMode="numeric" min={0} step={1} value={personasManual} onChange={(e) => setPersonasManual(e.target.value)} />
              )}
            </Field>
          </div>
        )}

        {archivo && filasArchivo && (
          <div className="overflow-hidden rounded-xl border border-linea">
            <p className="border-b border-linea bg-stone-50 px-3 py-2 text-sm">
              <strong>{archivo}</strong> · {filasArchivo.length} trabajadores · total <strong>{fmtPesos(total)}</strong>
            </p>
            <TableWrap titulo="Vista previa de la nómina" className="max-h-56">
              <thead>
                <tr>
                  <Th>Cédula</Th>
                  <Th>Nombre</Th>
                  <Th num>Total devengado</Th>
                </tr>
              </thead>
              <tbody>
                {filasArchivo.map((f) => (
                  <tr key={f.cedula}>
                    <Td className="font-mono text-xs">{f.cedula}</Td>
                    <Td>{f.nombre}</Td>
                    <Td num>{fmtPesos(f.total)}</Td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
          </div>
        )}
      </div>
    </Dialog>
  );
}
