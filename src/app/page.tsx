import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { PortadaMarca } from "@/components/layout/portada-marca";
import { FormularioIngreso } from "@/features/ingreso/formulario-ingreso";
import { BotonHuella } from "@/features/ingreso/boton-huella";
import { obtenerUsuarioActual } from "@/server/auth";
import { cargarEmpresa } from "@/server/cargar-datos";

export default function IngresoPage({ searchParams }: PageProps<"/">) {
  return (
    <main className="grid min-h-dvh lg:grid-cols-[1.15fr_1fr]">
      <Suspense fallback={<section className="h-[42dvh] min-h-64 bg-riel lg:h-auto lg:min-h-dvh" aria-hidden />}>
        <Portada />
      </Suspense>
      <section className="flex items-center justify-center p-6 sm:p-12">
        <Suspense fallback={null}>
          <SiYaInicioSesion />
        </Suspense>
        <div className="w-full max-w-md">
          <h1 className="font-display text-2xl font-bold tracking-tight">Iniciar sesión</h1>
          <p className="mt-1 text-sm text-tinta-suave">Entre con el correo y la contraseña que le asignaron.</p>
          <Suspense fallback={null}>
            <AvisoSesionExpirada searchParams={searchParams} />
          </Suspense>
          <FormularioIngreso />
          <BotonHuella />
          {process.env.NODE_ENV !== "production" && (
            <p className="mt-6 rounded-xl border border-dashed border-linea p-3 text-xs text-tinta-suave">
              Modo desarrollo: los usuarios de prueba y sus contraseñas están en el archivo{" "}
              <code className="font-mono">USUARIOS-DE-PRUEBA.md</code> del proyecto.
            </p>
          )}
        </div>
      </section>
    </main>
  );
}

async function Portada() {
  return <PortadaMarca empresa={await cargarEmpresa()} />;
}

/** Si ya hay una sesión válida, se pasa directo a la aplicación. */
async function SiYaInicioSesion() {
  await connection();
  const usuario = await obtenerUsuarioActual();
  if (usuario) redirect(usuario.rol === "OPERADOR" ? "/registro" : "/tablero");
  return null;
}

async function AvisoSesionExpirada({ searchParams }: { searchParams: PageProps<"/">["searchParams"] }) {
  const { sesion } = await searchParams;
  if (sesion !== "expirada") return null;
  return (
    <p role="status" className="mt-4 rounded-lg bg-acopio-suave px-3 py-2 text-sm text-amber-900">
      Su sesión terminó. Vuelva a entrar.
    </p>
  );
}
