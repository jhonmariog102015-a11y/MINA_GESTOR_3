"use client";

import { ClipboardList, FileSpreadsheet, Info, Lock, MessageSquareWarning, OctagonAlert, Truck, Users, Wallet, Wrench } from "lucide-react";
import { useSesion } from "@/lib/datos/sesion";
import { puedeRegistrar } from "@/lib/permisos";
import Link from "next/link";
import { EtiquetaTitulo, SelloEncabezado } from "@/components/ui/titulo-mina";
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
import { ESTADOS_MINA, etiquetaEstadoMina, type EstadoMina } from "@/lib/estado-mina";

type Pestana = "resumen" | "produccion" | "novedades" | "despachos" | "personal" | "regalias" | "nomina";
const PESTANAS: readonly Pestana[] = ["resumen", "produccion", "novedades", "despachos", "personal", "regalias", "nomina"];

function AvisoEstado({ estado }: { estado: EstadoMina }) {
  const aviso = ESTADOS_MINA[estado].aviso;
  if (!aviso) return null;
  const Icono = aviso.grave ? OctagonAlert : Wrench;
  return (
    <div
      role="status"
      className={cn(
        "mb-4 flex items-start gap-2 rounded-xl border px-4 py-3 text-sm",
        aviso.grave ? "border-error-borde bg-error-suave text-error" : "border-aviso-borde bg-aviso-suave/60 text-aviso",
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
  const { rol } = useSesion();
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
          { href: `/titulos/${titulo.id}`, etiqueta: `Título ${titulo.codigo}`, ficha: titulo.codigo },
        ]}
        titulo={mina.nombre}
        icono={<SelloEncabezado de="mina" />}
        junto={
          <Link href={`/titulos/${titulo.id}`} aria-label={`Ver título ${titulo.codigo}`} className="rounded-md hover:opacity-85">
            <EtiquetaTitulo codigo={titulo.codigo} pequena />
          </Link>
        }
        subtitulo={`Título ${titulo.codigo} · ${etiquetaEstadoMina(mina.estado)} · coche de ${fmtUno(mina.capacidadCocheTon)} t`}
        descripcion={
          <span className="inline-flex flex-wrap items-center gap-2">
            <EstadoMinaBadge estado={mina.estado} />
            <span>Coche de {fmtUno(mina.capacidadCocheTon)} t</span>
          </span>
        }
      />

      <AvisoEstado estado={mina.estado} />

      <Tabs
        // En el celular, sin aviso de estado, las pestañas quedan pegadas a la barra superior.
        className={ESTADOS_MINA[mina.estado].aviso ? undefined : "max-sm:-mt-5"}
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

      {!puedeRegistrar(rol) && (
        <p className="-mx-4 flex items-center gap-2 border-b border-linea bg-stone-100 px-4 py-2.5 text-sm text-tinta-suave sm:hidden">
          <Lock className="size-4 shrink-0" aria-hidden /> Usted tiene acceso de solo consulta: puede ver y exportar, pero no cambiar datos.
        </p>
      )}

      <div className="mt-5 max-sm:mt-0">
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

