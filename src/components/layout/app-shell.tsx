"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useCerrarDetalles } from "@/lib/use-cerrar-detalles";
import { usePathname } from "next/navigation";
import { ChevronDown, ChevronLeft, Fingerprint, KeyRound, LogOut, Menu } from "lucide-react";
import { CambiarContrasenaDialog } from "@/components/contrasena-dialogs";
import { HuellaDialog } from "@/components/huella-dialog";
import { useSesion } from "@/lib/datos/sesion";
import { etiquetaRolDe, puedeConsultar } from "@/lib/permisos";
import { cerrarSesion } from "@/server/acciones-sesion";
import { Actualizado, LineaActualizado } from "./actualizado";
import { ProveedorBarra, useBarra } from "./barra-titulo";
import { CampanaRegistro } from "./campana-registro";
import { LogoEmpresa } from "./logo-empresa";
import { Logotipo } from "./logotipo";
import { MenuMas } from "./menu-mas";
import { cn } from "@/lib/cn";
import { FOCO } from "@/components/ui/fields";
import { leerPendientes } from "@/lib/datos/pendientes";
import { completarRecordado } from "@/lib/recordar-ingreso";
import { esActiva, navDeRol } from "./nav";

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <ProveedorBarra>
      <Marco>{children}</Marco>
    </ProveedorBarra>
  );
}

