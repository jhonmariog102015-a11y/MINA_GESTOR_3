"use client";

import { useActionState, useEffect, useId, useState } from "react";
import { AlertTriangle, Clock, Eye, EyeOff, Info, Loader2 } from "lucide-react";
import { iniciarSesion, type EstadoIngreso } from "@/server/acciones-sesion";
import { leerRecordado, recordarCorreo } from "@/lib/recordar-ingreso";
import { cn } from "@/lib/cn";

/** Campos del inicio de sesión sobre fondo carbón: texto claro, contorno visible (≥ 3:1) y 48 px de alto. */
const CAMPO_OSCURO =
  "h-12 w-full rounded-md border border-[#8c7a66] bg-[#211c18] px-3.5 text-base text-stone-50 placeholder:text-[#a59f98] outline-none focus-visible:border-marca-claro focus-visible:ring-2 focus-visible:ring-marca-claro/40 disabled:opacity-55 aria-invalid:border-2 aria-invalid:border-[#e07a6a]";
export const FOCO_OSCURO = "outline-none focus-visible:ring-2 focus-visible:ring-marca-claro focus-visible:ring-offset-2 focus-visible:ring-offset-riel";

const hora = (iso: string) => new Date(iso).toLocaleTimeString("es-CO", { hour: "numeric", minute: "2-digit" });

