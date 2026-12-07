"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/fields";
import { useAviso } from "@/components/ui/toast";
import { cambiarMiContrasena, restablecerContrasena } from "@/server/acciones";
import type { Resultado } from "@/lib/resultado";

const MINIMO = 10;

/** Llama una acción y muestra su error, o el de conexión. Devuelve true si salió bien. */
async function intentar(llamada: () => Promise<Resultado<true>>, avisar: (m: string, tipo?: "info" | "error") => void) {
  try {
    const r = await llamada();
    if (!r.ok) avisar(r.error, "error");
    return r.ok;
  } catch {
    avisar("No hubo conexión con el servidor. Revise el internet e intente de nuevo.", "error");
    return false;
  }
}

/** El usuario cambia su propia contraseña. */
export function CambiarContrasenaDialog({ onClose }: { onClose: () => void }) {
  const avisar = useAviso();
  const [actual, setActual] = useState("");
  const [nueva, setNueva] = useState("");
  const [repetida, setRepetida] = useState("");
  const [guardando, setGuardando] = useState(false);
  const noCoinciden = repetida.length > 0 && nueva !== repetida;
  const valido = actual.length > 0 && nueva.length >= MINIMO && nueva === repetida;

  async function guardar() {
    setGuardando(true);
    const ok = await intentar(() => cambiarMiContrasena(actual, nueva), avisar);
    setGuardando(false);
    if (ok) {
      avisar("Contraseña cambiada. Si tenía la sesión abierta en otro equipo, allá tendrá que volver a entrar.");
      onClose();
    }
  }

  return (
    <Dialog
      abierto
      onClose={onClose}
      titulo="Cambiar contraseña"
      descripcion="Use una contraseña que no use en otras páginas."
      pie={
        <>
          <Button variante="secundario" onClick={onClose}>Cancelar</Button>
          <Button disabled={!valido || guardando} onClick={guardar}>
            {guardando ? "Guardando…" : "Cambiar contraseña"}
          </Button>
        </>
      }
    >
      <form
        className="grid gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (valido && !guardando) void guardar();
        }}
      >
        <Field etiqueta="Contraseña actual">
          {(id) => <Input id={id} type="password" autoComplete="current-password" value={actual} onChange={(e) => setActual(e.target.value)} />}
        </Field>
        <Field etiqueta="Contraseña nueva" ayuda={`Mínimo ${MINIMO} caracteres.`}>
          {(id) => <Input id={id} type="password" autoComplete="new-password" value={nueva} onChange={(e) => setNueva(e.target.value)} />}
        </Field>
        <Field etiqueta="Repita la contraseña nueva" ayuda={noCoinciden ? "No coincide con la contraseña nueva." : undefined}>
          {(id) => (
            <Input
              id={id}
              type="password"
              autoComplete="new-password"
              aria-invalid={noCoinciden}
              value={repetida}
              onChange={(e) => setRepetida(e.target.value)}
            />
          )}
        </Field>
        <button type="submit" hidden aria-hidden tabIndex={-1} />
      </form>
    </Dialog>
  );
}

/** El administrador le asigna una contraseña nueva a otro usuario que la olvidó. */
export function RestablecerContrasenaDialog({ usuario, onClose }: { usuario: { id: string; nombre: string }; onClose: () => void }) {
  const avisar = useAviso();
  const [nueva, setNueva] = useState("");
  const [guardando, setGuardando] = useState(false);

  async function guardar() {
    setGuardando(true);
    const ok = await intentar(() => restablecerContrasena(usuario.id, nueva), avisar);
    setGuardando(false);
    if (ok) {
      avisar(`Contraseña de ${usuario.nombre} restablecida. Entréguesela por un medio seguro y pídale que la cambie al entrar.`);
      onClose();
    }
  }

  return (
    <Dialog
      abierto
      onClose={onClose}
      titulo={`Restablecer contraseña de ${usuario.nombre}`}
      descripcion="Sus sesiones abiertas se cierran, sus huellas se quitan y tendrá que entrar con la contraseña nueva."
      pie={
        <>
          <Button variante="secundario" onClick={onClose}>Cancelar</Button>
          <Button disabled={nueva.length < MINIMO || guardando} onClick={guardar}>
            {guardando ? "Guardando…" : "Restablecer"}
          </Button>
        </>
      }
    >
      <Field etiqueta="Contraseña nueva" ayuda={`Mínimo ${MINIMO} caracteres.`}>
        {(id) => <Input id={id} type="password" autoComplete="new-password" value={nueva} onChange={(e) => setNueva(e.target.value)} />}
      </Field>
    </Dialog>
  );
}
