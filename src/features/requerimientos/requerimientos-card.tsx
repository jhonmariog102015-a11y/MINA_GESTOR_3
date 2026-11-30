"use client";

import { useState } from "react";
import { ExternalLink, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/fields";
import { TableWrap, Td, Th } from "@/components/ui/table";
import { useAviso } from "@/components/ui/toast";
import { useDatos } from "@/lib/datos/store";
import { useSesion } from "@/lib/datos/sesion";
import { situacionPlazo, type SituacionPlazo } from "@/lib/calculos";
import { fechaLarga } from "@/lib/fechas";
import { puedeGestionarRequerimientos } from "@/lib/permisos";
import type { EstadoRequerimiento, RequerimientoANM } from "@/lib/types";

export const ETIQUETA_ESTADO_REQ: Record<EstadoRequerimiento, string> = {
  PENDIENTE: "Pendiente",
  EN_CURSO: "En curso",
  CUMPLIDO: "Cumplido",
  POR_VERIFICAR: "Por verificar",
};

const TONO_ESTADO = { PENDIENTE: "acopio", EN_CURSO: "info", CUMPLIDO: "exito", POR_VERIFICAR: "neutro" } as const;

export function PlazoBadge({ situacion, vence }: { situacion: SituacionPlazo; vence?: string }) {
  if (!vence) return <span className="text-tinta-suave">Sin plazo</span>;
  const texto = fechaLarga(vence);
  if (situacion === "VENCIDO") return <Badge tono="peligro">Vencido · {texto}</Badge>;
  if (situacion === "POR_VENCER") return <Badge tono="acopio">Vence {texto}</Badge>;
  return <span className="text-tinta-suave">{texto}</span>;
}

/** Requerimientos de la autoridad minera de un título, o solo los de una mina. */
export function RequerimientosCard({ tituloId, minaId }: { tituloId: string; minaId?: string }) {
  const datos = useDatos();
  const { rol } = useSesion();
  const [nuevo, setNuevo] = useState(false);
  const editor = puedeGestionarRequerimientos(rol);
  const minasTitulo = datos.minas.filter((m) => m.tituloId === tituloId);
  const lista = datos.requerimientos
    .filter((r) => r.tituloId === tituloId && (!minaId || r.minaId === minaId || !r.minaId))
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
  const abiertos = lista.filter((r) => r.estado !== "CUMPLIDO").length;
  const desdeANM = lista.some((r) => r.fuente);

  return (
    <Card>
      <CardHeader
        titulo="Requerimientos de la autoridad minera"
        descripcion={`${abiertos} abiertos de ${lista.length}${minaId ? " para esta mina y el título" : ""}`}
        accion={
          editor && (
            <Button tamano="sm" onClick={() => setNuevo(true)}>
              <Plus className="size-4" aria-hidden /> Nuevo
            </Button>
          )
        }
      />
      {lista.length === 0 ? (
        <p className="py-10 text-center text-sm text-tinta-suave">No hay requerimientos registrados.</p>
      ) : (
        <TableWrap titulo="Requerimientos de la autoridad minera">
          <thead>
            <tr>
              <Th>Requerimiento</Th>
              {!minaId && <Th>Mina</Th>}
              <Th>Acto</Th>
              <Th>Plazo</Th>
              <Th>Estado</Th>
            </tr>
          </thead>
          <tbody>
            {lista.map((r) => (
              <FilaRequerimiento key={r.id} r={r} mostrarMina={!minaId} editor={editor} />
            ))}
          </tbody>
        </TableWrap>
      )}
      {desdeANM && (
        <p className="border-t border-linea px-4 py-3 text-xs text-tinta-suave sm:px-5">
          Los que tienen enlace se tomaron de publicaciones de la ANM de 2022 y 2023. Verifique su estado actual en el
          expediente del título antes de cerrarlos.
        </p>
      )}

      {nuevo && (
        <NuevoRequerimientoDialog
          tituloId={tituloId}
          minaFija={minaId}
          minas={minasTitulo.map((m) => ({ id: m.id, nombre: m.nombre }))}
          onClose={() => setNuevo(false)}
        />
      )}
    </Card>
  );
}

function FilaRequerimiento({ r, mostrarMina, editor }: { r: RequerimientoANM; mostrarMina: boolean; editor: boolean }) {
  const datos = useDatos();
  const mina = r.minaId ? datos.minas.find((m) => m.id === r.minaId) : null;
  return (
    <tr className="align-top hover:bg-stone-50">
      <th scope="row" className="min-w-64 border-b border-linea px-3 py-2.5 text-left font-normal whitespace-normal">
        <p className="font-medium">{r.descripcion}</p>
        {r.norma && <p className="mt-0.5 text-xs text-tinta-suave">{r.norma}</p>}
      </th>
      {mostrarMina && <Td className="text-tinta-suave">{mina?.nombre ?? "Todo el título"}</Td>}
      <Td>
        <p>{r.acto}</p>
        <p className="text-xs text-tinta-suave">
          {fechaLarga(r.fecha)}
          {r.fuente && (
            <>
              {" · "}
              <a href={r.fuente} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 text-marca-fuerte hover:underline">
                ANM <ExternalLink className="size-3" aria-hidden />
              </a>
            </>
          )}
        </p>
      </Td>
      <Td>
        <PlazoBadge situacion={situacionPlazo(r, datos.hoy)} vence={r.vence} />
      </Td>
      <Td>
        {editor ? (
          <Select
            aria-label="Estado del requerimiento"
            value={r.estado}
            onChange={(e) => datos.cambiarEstadoRequerimiento(r.id, e.target.value as EstadoRequerimiento)}
            className="h-8 w-36"
          >
            {(Object.keys(ETIQUETA_ESTADO_REQ) as EstadoRequerimiento[]).map((e) => (
              <option key={e} value={e}>
                {ETIQUETA_ESTADO_REQ[e]}
              </option>
            ))}
          </Select>
        ) : (
          <Badge tono={TONO_ESTADO[r.estado]}>{ETIQUETA_ESTADO_REQ[r.estado]}</Badge>
        )}
      </Td>
    </tr>
  );
}

function NuevoRequerimientoDialog({
  tituloId,
  minaFija,
  minas,
  onClose,
}: {
  tituloId: string;
  minaFija?: string;
  minas: { id: string; nombre: string }[];
  onClose: () => void;
}) {
  const datos = useDatos();
  const avisar = useAviso();
  const [guardando, setGuardando] = useState(false);
  const [form, setForm] = useState({
    minaId: minaFija ?? "",
    acto: "",
    fecha: datos.hoy,
    descripcion: "",
    norma: "",
    vence: "",
  });
  const cambiar = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));
  const valido = form.acto.trim().length > 2 && form.descripcion.trim().length > 5;

  return (
    <Dialog
      abierto
      onClose={onClose}
      titulo="Nuevo requerimiento"
      descripcion="Lo que pide la ANM en una visita de fiscalización o un auto."
      pie={
        <>
          <Button variante="secundario" onClick={onClose}>Cancelar</Button>
          <Button
            disabled={!valido || guardando}
            onClick={async () => {
              setGuardando(true);
              const ok = await datos.agregarRequerimiento({
                tituloId,
                minaId: form.minaId || undefined,
                acto: form.acto.trim(),
                fecha: form.fecha,
                descripcion: form.descripcion.trim(),
                norma: form.norma.trim() || undefined,
                vence: form.vence || undefined,
              });
              setGuardando(false);
              if (ok) {
                avisar("Requerimiento agregado.");
                onClose();
              }
            }}
          >
            {guardando ? "Guardando…" : "Guardar"}
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Field etiqueta="Mina">
            {(id) => (
              <Select id={id} value={form.minaId} onChange={cambiar("minaId")} disabled={Boolean(minaFija)}>
                <option value="">Todo el título</option>
                {minas.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nombre}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>
        <Field etiqueta="Acto administrativo">{(id) => <Input id={id} value={form.acto} onChange={cambiar("acto")} placeholder="Ej. Auto GSC-ZC N.º 1269" />}</Field>
        <Field etiqueta="Fecha del acto">{(id) => <Input id={id} type="date" value={form.fecha} onChange={cambiar("fecha")} />}</Field>
        <div className="sm:col-span-2">
          <Field etiqueta="Qué se exige">{(id) => <Textarea id={id} rows={3} value={form.descripcion} onChange={cambiar("descripcion")} />}</Field>
        </div>
        <Field etiqueta="Norma (opcional)">{(id) => <Input id={id} value={form.norma} onChange={cambiar("norma")} placeholder="Ej. Decreto 1886 de 2015" />}</Field>
        <Field etiqueta="Fecha límite (opcional)">{(id) => <Input id={id} type="date" value={form.vence} onChange={cambiar("vence")} />}</Field>
      </div>
    </Dialog>
  );
}
