import { Suspense } from "react";
import type { Metadata } from "next";
import { MinaView } from "@/features/minas/mina-view";
import { CargandoPagina } from "@/components/layout/cargando";

export const metadata: Metadata = { title: "Mina" };

// Los parámetros de la URL se leen dentro de <Suspense> para que la navegación sea instantánea.
// La mina se busca en los datos que ya cargó el layout; si no existe, la vista lo indica.
export default function MinaPage({ params }: PageProps<"/minas/[minaId]">) {
  return (
    <Suspense fallback={<CargandoPagina />}>
      <MinaContenido params={params} />
    </Suspense>
  );
}

async function MinaContenido({ params }: { params: PageProps<"/minas/[minaId]">["params"] }) {
  const { minaId } = await params;
  return <MinaView minaId={minaId} />;
}