export function FormularioIngreso() {
  const [estado, accion, enviando] = useActionState<EstadoIngreso, FormData>(iniciarSesion, {});
  const id = useId();
  const [verClave, setVerClave] = useState(false);
  const [mayus, setMayus] = useState(false);
  const [olvido, setOlvido] = useState(false);
  // El correo recordado se lee solo en el navegador (en el servidor no hay localStorage).
  const [recordado, setRecordado] = useState<string | null>(null);
  const [recordar, setRecordar] = useState(true);
  useEffect(() => {
    const r = leerRecordado();
    const t = window.setTimeout(() => setRecordado(r?.email ?? null), 0);
    return () => window.clearTimeout(t);
  }, []);

  // Pausa por intentos: el botón vuelve solo cuando pasa la hora.
  // 0 hasta que corre el efecto: la hora real solo se lee en el navegador (no durante el prerender).
  const [ahora, setAhora] = useState(0);
  const enPausa = Boolean(estado.pausaHasta && new Date(estado.pausaHasta).getTime() > ahora);
  useEffect(() => {
    if (!estado.pausaHasta) return;
    const reloj = window.setInterval(() => setAhora(Date.now()), 15_000);
    const t = window.setTimeout(() => setAhora(Date.now()), 0);
    return () => {
      window.clearInterval(reloj);
      window.clearTimeout(t);
    };
  }, [estado.pausaHasta]);

  const conError = Boolean(estado.error) && !enPausa && !enviando;
  const pocosIntentos = estado.intentosRestantes !== undefined && estado.intentosRestantes <= 3;

  return (
    <form
      action={accion}
      onSubmit={(e) => {
        const email = String(new FormData(e.currentTarget).get("email") ?? "").trim();
        if (email) recordarCorreo(email, recordar);
      }}
      className="mt-5 flex flex-col gap-3.5"
      data-entrando={enviando || undefined}
      noValidate
    >
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${id}-correo`} className="text-[15px] font-medium text-stone-100">
          Correo
        </label>
        <input
          id={`${id}-correo`}
          name="email"
          type="email"
          inputMode="email"
          autoComplete="username"
          placeholder="nombre@carbotrans.com"
          defaultValue={estado.email ?? recordado ?? undefined}
          key={recordado ?? "sin-recordar"}
          disabled={enviando}
          required
          // El mensaje dice "correo o contraseña": se marcan los dos, para no dar a entender cuál falló.
          aria-invalid={conError || undefined}
          aria-describedby={conError ? `${id}-error` : undefined}
          className={CAMPO_OSCURO}
        />
        {recordado && !estado.error && <p className="text-[13px] text-stone-400">Último correo usado en este celular</p>}
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${id}-clave`} className={cn("text-[15px] font-medium text-stone-100", enPausa && "opacity-55")}>
          Contraseña
        </label>
        <span className="relative block">
          <input
            id={`${id}-clave`}
            name="password"
            type={verClave ? "text" : "password"}
            autoComplete="current-password"
            disabled={enviando || enPausa}
            required
            aria-invalid={conError || undefined}
            aria-describedby={conError ? `${id}-error` : undefined}
            autoFocus={conError}
            onKeyUp={(e) => setMayus(e.getModifierState("CapsLock"))}
            className={cn(CAMPO_OSCURO, "pr-12")}
          />
          <button
            type="button"
            onClick={() => setVerClave((v) => !v)}
            aria-label={verClave ? "Ocultar contraseña" : "Mostrar contraseña"}
            aria-pressed={verClave}
            disabled={enviando || enPausa}
            className={cn("absolute top-0.5 right-0.5 grid size-11 place-items-center rounded-md text-stone-400 hover:text-stone-100 disabled:opacity-50", FOCO_OSCURO)}
          >
            {verClave ? <EyeOff className="size-5" aria-hidden /> : <Eye className="size-5" aria-hidden />}
          </button>
        </span>
      </div>

      {enPausa && estado.pausaHasta ? (
        <p role="alert" className="flex gap-2 rounded-md bg-[#2a2318] px-3 py-2.5 text-sm leading-5 text-marca-claro">
          <Clock className="mt-0.5 size-[18px] shrink-0" aria-hidden />
          <span>
            Por seguridad, la entrada con este correo está en pausa <strong>hasta las {hora(estado.pausaHasta)}</strong>; mientras tanto puede
            entrar con huella o pedir una contraseña nueva.
          </span>
        </p>
      ) : (
        conError && (
          <p id={`${id}-error`} role="alert" className="flex gap-2 rounded-md bg-[#2e1a17] px-3 py-2.5 text-sm leading-5 text-[#ef9a8c]">
            <AlertTriangle className="mt-0.5 size-[18px] shrink-0" aria-hidden />
            <span>
              {estado.error}
              {pocosIntentos &&
                ` Le ${estado.intentosRestantes === 1 ? "queda 1 intento" : `quedan ${estado.intentosRestantes} intentos`} antes de una pausa de 10 minutos.`}
            </span>
          </p>
        )
      )}
      {mayus && !enPausa && (
        <p className="-mt-1 flex items-center gap-2 text-sm text-marca-claro">
          <Info className="size-[18px] shrink-0" aria-hidden /> Bloq Mayús está activado.
        </p>
      )}

      <div className="-mt-1 flex flex-wrap items-center justify-between gap-x-3">
        <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-stone-100">
          <input type="checkbox" checked={recordar} onChange={(e) => setRecordar(e.target.checked)} className="size-5 accent-[#c9a24a]" />
          Recordar este correo
        </label>
        <button
          type="button"
          onClick={() => setOlvido((v) => !v)}
          aria-expanded={olvido}
          className={cn("min-h-11 text-sm font-semibold text-marca-claro underline underline-offset-2", FOCO_OSCURO)}
        >
          ¿Olvidó la contraseña?
        </button>
      </div>
      {olvido && (
        <p role="status" className="-mt-2 rounded-md bg-[#2a2318] px-3 py-2.5 text-sm leading-5 text-stone-200">
          Pídale una contraseña nueva al administrador de su mina: la cambia desde Usuarios y se la entrega.
        </p>
      )}

      <button
        type="submit"
        disabled={enviando || enPausa}
        className={cn(
          "flex h-[50px] items-center justify-center gap-2.5 rounded-md text-base",
          enPausa
            ? "bg-[#241f19] font-semibold text-[#eadfc8]/60"
            : "bg-marca font-bold text-riel hover:bg-marca-hover disabled:bg-[#6b5a32] disabled:text-[#efe5cf]",
          FOCO_OSCURO,
        )}
      >
        {enviando && <Loader2 className="size-5 animate-spin" aria-hidden />}
        {enviando ? "Entrando…" : enPausa && estado.pausaHasta ? `Entrar · disponible a las ${hora(estado.pausaHasta)}` : "Entrar"}
      </button>
    </form>
  );
}
