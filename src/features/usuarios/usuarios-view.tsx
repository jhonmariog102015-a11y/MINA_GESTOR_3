"use client";

import { useState } from "react";
import { ChevronRight, Copy, KeyRound, Plus, Search, TriangleAlert } from "lucide-react";
import { RestablecerContrasenaDialog } from "@/components/contrasena-dialogs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { FOCO, Field, Input, Select } from "@/components/ui/fields";
import { Hoja } from "@/components/ui/hoja";
import { cn } from "@/lib/cn";
import { TableWrap, Td, Th } from "@/components/ui/table";
import { useAviso } from "@/components/ui/toast";
import { PageHeader, Restringido } from "@/components/layout/page-header";
import { useDatos } from "@/lib/datos/store";
import { momentoCorto } from "@/lib/fechas";
import { useSesion } from "@/lib/datos/sesion";
import { DESCRIPCION_ROL, ETIQUETA_ROL, etiquetaRolDe, puedeGestionarUsuarios } from "@/lib/permisos";
import type { EntradaUsuario } from "@/lib/entradas";
import type { Rol, Usuario } from "@/lib/types";
import { IconoMina } from "@/components/ui/titulo-mina";

// El rol es un dato, no una alerta: todos en el tono neutro (el texto ya dice cuál es).
const TONO_ROL = { SUPERADMIN: "neutro", ADMIN: "neutro", VISUALIZADOR: "neutro", OPERADOR: "neutro" } as const;


export function UsuariosView() {
  const datos = useDatos();
  const { usuario: yo } = useSesion();
  const avisar = useAviso();
  const [nuevo, setNuevo] = useState(false);
  const [restablecer, setRestablecer] = useState<{ id: string; nombre: string } | null>(null);
  const [roles, setRoles] = useState(false);
  const [ficha, setFicha] = useState<string | null>(null);
  const [creado, setCreado] = useState<{ nombre: string; email: string; rol: string; clave: string } | null>(null);
  const activos = datos.usuarios.filter((u) => u.activo).length;
  const bloqueadoPara = (u: Usuario) => u.id === yo.id || (u.rol === "SUPERADMIN" && yo.rol !== "SUPERADMIN");

  async function alternarActivo(id: string, nombre: string, activo: boolean, yaConfirmado = false) {
    // Desactivar cierra las sesiones de la persona al instante: se confirma para no sacar a un encargado en turno.
    // En el celular la confirmación va dentro de la ficha (yaConfirmado).
    if (!activo && !yaConfirmado && !window.confirm(`¿Desactivar a ${nombre}? No podrá entrar y sus sesiones abiertas se cierran ya.`)) return;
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
        subtitulo={`${activos} ${activos === 1 ? "cuenta activa" : "cuentas activas"}`}
        accionesSoloEscritorio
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

      <UsuariosCelular yo={yo.id} onNuevo={() => setNuevo(true)} onAbrir={setFicha} />

      <Card className="max-sm:hidden">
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
              const bloqueado = bloqueadoPara(u);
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

      {nuevo && <NuevoUsuarioDialog esSuperadmin={yo.rol === "SUPERADMIN"} onClose={() => setNuevo(false)} onCreado={setCreado} />}
      {creado && <ClaveTemporal {...creado} onClose={() => setCreado(null)} />}
      {ficha &&
        (() => {
          const u = datos.usuarios.find((x) => x.id === ficha);
          if (!u) return null;
          return (
            <FichaUsuario
              usuario={u}
              esYo={u.id === yo.id}
              bloqueado={bloqueadoPara(u)}
              onClose={() => setFicha(null)}
              onActivo={(activo) => alternarActivo(u.id, u.nombre, activo, true)}
              onRestablecer={() => {
                setFicha(null);
                setRestablecer({ id: u.id, nombre: u.nombre });
              }}
            />
          );
        })()}
      {restablecer && <RestablecerContrasenaDialog usuario={restablecer} onClose={() => setRestablecer(null)} />}
      {roles && <RolesDialog onClose={() => setRoles(false)} />}
    </Restringido>
  );
}

/** Valor del selector para el encargado de acopio (sin mina asignada). */
const ACOPIO = "__acopio__";

const VACIO: EntradaUsuario = { nombre: "", email: "", rol: "VISUALIZADOR", cargo: "", minaId: "", password: "" };

