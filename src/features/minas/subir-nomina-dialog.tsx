"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select } from "@/components/ui/fields";
import { TableWrap, Td, Th } from "@/components/ui/table";
import { useAviso } from "@/components/ui/toast";
import { useDatos } from "@/lib/datos/store";
import { mesesRecientes, nombreMes } from "@/lib/fechas";
import { fmtPesos } from "@/lib/formato";
import type { Mina, Trabajador } from "@/lib/types";

interface FilaNomina {
  cedula: string;
  nombre: string;
  total: number;
}

/**
 * Lee un CSV de nómina con columnas cédula, nombre y total devengado (separadas por ; o ,).
 * La primera fila puede ser el encabezado. Devuelve null si no encuentra filas válidas.
 */
function leerCsv(texto: string): FilaNomina[] | null {
  const lineas = texto.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const separador = lineas[0]?.includes(";") ? ";" : ",";
  const filas: FilaNomina[] = [];
  for (const linea of lineas) {
    const celdas = linea.split(separador).map((c) => c.trim().replace(/^"|"$/g, ""));
    if (celdas.length < 3) continue;
    const total = Number(celdas[celdas.length - 1].replace(/[$\s.]/g, "").replace(",", "."));
    if (!/^\d{5,12}$/.test(celdas[0]) || !Number.isFinite(total)) continue; // encabezado u otra fila
    filas.push({ cedula: celdas[0], nombre: celdas[1], total: Math.round(total) });
  }
  return filas.length ? filas : null;
}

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
  const [mesSel, setMesSel] = useState(`${meses[0].anio}-${meses[0].mes}`);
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
      const leidas = leerCsv(await f.text());
      if (leidas) setFilasArchivo(leidas);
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
      descripcion="Archivo CSV (cédula; nombre; total devengado) o Excel con la plantilla de nómina."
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
                </option>
              ))}
            </Select>
          )}
        </Field>
        {existente && (
          <p className="rounded-lg bg-acopio-suave px-3 py-2 text-sm text-amber-900">
            Ya hay una nómina de {nombreMes(mes)} (revisión {existente.revision}). Si sube otra, la reemplaza y queda en la
            revisión {existente.revision + 1}.
          </p>
        )}

        <div className="grid gap-2">
          <Field etiqueta="Archivo">
            {(id) => (
              <input
                id={id}
                type="file"
                accept=".csv,.xlsx,.xls"
                onChange={(e) => elegirArchivo(e.target.files?.[0])}
                className="block w-full text-sm file:mr-3 file:h-9 file:rounded-lg file:border-0 file:bg-stone-100 file:px-3 file:text-sm file:font-medium hover:file:bg-stone-200"
              />
            )}
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button variante="fantasma" tamano="sm" onClick={descargarPlantilla}>
              <Download className="size-4" aria-hidden /> Descargar plantilla
            </Button>
          </div>
          {aviso && <p className="text-xs text-amber-800">{aviso}</p>}
        </div>

        {archivo && !filasArchivo && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field etiqueta="Total de la nómina del mes (COP)">
              {(id) => (
                <Input id={id} type="number" inputMode="numeric" min={0} step={1000} value={totalManual} onChange={(e) => setTotalManual(e.target.value)} />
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
