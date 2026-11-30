"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/fields";
import { iniciarSesion, type EstadoIngreso } from "@/server/acciones-sesion";

export function FormularioIngreso() {
  const [estado, accion, enviando] = useActionState<EstadoIngreso, FormData>(iniciarSesion, {});
  return (
    <form action={accion} className="mt-6 flex flex-col gap-4" noValidate>
      <Field etiqueta="Correo">
        {(id) => (
          <Input
            id={id}
            name="email"
            type="email"
            inputMode="email"
            autoComplete="username"
            placeholder="nombre@carbotrans.com"
            defaultValue={estado.email}
            required
          />
        )}
      </Field>
      <Field etiqueta="Contraseña">
        {(id) => <Input id={id} name="password" type="password" autoComplete="current-password" required />}
      </Field>
      {estado.error && (
        <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800">
          {estado.error}
        </p>
      )}
      <Button type="submit" tamano="lg" disabled={enviando}>
        {enviando ? "Entrando…" : "Entrar"}
      </Button>
    </form>
  );
}
