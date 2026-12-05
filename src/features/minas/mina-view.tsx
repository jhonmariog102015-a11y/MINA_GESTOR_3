"use client";

import { ClipboardList, FileSpreadsheet, Info, MessageSquareWarning, OctagonAlert, Truck, Users, Wallet, Wrench } from "lucide-react";
import { Tabs } from "@/components/ui/tabs";
import { PageHeader, Restringido } from "@/components/layout/page-header";
import { EstadoMinaBadge } from "@/features/titulos/estado-mina";
import { useDatos } from "@/lib/datos/store";
import { NoEncontrado } from "@/components/layout/no-encontrado";
import { fmtUno } from "@/lib/formato";
import { puedeConsultar } from "@/lib/permisos";
import { useParametro } from "@/lib/use-parametro";
import { useTituloDePestana } from "@/lib/use-titulo-pestana";
import { TabResumen } from "./tab-resumen";
import { TabProduccion } from "./tab-produccion";
import { TabDespachos } from "./tab-despachos";
import { TabPersonal } from "./tab-personal";
import { TabRegalias } from "./tab-regalias";
import { TabNominaMargen } from "./tab-nomina-margen";
import { TabNovedades } from "./tab-novedades";
import { cn } from "@/lib/cn";
import type { EstadoMina } from "@/lib/types";

type Pestana = "resumen" | "produccion" | "novedades" | "despachos" | "personal" | "regalias" | "nomina";
const PESTANAS: readonly Pestana[] = ["resumen", "produccion", "novedades", "despachos", "personal", "regalias", "nomina"];

/** Qué implica el estado de la mina, para las que no están activas. */
const AVISO_ESTADO: Partial<Record<EstadoMina, { titulo: string; texto: string; grave: boolean }>> = {
  MANTENIMIENTO: {
    titulo: "Mina en mantenimiento.",
    texto: "No se registra producción mientras dure. Los despachos del carbón que quedó en patio sí se pueden registrar.",
    grave: false,
  },
  CIERRE: {
    titulo: "Mina en cierre.",
    texto: "No se registra producción. Se pueden registrar los despachos del carbón que quede en patio.",
    grave: false,
  },
  ABANDONO: {
    titulo: "Mina abandonada.",
    texto: "No se registran producción ni despachos. Los datos anteriores se conservan para consulta.",
    grave: true,
  },
};

function AvisoEstado({ estado }: { estado: EstadoMina }) {
  const aviso = AVISO_ESTADO[estado];
  if (!aviso) return null;
  const Icono = aviso.grave ? OctagonAlert : Wrench;
  return (
    <div
      role="status"
      className={cn(
        "mb-4 flex items-start gap-2 rounded-xl border px-4 py-3 text-sm",
        aviso.grave ? "border-rose-200 bg-rose-50 text-rose-900" : "border-amber-200 bg-amber-50 text-amber-900",
      )}
    >
      <Icono className="mt-0.5 size-4 shrink-0" aria-hidden />
      <p>
        <strong>{aviso.titulo}</strong> {aviso.texto}
      </p>
    </div>
  );
}

export function MinaView({ minaId }: { minaId: string }) {
  // La pestaña queda en la dirección (?pestana=produccion): se conserva al recargar y se puede compartir.
  const [pestana, setPestana] = useParametro<Pestana>("pestana", "resumen", PESTANAS);
  const datos = useDatos();
  const mina = datos.minas.find((m) => m.id === minaId);
  const titulo = mina && datos.titulos.find((t) => t.id === mina.tituloId);
  useTituloDePestana(mina?.nombre);
  if (!mina || !titulo) return <NoEncontrado que="la mina" volver={{ href: "/titulos", etiqueta: "Ver títulos y minas" }} />;

  return (
    <Restringido permitido={puedeConsultar}>
      <PageHeader
        migas={[
          { href: "/titulos", etiqueta: "Títulos y minas" },
          { href: `/titulos/${titulo.id}`, etiqueta: `Título ${titulo.codigo}` },
        ]}
        titulo={mina.nombre}
        descripcion={
          <span className="inline-flex flex-wrap items-center gap-2">
            <EstadoMinaBadge estado={mina.estado} />
            <span>Coche de {fmtUno(mina.capacidadCocheTon)} t</span>
          </span>
        }
      />

      <AvisoEstado estado={mina.estado} />

      <Tabs
        etiqueta="Secciones de la mina"
        activa={pestana}
        onChange={setPestana}
        pestanas={[
          { valor: "resumen", etiqueta: "Resumen", icono: <Info className="size-4" aria-hidden /> },
          { valor: "produccion", etiqueta: "Producción", icono: <ClipboardList className="size-4" aria-hidden /> },
          { valor: "novedades", etiqueta: "Novedades", icono: <MessageSquareWarning className="size-4" aria-hidden /> },
          { valor: "despachos", etiqueta: "Despachos", icono: <Truck className="size-4" aria-hidden /> },
          { valor: "personal", etiqueta: "Personal", icono: <Users className="size-4" aria-hidden /> },
          { valor: "regalias", etiqueta: "Regalías", icono: <FileSpreadsheet className="size-4" aria-hidden /> },
          { valor: "nomina", etiqueta: "Nómina y margen", icono: <Wallet className="size-4" aria-hidden /> },
        ]}
      />

      <div className="mt-5">
        {pestana === "resumen" && <TabResumen mina={mina} tituloCodigo={titulo.codigo} />}
        {pestana === "produccion" && <TabProduccion mina={mina} />}
        {pestana === "novedades" && <TabNovedades mina={mina} />}
        {pestana === "despachos" && <TabDespachos mina={mina} />}
        {pestana === "personal" && <TabPersonal mina={mina} />}
        {pestana === "regalias" && <TabRegalias mina={mina} />}
        {pestana === "nomina" && <TabNominaMargen mina={mina} />}
      </div>
    </Restringido>
  );
}

