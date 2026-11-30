import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { CargandoPagina } from "@/components/layout/cargando";
import { ActividadView } from "@/features/actividad/actividad-view";
import { puedeVerActividad } from "@/lib/permisos";
import { ultimaActividad } from "@/server/actividad";
import { obtenerUsuarioActual } from "@/server/auth";

export const metadata: Metadata = { title: "Actividad" };

export default function ActividadPage() {
  // La actividad se lee en cada visita: va detrás de <Suspense> para que el menú responda al instante.
  return (
    <Suspense fallback={<CargandoPagina />}>
      <Actividad />
    </Suspense>
  );
}

async function Actividad() {
  await connection();
  // El registro solo sale del servidor para quien puede verlo; la vista repite el control para el mensaje.
  const usuario = await obtenerUsuarioActual();
  const filas = usuario && puedeVerActividad(usuario.rol) ? await ultimaActividad() : [];
  return <ActividadView filas={filas} />;
}
