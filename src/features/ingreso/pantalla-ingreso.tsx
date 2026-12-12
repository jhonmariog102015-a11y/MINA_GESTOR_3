"use client";

import { useEffect, useState } from "react";
import { Lock } from "lucide-react";
import { correoOculto, leerRecordado, olvidarRecordado, type Recordado } from "@/lib/recordar-ingreso";
import { useHuellaDisponible } from "@/lib/use-huella";
import { cn } from "@/lib/cn";
import { BotonHuella } from "./boton-huella";
import { FOCO_OSCURO, FormularioIngreso } from "./formulario-ingreso";

/**
 * Inicio de sesión. Si este celular recuerda a la persona y ella activó la huella aquí, la saluda y le
 * ofrece la huella primero; si no, muestra el formulario con la huella como segunda opción.
 */
export function PantallaIngreso({ aviso }: { aviso?: React.ReactNode }) {
  const huella = useHuellaDisponible();
  const [recordado, setRecordado] = useState<Recordado | null>(null);
  const [conClave, setConClave] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setRecordado(leerRecordado()), 0);
    return () => window.clearTimeout(t);
  }, []);

  const saludo = huella && !conClave && recordado?.nombre && recordado.huella;
  const ayuda = <p className="text-center text-[13px] leading-[18px] text-stone-400">¿No puede entrar? Hable con el administrador de su mina.</p>;

  if (saludo) {
    return (
      <div className="flex flex-col gap-3.5">
        <div>
          <h1 className="font-display text-2xl leading-[30px] font-bold text-white">Hola, {recordado.nombre}</h1>
          <p className="mt-1 text-[15px] leading-[22px] text-stone-400">
            {correoOculto(recordado.email)} ·{" "}
            <button
              type="button"
              onClick={() => {
                olvidarRecordado();
                setRecordado(null);
              }}
              className={cn("font-semibold text-marca-claro underline underline-offset-2", FOCO_OSCURO)}
            >
              ¿No es usted?
            </button>
            <br />
            Entre con su huella, sin escribir la contraseña.
          </p>
        </div>
        {aviso}
        <BotonHuella principal />
        <div className="flex items-center gap-3 text-[13px] text-stone-400" aria-hidden>
          <span className="h-px flex-1 bg-[#3a322a]" />o<span className="h-px flex-1 bg-[#3a322a]" />
        </div>
        <button
          type="button"
          onClick={() => setConClave(true)}
          className={cn(
            "flex h-[50px] items-center justify-center gap-2.5 rounded-md border border-[#8c7a66] text-base font-semibold text-marca-claro hover:bg-white/5",
            // Si el lector tarda, la contraseña pasa a ser el camino principal.
            "[body:has([data-huella-lenta])_&]:border-marca [body:has([data-huella-lenta])_&]:bg-marca [body:has([data-huella-lenta])_&]:font-bold [body:has([data-huella-lenta])_&]:text-riel",
            FOCO_OSCURO,
          )}
        >
          <Lock className="size-5" aria-hidden /> Entrar con la contraseña
        </button>
        {ayuda}
      </div>
    );
  }

  return (
    <div className="flex flex-col">
      <h1 className="font-display text-2xl leading-[30px] font-bold text-white">Entrar a Mina Gestor</h1>
      <p className="mt-1 text-[15px] leading-[22px] text-stone-400">Use el correo y la contraseña que le asignaron.</p>
      {aviso}
      <FormularioIngreso />
      <div className="mt-3.5 flex flex-col gap-3.5">
        <BotonHuella />
        {ayuda}
      </div>
    </div>
  );
}
