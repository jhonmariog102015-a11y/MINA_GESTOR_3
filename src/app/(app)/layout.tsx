import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { AppShell } from "@/components/layout/app-shell";
import { SesionProvider } from "@/lib/datos/sesion";
import { DatosProvider } from "@/lib/datos/store";
import { obtenerUsuarioActual } from "@/server/auth";
import { cargarDatos } from "@/server/cargar-datos";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  // La sesión se lee en cada visita, así que va detrás de <Suspense> (requisito de Cache Components).
  return (
    <Suspense fallback={<PantallaCargando />}>
      <ConSesion>{children}</ConSesion>
    </Suspense>
  );
}

async function ConSesion({ children }: { children: React.ReactNode }) {
  // La sesión se valida contra la hora actual (vencimiento): esto solo puede resolverse en cada petición.
  await connection();
  const usuario = await obtenerUsuarioActual();
  if (!usuario) redirect("/?sesion=expirada");
  const datos = await cargarDatos(usuario);
  // La clave por usuario hace que los datos se reinicien al cambiar de cuenta: Next 16 conserva en memoria
  // las páginas visitadas (Activity), y sin la clave quedaría el estado del usuario anterior.
  return (
    <SesionProvider key={usuario.id} usuario={usuario}>
      <DatosProvider inicial={datos}>
        <AppShell>{children}</AppShell>
      </DatosProvider>
    </SesionProvider>
  );
}

function PantallaCargando() {
  return (
    <div className="grid min-h-dvh place-items-center bg-fondo" aria-busy="true">
      <div className="flex flex-col items-center gap-3 text-sm text-tinta-suave">
        <span className="size-8 animate-spin rounded-full border-2 border-linea border-t-marca" aria-hidden />
        Cargando la información…
      </div>
    </div>
  );
}
