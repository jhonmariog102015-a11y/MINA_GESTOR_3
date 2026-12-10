import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { PortadaMarca } from "@/components/layout/portada-marca";
import { PantallaIngreso } from "@/features/ingreso/pantalla-ingreso";
import { obtenerUsuarioActual } from "@/server/auth";
import { cargarEmpresa } from "@/server/cargar-datos";

export default function IngresoPage({ searchParams }: PageProps<"/">) {
  return (
    <main className="min-h-dvh bg-riel text-stone-100 lg:grid lg:grid-cols-[9fr_11fr]">
      <Suspense fallback={<section className="h-56 bg-riel lg:h-auto lg:min-h-dvh" aria-hidden />}>
        <Portada />
      </Suspense>
      <section className="px-5 pt-1 pb-8 lg:flex lg:items-start lg:justify-center lg:border-l lg:border-white/10 lg:px-12 lg:pt-[18vh] lg:pb-12">
        <Suspense fallback={null}>
          <SiYaInicioSesion />
        </Suspense>
        <div className="mx-auto w-full max-w-md">
          <PantallaIngreso
            aviso={
              <Suspense fallback={null}>
                <AvisoSesionExpirada searchParams={searchParams} />
              </Suspense>
            }
          />
          {process.env.NODE_ENV !== "production" && (
            <p className="mt-6 rounded-md border border-dashed border-[#5a4a32] p-3 text-xs text-stone-400">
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
    <p role="status" className="mt-4 rounded-md bg-[#2a2318] px-3 py-2.5 text-sm text-marca-claro">
      Su sesión terminó. Vuelva a entrar.
    </p>
  );
}
