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

/** Campo de texto corregible (por ejemplo, la placa del despacho). */
export interface CampoTextoCorreccion {
  clave: string;
  etiqueta: string;
  valor: string;
  mayusculas?: boolean;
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
  textos = [],
  onGuardar,
}: {
  abierto: boolean;
  onClose: () => void;
  titulo: string;
  revisionActual: number;
  campos: CampoCorreccion[];
  textos?: CampoTextoCorreccion[];
  onGuardar: (valores: Record<string, number>, motivo: string, textos: Record<string, string>) => Promise<boolean>;
}) {
  const [valores, setValores] = useState<Record<string, number>>(() =>
    Object.fromEntries(campos.map((c) => [c.clave, c.valor])),
  );
  // Las cifras se escriben con coma decimal, como en el resto de la app («49,6», no «49.6»).
  const [crudos, setCrudos] = useState<Record<string, string>>(() =>
    Object.fromEntries(campos.map((c) => [c.clave, c.valor.toLocaleString("es-CO", { maximumFractionDigits: 3, useGrouping: false })])),
  );
  const [valoresTexto, setValoresTexto] = useState<Record<string, string>>(() => Object.fromEntries(textos.map((c) => [c.clave, c.valor])));
  const [motivo, setMotivo] = useState("");
  const [guardando, setGuardando] = useState(false);
  const cambio = campos.some((c) => valores[c.clave] !== c.valor) || textos.some((c) => valoresTexto[c.clave].trim() !== c.valor);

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
              const limpios = Object.fromEntries(Object.entries(valoresTexto).map(([k, v]) => [k, v.trim()]));
              const ok = await onGuardar(valores, motivo.trim(), limpios);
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
                  type="text"
                  inputMode={(c.paso ?? 1) < 1 ? "decimal" : "numeric"}
                  value={crudos[c.clave]}
                  onChange={(e) => {
                    const limpio = e.target.value.replace(/[^\d,.]/g, "").replace(".", ",");
                    setCrudos((v) => ({ ...v, [c.clave]: limpio }));
                    setValores((v) => ({ ...v, [c.clave]: Number(limpio.replace(",", ".")) || 0 }));
                  }}
                  className="tabular-nums"
                />
              )}
            </Field>
          ))}
          {textos.map((c) => (
            <Field key={c.clave} etiqueta={c.etiqueta}>
              {(id) => (
                <Input
                  id={id}
                  value={valoresTexto[c.clave]}
                  className={c.mayusculas ? "uppercase" : undefined}
                  onChange={(e) => setValoresTexto((v) => ({ ...v, [c.clave]: c.mayusculas ? e.target.value.toUpperCase() : e.target.value }))}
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
