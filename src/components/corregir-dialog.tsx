"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Textarea } from "@/components/ui/fields";

export interface CampoCorreccion {
  clave: string;
  etiqueta: string;
  valor: number;
  paso?: number;
}

/**
 * Diálogo para corregir un registro. Pide el motivo, que queda en el historial,
 * y al guardar el registro pasa a la revisión siguiente.
 */
export function CorregirDialog({
  abierto,
  onClose,
  titulo,
  revisionActual,
  campos,
  onGuardar,
}: {
  abierto: boolean;
  onClose: () => void;
  titulo: string;
  revisionActual: number;
  campos: CampoCorreccion[];
  onGuardar: (valores: Record<string, number>, motivo: string) => Promise<boolean>;
}) {
  const [valores, setValores] = useState<Record<string, number>>(() =>
    Object.fromEntries(campos.map((c) => [c.clave, c.valor])),
  );
  const [motivo, setMotivo] = useState("");
  const [guardando, setGuardando] = useState(false);
  const cambio = campos.some((c) => valores[c.clave] !== c.valor);

  return (
    <Dialog
      abierto={abierto}
      onClose={onClose}
      titulo={titulo}
      descripcion={`Al guardar pasa de la revisión ${revisionActual} a la ${revisionActual + 1}.`}
      pie={
        <>
          <Button variante="secundario" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            disabled={!cambio || motivo.trim().length < 3 || guardando}
            onClick={async () => {
              setGuardando(true);
              const ok = await onGuardar(valores, motivo.trim());
              setGuardando(false);
              if (ok) onClose();
            }}
          >
            {guardando ? "Guardando…" : "Guardar corrección"}
          </Button>
        </>
      }
    >
      <div className="grid gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          {campos.map((c) => (
            <Field key={c.clave} etiqueta={c.etiqueta}>
              {(id) => (
                <Input
                  id={id}
                  type="number"
                  inputMode="decimal"
                  step={c.paso ?? 1}
                  min={0}
                  value={valores[c.clave]}
                  onChange={(e) => setValores((v) => ({ ...v, [c.clave]: Number(e.target.value) }))}
                />
              )}
            </Field>
          ))}
        </div>
        <Field etiqueta="Motivo de la corrección" ayuda="Queda guardado en el historial del registro.">
          {(id) => <Textarea id={id} rows={2} value={motivo} onChange={(e) => setMotivo(e.target.value)} />}
        </Field>
      </div>
    </Dialog>
  );
}