function Marco({ children }: { children: React.ReactNode }) {
  const barra = useBarra();
  const pathname = usePathname();
  const { usuario, rol } = useSesion();
  const items = navDeRol(rol);
  const enBarra = items.filter((n) => !n.soloEscritorio);
  const enMas = items.filter((n) => n.soloEscritorio);
  // Con una sola sección (encargados: solo Registro) la barra inferior no sirve de nada: no se muestra,
  // y la contraseña y la salida quedan arriba. Con más secciones, la barra lleva "Más" con el resto.
  const conBarra = enBarra.length > 1;
  const [cambiarClave, setCambiarClave] = useState(false);
  const [huella, setHuella] = useState(false);
  const [mas, setMas] = useState(false);
  const masActivo = enMas.some((n) => esActiva(pathname, n.href));
  // Si este celular recuerda el correo de quien entró, guarda su nombre para saludarlo en el inicio.
  useEffect(() => completarRecordado(usuario.email, usuario.nombre), [usuario.email, usuario.nombre]);

  return (
    <div
      className={cn(
        "min-h-dvh lg:pl-64 print:pl-0",
        // Alto de la barra inferior: lo usan los botones fijos abajo (por ejemplo, Enviar registro) para no quedar debajo.
        conBarra ? "[--alto-barra:calc(4rem+env(safe-area-inset-bottom))] lg:[--alto-barra:0px]" : "[--alto-barra:0px]",
      )}
    >
      {/* Riel lateral (escritorio) */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col bg-riel text-stone-100 lg:flex print:hidden">
        <Marca />
        <nav aria-label="Principal" className="flex flex-1 flex-col gap-1 px-3 py-4">
          {items.map((n) => {
            const activa = esActiva(pathname, n.href);
            return (
              <Link
                key={n.href}
                href={n.href}
                aria-current={activa ? "page" : undefined}
                className={cn(
                  "flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors",
                  activa
                    ? "bg-white/[0.07] text-white shadow-[inset_3px_0_0_var(--color-marca)]"
                    : "text-stone-400 hover:bg-white/5 hover:text-stone-100",
                )}
              >
                <n.icono className={cn("size-[18px]", activa && "text-marca")} aria-hidden />
                {n.etiqueta}
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-white/10 p-4 text-xs text-stone-400">
          <p className="font-display font-bold tracking-wide text-marca-claro">MINA GESTOR</p>
          <p className="mt-0.5">Gestión de producción, acopio, personal y regalías.</p>
        </div>
      </aside>

      {/* Barra superior */}
      {/* Marco en carbón y oro: la barra superior es oscura, como el riel lateral. */}
      <header className="sticky top-0 z-20 bg-riel pt-[env(safe-area-inset-top)] text-stone-100 print:hidden">
        <div className="flex h-14 items-center gap-3 px-4 sm:px-6">
          {/* Celular y tableta: flecha para volver (en una mina o un título) o el logo, y el título de la página. */}
          <div className="flex min-w-0 flex-1 items-center gap-2 lg:hidden">
            {barra?.atras ? (
              <Link
                href={barra.atras.href}
                aria-label={`Volver a ${barra.atras.etiqueta}`}
                className={cn("-ml-2 grid size-11 shrink-0 place-items-center rounded-lg hover:bg-white/10", FOCO)}
              >
                <ChevronLeft className="size-6" aria-hidden />
              </Link>
            ) : (
              <Marca compacta />
            )}
            {/* El encargado tiene una sola página y su nombre ya ocupa la barra. */}
            {barra && conBarra && (
              <div aria-hidden className="min-w-0 leading-tight">
                <p className="truncate font-display text-base font-bold">{barra.titulo}</p>
                {barra.subtitulo ? <p className="truncate text-xs text-marca-claro">{barra.subtitulo}</p> : puedeConsultar(rol) && <LineaActualizado enBarra className="truncate" />}
              </div>
            )}
          </div>
          <div className="ml-auto flex min-w-0 shrink-0 items-center gap-1 sm:gap-2">
            {puedeConsultar(rol) && <CampanaRegistro />}
            {puedeConsultar(rol) && <Actualizado />}
            {/* Con barra inferior, en el celular el nombre, la contraseña y la salida están en "Más". */}
            {/* Computador: nombre, huella, contraseña y salida van juntos en el menú del usuario. */}
            <MenuUsuario
              nombre={usuario.nombre}
              rol={etiquetaRolDe(rol, usuario.minaId)}
              onHuella={() => setHuella(true)}
              onClave={() => setCambiarClave(true)}
              salir={<BotonSalir usuarioId={usuario.id} enMenu />}
            />
            <div className={cn("min-w-0 text-right leading-tight lg:hidden", conBarra && "hidden")}>
              <p className="truncate text-sm font-semibold">{usuario.nombre}</p>
              <p className="truncate text-xs text-marca-claro">{etiquetaRolDe(rol, usuario.minaId)}</p>
            </div>
            <button
              type="button"
              onClick={() => setHuella(true)}
              aria-label="Entrar con huella"
              title="Entrar con huella"
              className={cn(
                "size-11 place-items-center rounded-lg text-stone-300 hover:bg-white/10 hover:text-white",
                FOCO,
                conBarra ? "hidden" : "grid lg:hidden",
              )}
            >
              <Fingerprint className="size-[18px]" aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => setCambiarClave(true)}
              aria-label="Cambiar contraseña"
              title="Cambiar contraseña"
              className={cn(
                "size-11 place-items-center rounded-lg text-stone-300 hover:bg-white/10 hover:text-white",
                FOCO,
                conBarra ? "hidden" : "grid lg:hidden",
              )}
            >
              <KeyRound className="size-[18px]" aria-hidden />
            </button>
            <BotonSalir usuarioId={usuario.id} className={cn("ml-2", conBarra ? "hidden" : "flex lg:hidden")} />
          </div>
        </div>
      </header>

      <main className={cn("mx-auto w-full max-w-7xl px-4 pt-5 sm:px-6", conBarra ? "pb-28 lg:pb-10" : "pb-10")}>{children}</main>
      {cambiarClave && <CambiarContrasenaDialog onClose={() => setCambiarClave(false)} />}
      {huella && <HuellaDialog onClose={() => setHuella(false)} />}

      {/* Barra inferior (celular y tableta) */}
      {conBarra && (
        <nav
          aria-label="Principal"
          className="fixed inset-x-0 bottom-0 z-30 bg-riel pb-[env(safe-area-inset-bottom)] lg:hidden print:hidden"
        >
          <ul className="flex">
            {enBarra.map((n) => {
              const activa = esActiva(pathname, n.href);
              return (
                <li key={n.href} className="flex-1">
                  <Link
                    href={n.href}
                    aria-current={activa ? "page" : undefined}
                    className={cn(
                      "relative flex h-16 flex-col items-center justify-center gap-1 text-xs",
                      activa ? "font-semibold text-marca-claro" : "font-medium text-stone-300",
                    )}
                  >
                    {activa && <span aria-hidden className="absolute top-0 left-1/2 h-[3px] w-7 -translate-x-1/2 bg-marca-claro" />}
                    <n.icono className="size-5" aria-hidden />
                    {n.corta}
                  </Link>
                </li>
              );
            })}
            <li className="flex-1">
              <button
                type="button"
                onClick={() => setMas(true)}
                aria-haspopup="dialog"
                className={cn(
                  "relative flex h-16 w-full flex-col items-center justify-center gap-1 text-xs",
                  masActivo ? "font-semibold text-marca-claro" : "font-medium text-stone-300",
                )}
              >
                {masActivo && <span aria-hidden className="absolute top-0 left-1/2 h-[3px] w-7 -translate-x-1/2 bg-marca-claro" />}
                <Menu className="size-5" aria-hidden />
                Más
              </button>
            </li>
          </ul>
        </nav>
      )}
      {conBarra && (
        <MenuMas
          abierto={mas}
          onClose={() => setMas(false)}
          items={enMas}
          onCambiarClave={() => {
            setMas(false);
            setCambiarClave(true);
          }}
          onHuella={() => {
            setMas(false);
            setHuella(true);
          }}
          salir={<BotonSalir usuarioId={usuario.id} enMenu />}
        />
      )}
    </div>
  );
}

/** Menú del usuario en el computador: un clic en el nombre muestra las acciones con su nombre escrito (no solo iconos). */
function MenuUsuario({ nombre, rol, onHuella, onClave, salir }: { nombre: string; rol: string; onHuella: () => void; onClave: () => void; salir: React.ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);
  useCerrarDetalles(ref);
  const item = "flex h-11 w-full items-center gap-3 rounded-lg px-3 text-[15px] text-tinta hover:bg-stone-50";
  const cerrarY = (f: () => void) => () => {
    if (ref.current) ref.current.open = false;
    f();
  };
  return (
    <details ref={ref} className="group relative hidden lg:block">
      <summary
        className={cn(
          "flex h-11 cursor-pointer list-none items-center gap-2 rounded-lg pr-2 pl-3 text-right leading-tight hover:bg-white/10 group-open:bg-white/10 [&::-webkit-details-marker]:hidden",
          FOCO,
        )}
      >
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold">{nombre}</span>
          <span className="block truncate text-xs text-marca-claro">{rol}</span>
        </span>
        <ChevronDown className="size-4 text-stone-400 transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <div className="absolute top-full right-0 z-30 mt-2 w-72 rounded-xl bg-panel p-1.5 text-tinta shadow-[0_18px_48px_rgb(0_0_0/0.28),0_0_0_1px_rgb(0_0_0/0.06)]">
        <button type="button" onClick={cerrarY(onHuella)} className={item}>
          <Fingerprint className="size-5 text-tinta-suave" aria-hidden /> Usar huella en este equipo
        </button>
        <button type="button" onClick={cerrarY(onClave)} className={item}>
          <KeyRound className="size-5 text-tinta-suave" aria-hidden /> Cambiar contraseña
        </button>
        <div className="my-1 border-t border-linea" />
        {salir}
      </div>
    </details>
  );
}

/** Cierra la sesión con una recarga completa: así no queda en memoria nada del usuario que salió. */
function BotonSalir({ usuarioId, className, enMenu }: { usuarioId: string; className?: string; enMenu?: boolean }) {
  return (
    <form
      onSubmit={(e) => {
        // Los registros guardados sin señal sobreviven a la salida, pero conviene que el encargado lo sepa.
        const n = leerPendientes(usuarioId).length;
        if (n > 0 && !window.confirm(`Hay ${n === 1 ? "1 registro guardado" : `${n} registros guardados`} en el celular sin enviar. Se enviarán cuando vuelva a entrar con este usuario. ¿Cerrar sesión?`)) {
          e.preventDefault();
        }
      }}
      action={async () => {
        await cerrarSesion();
        window.location.replace("/");
      }}
    >
      {enMenu ? (
        <button type="submit" className="flex h-12 w-full items-center gap-3 rounded-lg px-3 text-base text-tinta hover:bg-stone-50">
          <LogOut className="size-5 text-tinta-suave" aria-hidden />
          Cerrar sesión
        </button>
      ) : (
        <button
          type="submit"
          aria-label="Cerrar sesión"
          className={cn("h-11 min-w-11 items-center justify-center gap-1.5 rounded-lg px-2 text-sm text-stone-300 hover:bg-white/10 hover:text-white", FOCO, className)}
        >
          <LogOut className="size-4" aria-hidden />
          <span className="hidden sm:inline" aria-hidden>
            Salir
          </span>
        </button>
      )}
    </form>
  );
}

function Marca({ compacta }: { compacta?: boolean }) {
  const { rol } = useSesion();
  return (
    <Link href={rol === "OPERADOR" ? "/registro" : "/tablero"} className={cn("flex items-center gap-3", !compacta && "h-20 px-5")} aria-label="Ir al inicio">
      <LogoEmpresa className={compacta ? "size-9" : "size-11 rounded-xl"} />
      {compacta ? (
        <span className="hidden sm:block">
          <Logotipo sobreOscuro conSubtitulo={false} className="text-[17px]" />
        </span>
      ) : (
        <Logotipo sobreOscuro className="text-[19px]" />
      )}
    </Link>
  );
}
