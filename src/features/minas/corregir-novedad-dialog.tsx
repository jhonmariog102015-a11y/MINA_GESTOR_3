"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Select, Textarea } from "@/components/ui/fields";
import { FechaEscrita } from "@/components/ui/fecha-escrita";
import { useDatos } from "@/lib/datos/store";
import { permite } from "@/lib/estado-mina";
import { ORDEN_TIPOS_NOVEDAD, etiquetaTipoNovedad } from "@/lib/tipo-novedad";
import type { NovedadTurno, TipoNovedad } from "@/lib/types";

/**
 * Corregir o borrar una novedad de turno (solo administración). Sirve, por ejemplo, cuando quedó en la mina
 * o el turno equivocados. Lo que había antes y el motivo quedan en el registro de actividad.
 */
export function CorregirNovedadDialog({ novedad, onClose }: { novedad: NovedadTurno; onClose: () => void }) {
  const datos = useDatos();
  const minas = datos.minas.filter((m) => m.id === novedad.minaId || permite(m.estado, "novedades"));
  const [minaId, setMinaId] = useState(novedad.minaId);
  const [fecha, setFecha] = useState(novedad.fecha);
  const [turno, setTurno] = useState<1 | 2 | 3>(novedad.turno);
  const [tipo, setTipo] = useState<TipoNovedad>(novedad.tipo);
  const [descripcion, setDescripcion] = useState(novedad.descripcion);
  const [motivo, setMotivo] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [confirmarBorrar, setConfirmarBorrar] = useState(false);
  const cambio =
    minaId !== novedad.minaId || fecha !== novedad.fecha || turno !== novedad.turno || tipo !== novedad.tipo || descripcion.trim() !== novedad.descripcion;
  const motivoListo = motivo.trim().length >= 3;

  async function guardar(accion: () => Promise<boolean>) {
    setGuardando(true);
    const ok = await accion();
    setGuardando(false);
    if (ok) onClose();
  }

  return (
    <Dialog
      abierto
      onClose={onClose}
      titulo="Corregir novedad de turno"
      descripcion="Lo que había antes y el motivo quedan en el registro de actividad."
      pie={
        confirmarBorrar ? (
          // Confirmar el borrado ocupa todo el pie: no se mezcla con Guardar.
          <div className="flex w-full flex-wrap items-center gap-2">
            <span className="mr-auto text-sm font-medium text-error">¿Borrar esta novedad? No se puede deshacer.</span>
            <Button variante="secundario" onClick={() => setConfirmarBorrar(false)}>
              No, volver
            </Button>
            <Button variante="peligro" disabled={guardando} onClick={() => void guardar(() => datos.borrarNovedad(novedad.id, motivo.trim()))}>
              {guardando ? "Borrando…" : "Sí, borrar"}
            </Button>
          </div>
        ) : (
          <>
            <Button
              variante="secundario"
              className="mr-auto text-error"
              disabled={!motivoListo || guardando}
              title={motivoListo ? undefined : "Escriba primero el motivo"}
              onClick={() => setConfirmarBorrar(true)}
            >
              Borrar…
            </Button>
            <Button variante="secundario" onClick={onClose}>
              Cancelar
            </Button>
            <Button
              disabled={!cambio || !motivoListo || descripcion.trim().length < 3 || guardando}
              onClick={() =>
                guardar(() => datos.corregirNovedad(novedad.id, { minaId, fecha, turno, tipo, descripcion: descripcion.trim() }, motivo.trim()))
              }
            >
              {guardando ? "Guardando…" : "Guardar corrección"}
            </Button>
          </>
        )
      }
    >
      <div className="grid gap-4">
        <Field etiqueta="Mina">
          {(id) => (
            <Select id={id} value={minaId} onChange={(e) => setMinaId(e.target.value)}>
              {minas.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nombre}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <FechaEscrita etiqueta="Fecha" valor={fecha} max={datos.hoy} hoy={datos.hoy} onChange={setFecha} />
          <Field etiqueta="Turno">
            {(id) => (
              <Select id={id} value={turno} onChange={(e) => setTurno(Number(e.target.value) as 1 | 2 | 3)}>
                {[1, 2, 3].map((t) => (
                  <option key={t} value={t}>
                    Turno {t}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>
        <Field etiqueta="Tipo de novedad">
          {(id) => (
            <Select id={id} value={tipo} onChange={(e) => setTipo(e.target.value as TipoNovedad)}>
              {ORDEN_TIPOS_NOVEDAD.map((t) => (
                <option key={t} value={t}>
                  {etiquetaTipoNovedad(t)}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field etiqueta="¿Qué pasó?">
          {(id) => <Textarea id={id} rows={3} maxLength={1000} value={descripcion} onChange={(e) => setDescripcion(e.target.value)} />}
        </Field>
        <Field etiqueta="Motivo de la corrección o del borrado">
          {(id) => <Textarea id={id} rows={2} value={motivo} onChange={(e) => setMotivo(e.target.value)} />}
        </Field>
      </div>
    </Dialog>
  );
}
