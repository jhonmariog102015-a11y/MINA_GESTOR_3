"use client";

import { useState } from "react";
import { KeyRound, Plus } from "lucide-react";
import { RestablecerContrasenaDialog } from "@/components/contrasena-dialogs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select } from "@/components/ui/fields";
import { TableWrap, Td, Th } from "@/components/ui/table";
import { useAviso } from "@/components/ui/toast";
import { PageHeader, Restringido } from "@/components/layout/page-header";
import { useDatos } from "@/lib/datos/store";
import { momentoCorto } from "@/lib/fechas";
import { useSesion } from "@/lib/datos/sesion";
import { DESCRIPCION_ROL, ETIQUETA_ROL, etiquetaRolDe, puedeGestionarUsuarios } from "@/lib/permisos";
import type { EntradaUsuario } from "@/lib/entradas";
import type { Rol } from "@/lib/types";

// El rol es un dato, no una alerta: todos en el tono neutro (el texto ya dice cuál es).
const TONO_ROL = { SUPERADMIN: "neutro", ADMIN: "neutro", VISUALIZADOR: "neutro", OPERADOR: "neutro" } as const;


export function UsuariosView() {
  const datos = useDatos();
  const { usuario: yo } = useSesion();
  const avisar = useAviso();
  const [nuevo, setNuevo] = useState(false);
  const [restablecer, setRestablecer] = useState<{ id: string; nombre: string } | null>(null);
  const [roles, setRoles] = useState(false);

  async function alternarActivo(id: string, nombre: string, activo: boolean) {
    // Desactivar cierra las sesiones de la persona al instante: se confirma para no sacar a un encargado en turno.
    if (!activo && !window.confirm(`¿Desactivar a ${nombre}? No podrá entrar y sus sesiones abiertas se cierran ya.`)) return;
    if (await datos.cambiarActivoUsuario(id, activo)) {
      avisar(activo ? `${nombre} puede volver a entrar.` : `${nombre} quedó inactivo: ya no puede entrar y sus sesiones se cerraron.`, "info", {
        etiqueta: "Deshacer",
        alHacer: () => void datos.cambiarActivoUsuario(id, !activo),
      });
    }
  }

  return (
    <Restringido permitido={puedeGestionarUsuarios}>
      <PageHeader
        titulo="Usuarios"
        descripcion={
          <>
            Quién entra a la página.{" "}
            <button type="button" onClick={() => setRoles(true)} className="font-semibold text-marca-fuerte underline">
              ¿Qué puede hacer cada rol?
            </button>
          </>
        }
        acciones={
          <Button onClick={() => setNuevo(true)}>
            <Plus className="size-4" aria-hidden /> Nuevo usuario
          </Button>
        }
      />

      <Card>
        <TableWrap titulo="Usuarios de la página">
          <thead>
            <tr>
              <Th>Nombre y correo</Th>
              <Th>Rol y cargo</Th>
              <Th>Mina asignada</Th>
              <Th>Último ingreso</Th>
              <Th>Estado</Th>
              <Th>
                <span className="sr-only">Contraseña</span>
              </Th>
            </tr>
          </thead>
          <tbody>
            {datos.usuarios.map((u) => {
              const bloqueado = u.id === yo.id || (u.rol === "SUPERADMIN" && yo.rol !== "SUPERADMIN");
              return (
                <tr key={u.id} className={u.activo ? "hover:bg-stone-50" : "bg-stone-50 text-tinta-suave"}>
                  <th scope="row" className="border-b border-linea px-3 py-2.5 text-left font-medium whitespace-nowrap">
                    {u.nombre}
                    {u.id === yo.id && <span className="ml-1.5 text-xs font-normal text-tinta-suave">(usted)</span>}
                    <span className="block text-[13px] font-normal text-tinta-suave">{u.email}</span>
                  </th>
                  <Td>
                    <Badge tono={TONO_ROL[u.rol]}>{etiquetaRolDe(u.rol, u.minaId)}</Badge>
                    {u.cargo.trim().toLowerCase() !== etiquetaRolDe(u.rol, u.minaId).toLowerCase() && (
                      <span className="mt-0.5 block text-[13px] text-tinta-suave">{u.cargo}</span>
                    )}
                  </Td>
                  <Td className="text-tinta-suave">{u.minaId ? datos.minas.find((m) => m.id === u.minaId)?.nombre ?? "—" : "—"}</Td>
                  <Td className="text-tinta-suave">{u.ultimoIngreso ? momentoCorto(u.ultimoIngreso, datos.hoy) : "Nunca"}</Td>
                  <Td>
                    <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        className="size-5 accent-[var(--color-tinta)]"
                        checked={u.activo}
                        disabled={bloqueado}
                        onChange={(e) => alternarActivo(u.id, u.nombre, e.target.checked)}
                        aria-label={`${u.activo ? "Desactivar" : "Activar"} a ${u.nombre}`}
                      />
                      {u.activo ? "Activo" : "Desactivado"}
                    </label>
                  </Td>
                  <Td>
                    {!bloqueado && (
                      <Button variante="fantasma" tamano="sm" onClick={() => setRestablecer({ id: u.id, nombre: u.nombre })}>
                        <KeyRound className="size-4" aria-hidden /> Restablecer contraseña
                      </Button>
                    )}
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </TableWrap>
      </Card>

      {nuevo && <NuevoUsuarioDialog esSuperadmin={yo.rol === "SUPERADMIN"} onClose={() => setNuevo(false)} />}
      {restablecer && <RestablecerContrasenaDialog usuario={restablecer} onClose={() => setRestablecer(null)} />}
      {roles && <RolesDialog onClose={() => setRoles(false)} />}
    </Restringido>
  );
}

/** Valor del selector para el encargado de acopio (sin mina asignada). */
const ACOPIO = "__acopio__";

const VACIO: EntradaUsuario = { nombre: "", email: "", rol: "VISUALIZADOR", cargo: "", minaId: "", password: "" };

function NuevoUsuarioDialog({ esSuperadmin, onClose }: { esSuperadmin: boolean; onClose: () => void }) {
  const datos = useDatos();
  const avisar = useAviso();
  const [form, setForm] = useState<EntradaUsuario>(VACIO);
  const [guardando, setGuardando] = useState(false);
  const roles = (Object.keys(ETIQUETA_ROL) as Rol[]).filter((r) => r !== "SUPERADMIN" || esSuperadmin);
  // La mina del encargado no tiene valor por defecto: si arrancara en acopio, un olvido daría acceso a los despachos de todas.
  const valido =
    form.nombre.trim().length > 2 &&
    /.+@.+\..+/.test(form.email) &&
    form.cargo.trim().length > 1 &&
    form.password.length >= 10 &&
    (form.rol !== "OPERADOR" || form.minaId !== "");

  async function guardar() {
    setGuardando(true);
    const ok = await datos.crearUsuario({ ...form, minaId: form.rol === "OPERADOR" && form.minaId !== ACOPIO ? form.minaId : undefined });
    setGuardando(false);
    if (ok) {
      avisar(`Usuario creado. Entréguele a ${form.nombre.trim()} su correo y la contraseña inicial.`);
      onClose();
    }
  }

  return (
    <Dialog
      abierto
      onClose={onClose}
      titulo="Nuevo usuario"
      descripcion="Defina una contraseña inicial y entréguesela a la persona por un medio seguro."
      pie={
        <>
          <Button variante="secundario" onClick={onClose}>Cancelar</Button>
          <Button disabled={!valido || guardando} onClick={guardar}>
            {guardando ? "Creando…" : "Crear usuario"}
          </Button>
        </>
      }
    >
      <div className="grid gap-4">
        <Field etiqueta="Nombre">{(id) => <Input id={id} autoComplete="off" value={form.nombre} onChange={(e) => setForm((f) => ({ ...f, nombre: e.target.value }))} />}</Field>
        <Field etiqueta="Correo">
          {(id) => <Input id={id} type="email" autoComplete="off" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} />}
        </Field>
        <Field etiqueta="Cargo">{(id) => <Input id={id} value={form.cargo} onChange={(e) => setForm((f) => ({ ...f, cargo: e.target.value }))} placeholder="Ej. Encargado de mina" />}</Field>
        <Field etiqueta="Rol" ayuda={DESCRIPCION_ROL[form.rol]}>
          {(id) => (
            <Select id={id} value={form.rol} onChange={(e) => setForm((f) => ({ ...f, rol: e.target.value as Rol }))}>
              {roles.map((r) => (
                <option key={r} value={r}>
                  {ETIQUETA_ROL[r]}
                </option>
              ))}
            </Select>
          )}
        </Field>
        {form.rol === "OPERADOR" && (
          <Field etiqueta="Mina asignada" ayuda="Elija acopio solo si la persona registra despachos de varias minas.">
            {(id) => (
              <Select id={id} value={form.minaId} onChange={(e) => setForm((f) => ({ ...f, minaId: e.target.value }))} required>
                <option value="" disabled>
                  Elija la mina o acopio
                </option>
                <option value={ACOPIO}>Acopio (todas las minas)</option>
                {datos.minas.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nombre}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        )}
        <Field etiqueta="Contraseña inicial" ayuda="Mínimo 10 caracteres. La persona puede cambiarla después con el ícono de la llave, arriba a la derecha.">
          {(id) => (
            <Input id={id} type="password" autoComplete="new-password" value={form.password} onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))} />
          )}
        </Field>
      </div>
    </Dialog>
  );
}

/** Qué puede hacer cada rol, en palabras (los textos de src/lib/permisos.ts). */
function RolesDialog({ onClose }: { onClose: () => void }) {
  const filas: [string, string][] = [
    [ETIQUETA_ROL.SUPERADMIN, DESCRIPCION_ROL.SUPERADMIN],
    [ETIQUETA_ROL.ADMIN, DESCRIPCION_ROL.ADMIN],
    [ETIQUETA_ROL.VISUALIZADOR, DESCRIPCION_ROL.VISUALIZADOR],
    ["Encargado de mina", "Registra la producción, los despachos y las novedades de su mina."],
    ["Encargado de acopio", "Registra los despachos del acopio, de cualquier mina."],
  ];
  return (
    <Dialog abierto onClose={onClose} titulo="Qué puede hacer cada rol" pie={<Button variante="secundario" onClick={onClose}>Cerrar</Button>}>
      <dl className="grid gap-3 text-sm">
        {filas.map(([rol, puede]) => (
          <div key={rol} className="grid gap-0.5 border-b border-linea pb-3 last:border-0 last:pb-0">
            <dt className="font-semibold">{rol}</dt>
            <dd className="text-tinta-suave">{puede}</dd>
          </div>
        ))}
      </dl>
    </Dialog>
  );
}