const PALABRAS = [
  "Veta", "Roca", "Mena", "Socavon", "Tolva", "Coche", "Carbon", "Manto", "Cumbre", "Ladera", "Pala", "Riel", "Turno", "Patio",
  "Banda", "Cerro", "Monte", "Llano", "Arena", "Piedra", "Bosque", "Cielo", "Fuego", "Hierro", "Brasa", "Niebla", "Trueno", "Valle",
  "Rio", "Sol", "Luna", "Brisa", "Cobre", "Plata", "Granito", "Cuarzo", "Pino", "Roble", "Cedro", "Nogal",
];

/** Contraseña temporal fácil de dictar: tres palabras y cuatro cifras, p. ej. "Veta-Roca-Pino-4821". */
export function claveTemporal() {
  const n = new Uint32Array(4);
  crypto.getRandomValues(n);
  const p = (i: number) => PALABRAS[n[i] % PALABRAS.length];
  return `${p(0)}-${p(1)}-${p(2)}-${String(n[3] % 10000).padStart(4, "0")}`;
}

/** Botones de rol en el celular. El encargado de acopio es un encargado sin mina. */
const QUE_HACE_ENCARGADO = {
  mina: "Registra la producción, los despachos y las novedades de su mina.",
  acopio: "Registra los despachos del acopio, de cualquier mina.",
};

const ROLES_CELULAR: { valor: string; etiqueta: string; rol: Rol }[] = [
  { valor: "SUPERADMIN", etiqueta: "Superadministración", rol: "SUPERADMIN" },
  { valor: "ADMIN", etiqueta: "Administración", rol: "ADMIN" },
  { valor: "VISUALIZADOR", etiqueta: "Solo consulta", rol: "VISUALIZADOR" },
  { valor: "MINA", etiqueta: "Encargado de mina", rol: "OPERADOR" },
  { valor: ACOPIO, etiqueta: "Encargado de acopio", rol: "OPERADOR" },
];

