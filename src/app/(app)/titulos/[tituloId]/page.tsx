import { Suspense } from "react";
import type { Metadata } from "next";
import { TituloDetalleView } from "@/features/titulos/titulo-detalle-view";
import { CargandoPagina } from "@/components/layout/cargando";

export const metadata: Metadata = { title: "Título minero" };

// Los parámetros de la URL se leen dentro de <Suspense> para que la navegación sea instantánea.
export default function TituloPage({ params }: PageProps<"/titulos/[tituloId]">) {
  return (
    <Suspense fallback={<CargandoPagina />}>
      <TituloContenido params={params} />
    </Suspense>
  );
}

async function TituloContenido({ params }: { params: PageProps<"/titulos/[tituloId]">["params"] }) {
  const { tituloId } = await params;
  return <TituloDetalleView tituloId={tituloId} />;
}