function NuevoUsuarioDialog({
  esSuperadmin,
  onClose,
  onCreado,
}: {
  esSuperadmin: boolean;
  onClose: () => void;
  onCreado: (u: { nombre: string; email: string; rol: string; clave: string }) => void;
}) {
  const datos = useDatos();
  const [form, setForm] = useState<EntradaUsuario>(() => ({ ...VACIO, password: claveTemporal() }));
  const botonRol = form.rol === "OPERADOR" ? (form.minaId === ACOPIO ? ACOPIO : "MINA") : form.rol;
  const [guardando, setGuardando] = useState(false);
  const rolesVisibles = ROLES_CELULAR.filter((r) => r.rol !== "SUPERADMIN" || esSuperadmin);
  const descripcionRol = botonRol === "MINA" ? QUE_HACE_ENCARGADO.mina : botonRol === ACOPIO ? QUE_HACE_ENCARGADO.acopio : DESCRIPCION_ROL[form.rol];
  function elegirRol(valor: string) {
    const r = ROLES_CELULAR.find((x) => x.valor === valor);
    if (!r) return;
    setForm((f) => ({ ...f, rol: r.rol, minaId: valor === ACOPIO ? ACOPIO : r.rol === "OPERADOR" ? (f.minaId === ACOPIO ? "" : f.minaId) : "" }));
  }
  // La mina del encargado no tiene valor por defecto: si arrancara en acopio, un olvido daría acceso a los despachos de todas.
  const faltan = [
    form.nombre.trim().length <= 2 && "el nombre",
    !/.+@.+\..+/.test(form.email) && "un correo válido",
    form.cargo.trim().length <= 1 && "el cargo",
    form.password.length < 10 && "una contraseña de 10 caracteres o más",
    form.rol === "OPERADOR" && form.minaId === "" && "la mina",
  ].filter((x): x is string => Boolean(x));
  const valido = faltan.length === 0;

  async function guardar() {
    setGuardando(true);
    const ok = await datos.crearUsuario({ ...form, minaId: form.rol === "OPERADOR" && form.minaId !== ACOPIO ? form.minaId : undefined });
    setGuardando(false);
    if (ok) {
      const mina = datos.minas.find((m) => m.id === form.minaId)?.nombre;
      onCreado({
        nombre: form.nombre.trim(),
        email: form.email.trim().toLowerCase(),
        rol: form.rol === "OPERADOR" ? (mina ? `encargado de ${mina}` : "encargado de acopio") : ETIQUETA_ROL[form.rol].toLowerCase(),
        clave: form.password,
      });
      onClose();
    }
  }

  return (
    <Dialog
      abierto
      onClose={onClose}
      titulo="Nuevo usuario"
      descripcion="Solo ve lo que su rol permite. Al crear la cuenta verá la contraseña temporal para entregarla en persona."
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
        <Field etiqueta="Cargo">{(id) => <Input id={id} required value={form.cargo} onChange={(e) => setForm((f) => ({ ...f, cargo: e.target.value }))} placeholder="Ej. Encargado de mina" />}</Field>
        <fieldset className="sm:hidden">
          <legend className="mb-2 text-sm font-medium">Rol</legend>
          <div className="grid grid-cols-2 gap-2">
            {rolesVisibles.map((r) => (
              <button
                key={r.valor}
                type="button"
                aria-pressed={botonRol === r.valor}
                onClick={() => elegirRol(r.valor)}
                className={cn(
                  "min-h-12 rounded-lg border px-2 text-sm font-semibold",
                  FOCO,
                  botonRol === r.valor ? "border-tinta bg-tinta text-white" : "border-linea bg-panel text-tinta",
                )}
              >
                {r.etiqueta}
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-sm text-tinta-suave">{descripcionRol}</p>
        </fieldset>
        <div className="max-sm:hidden">
          <Field etiqueta="Rol" ayuda={descripcionRol}>
            {(id) => (
              <Select id={id} value={botonRol} onChange={(e) => elegirRol(e.target.value)}>
                {rolesVisibles.map((r) => (
                  <option key={r.valor} value={r.valor}>
                    {r.rol === "OPERADOR" ? r.etiqueta : ETIQUETA_ROL[r.rol]}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>
        {botonRol === "MINA" && (
          <Field etiqueta="Mina asignada" ayuda="Solo verá el registro de esta mina.">
            {(id) => (
              <Select id={id} value={form.minaId} onChange={(e) => setForm((f) => ({ ...f, minaId: e.target.value }))} required>
                <option value="" disabled>
                  Elija la mina
                </option>
                {datos.minas.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nombre} · título {datos.titulos.find((t) => t.id === m.tituloId)?.codigo}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        )}
        <div className="max-sm:hidden">
          <Field etiqueta="Contraseña temporal" ayuda="Mínimo 10 caracteres. Se propone una fácil de dictar; puede escribir otra. Se muestra al crear la cuenta.">
            {(id) => (
              <div className="flex gap-2">
                <Input id={id} autoComplete="off" spellCheck={false} className="font-mono" value={form.password} onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))} />
                <Button variante="secundario" onClick={() => setForm((f) => ({ ...f, password: claveTemporal() }))}>
                  Otra
                </Button>
              </div>
            )}
          </Field>
        </div>
        {!valido && (
          <p className="text-sm text-tinta-suave" aria-live="polite">
            Para crear, falta: {faltan.join(", ")}.
          </p>
        )}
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
    ["Encargado de mina", QUE_HACE_ENCARGADO.mina],
    ["Encargado de acopio", QUE_HACE_ENCARGADO.acopio],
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

/** Se muestra una sola vez, al crear la cuenta: la contraseña temporal para entregarla en persona. */
function ClaveTemporal({ nombre, email, rol, clave, onClose }: { nombre: string; email: string; rol: string; clave: string; onClose: () => void }) {
  const [copiada, setCopiada] = useState(false);
  return (
    <Dialog
      abierto
      onClose={onClose}
      titulo="Contraseña temporal"
      descripcion={email}
      pie={<Button onClick={onClose}>Listo, ya la anoté</Button>}
    >
      <p>
        La cuenta de <strong>{nombre}</strong> ({rol}) quedó creada. Entréguele esta contraseña en persona:
      </p>
      <div className="mt-3 flex items-center justify-between gap-3 rounded-lg border border-dashed border-stone-400 bg-stone-50 px-3 py-3">
        <code className="text-lg font-bold break-all">{clave}</code>
        <Button
          variante="secundario"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(clave);
              setCopiada(true);
            } catch {
              setCopiada(false);
            }
          }}
        >
          <Copy className="size-4" aria-hidden /> {copiada ? "Copiada" : "Copiar"}
        </Button>
      </div>
      <p className="mt-3 flex gap-1.5 text-sm text-tinta-suave">
        <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
        Se muestra una sola vez. Si se pierde, restablézcala desde la ficha del usuario. La persona puede cambiarla después en Más › Cambiar
        contraseña.
      </p>
    </Dialog>
  );
}

const iniciales = (nombre: string) =>
  nombre
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

const GRUPOS: { titulo: string; nota: string; roles: Rol[] }[] = [
  { titulo: "Administración", nota: "Ven y cambian todo. Solo superadministración crea otros superadministradores.", roles: ["SUPERADMIN", "ADMIN"] },
  { titulo: "Solo consulta", nota: "Ven tablero, minas, regalías y margen; no cambian nada.", roles: ["VISUALIZADOR"] },
  { titulo: "Encargados", nota: "Solo el registro diario de su mina, o los despachos del acopio.", roles: ["OPERADOR"] },
];

/** Celular: buscador y cuentas agrupadas por lo que pueden hacer. Al tocar una se abre su ficha. */
function UsuariosCelular({ yo, onNuevo, onAbrir }: { yo: string; onNuevo: () => void; onAbrir: (id: string) => void }) {
  const datos = useDatos();
  const [q, setQ] = useState("");
  const buscar = q.trim().toLowerCase();
  const visibles = datos.usuarios.filter((u) => !buscar || `${u.nombre} ${u.email} ${u.cargo}`.toLowerCase().includes(buscar));
  const lugar = (u: Usuario) => (u.rol === "OPERADOR" ? (u.minaId ? datos.minas.find((m) => m.id === u.minaId)?.nombre ?? "Mina" : "Acopio") : u.rol === "VISUALIZADOR" ? u.cargo : etiquetaRolDe(u.rol, u.minaId));
  return (
    <div className="sm:hidden">
      <div className="-mx-4 -mt-5 flex items-center gap-2 border-b border-linea bg-panel py-2 pr-2 pl-4">
        <Search className="size-4 shrink-0 text-tinta-suave" aria-hidden />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Buscar"
          aria-label="Buscar usuarios"
          className="h-11 min-w-0 flex-1 bg-transparent text-[15px] outline-none"
        />
        <Button onClick={onNuevo} className="h-11">
          <Plus className="size-4" aria-hidden /> Nuevo usuario
        </Button>
      </div>
      {GRUPOS.map((g) => {
        const us = visibles.filter((u) => g.roles.includes(u.rol));
        if (us.length === 0) return null;
        return (
          <section key={g.titulo}>
            <div className="py-3">
              <h2 className="flex justify-between text-sm font-semibold">
                {g.titulo} <span className="font-normal tabular-nums">{us.length}</span>
              </h2>
              <p className="text-sm text-tinta-suave">{g.nota}</p>
            </div>
            <Card>
              <ul className="divide-y divide-linea">
                {us.map((u) => (
                  <li key={u.id}>
                    <button
                      type="button"
                      onClick={() => onAbrir(u.id)}
                      aria-label={`${u.nombre}${u.id === yo ? " (usted)" : ""}, ${lugar(u)}${u.activo ? "" : ", cuenta desactivada"}. Abrir su ficha`}
                      className={cn("flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left", FOCO, !u.activo && "text-tinta-suave")}
                    >
                      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-stone-200 text-sm font-semibold text-tinta">{iniciales(u.nombre)}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold">
                          {u.nombre}
                          {u.id === yo && <span className="ml-1 text-sm font-normal text-tinta-suave">(usted)</span>}
                        </span>
                        <span className="block truncate text-sm text-tinta-suave">{u.email}</span>
                      </span>
                      <span className="max-w-[40%] text-right text-sm">
                        <span className="block font-medium">
                          {u.rol === "OPERADOR" && u.minaId && <IconoMina className="mr-1.5 inline-block -translate-y-px align-middle" />}
                          {lugar(u)}
                        </span>
                        {!u.activo && <span className="block text-error">desactivada</span>}
                      </span>
                      <ChevronRight className="size-4 shrink-0 text-tinta-suave" aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
          </section>
        );
      })}
      {visibles.length === 0 && (
        <div className="px-2 py-10 text-center">
          <p className="font-semibold">Nadie se llama «{q.trim()}»</p>
          <p className="mt-1 text-[15px] text-tinta-suave">Busque por otra parte del nombre o por el correo. Si es alguien nuevo, créelo.</p>
          <div className="mt-4 flex justify-center gap-2">
            <Button variante="secundario" className="h-11" onClick={() => setQ("")}>
              Borrar la búsqueda
            </Button>
            <Button className="h-11" onClick={onNuevo}>
              <Plus className="size-4" aria-hidden /> Nuevo usuario
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Celular: ficha de un usuario, con activar o desactivar la cuenta y restablecer la contraseña. */
function FichaUsuario({
  usuario: u,
  esYo,
  bloqueado,
  onClose,
  onActivo,
  onRestablecer,
}: {
  usuario: Usuario;
  esYo: boolean;
  bloqueado: boolean;
  onClose: () => void;
  onActivo: (activo: boolean) => void;
  onRestablecer: () => void;
}) {
  const datos = useDatos();
  const mina = u.minaId ? datos.minas.find((m) => m.id === u.minaId)?.nombre : null;
  const [confirmando, setConfirmando] = useState(false);
  return (
    <Hoja abierta onClose={onClose} titulo={u.nombre} sub={u.email}>
      <dl className="grid gap-3 px-4 pt-4 text-[15px]">
        <div className="flex justify-between gap-3">
          <dt className="text-tinta-suave">Rol</dt>
          <dd className="text-right font-medium">{etiquetaRolDe(u.rol, u.minaId)}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-tinta-suave">Cargo</dt>
          <dd className="text-right">{u.cargo}</dd>
        </div>
        {u.rol === "OPERADOR" && (
          <div className="flex justify-between gap-3">
            <dt className="text-tinta-suave">Mina</dt>
            <dd className="text-right">{mina ?? "Acopio (todas las minas)"}</dd>
          </div>
        )}
        <div className="flex justify-between gap-3">
          <dt className="text-tinta-suave">Último ingreso</dt>
          <dd className="text-right">{u.ultimoIngreso ? momentoCorto(u.ultimoIngreso, datos.hoy) : "Nunca"}</dd>
        </div>
      </dl>
      <div className="grid gap-3 px-4 pt-5 pb-5">
        {bloqueado ? (
          <p className="text-sm text-tinta-suave">
            {esYo ? "Su propia cuenta no se desactiva desde aquí. Cambie su contraseña en Más." : "Solo un superadministrador cambia esta cuenta."}
          </p>
        ) : (
          <>
            {confirmando ? (
              <div role="alertdialog" aria-label={`Desactivar a ${u.nombre}`} className="rounded-lg border border-rose-200 bg-rose-50 p-4">
                <p className="font-semibold">¿Desactivar a {u.nombre}?</p>
                <p className="mt-1 text-sm text-tinta-suave">No podrá entrar y sus sesiones abiertas se cierran ya. Puede volver a activarla cuando quiera.</p>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <Button variante="secundario" className="h-12" onClick={() => setConfirmando(false)}>
                    Cancelar
                  </Button>
                  <Button
                    className="h-12 bg-rose-800 text-white hover:bg-rose-900"
                    onClick={() => {
                      setConfirmando(false);
                      onActivo(false);
                    }}
                  >
                    Desactivar
                  </Button>
                </div>
              </div>
            ) : (
              <label className="flex min-h-12 items-center justify-between gap-3 rounded-lg border border-linea px-4">
                <span>
                  <span className="block font-medium">{u.activo ? "Cuenta activa" : "Cuenta desactivada"}</span>
                  <span className="block text-sm text-tinta-suave">{u.activo ? "Puede entrar a la página" : "No puede entrar"}</span>
                </span>
                <input
                  type="checkbox"
                  className="size-6 accent-[var(--color-tinta)]"
                  checked={u.activo}
                  onChange={(e) => (e.target.checked ? onActivo(true) : setConfirmando(true))}
                  aria-label={`${u.activo ? "Desactivar" : "Activar"} a ${u.nombre}`}
                />
              </label>
            )}
            <Button variante="secundario" className="h-12" onClick={onRestablecer}>
              <KeyRound className="size-4" aria-hidden /> Restablecer contraseña
            </Button>
          </>
        )}
      </div>
    </Hoja>
  );
}
