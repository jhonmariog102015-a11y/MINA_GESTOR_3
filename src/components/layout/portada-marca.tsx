import type { Empresa } from "@/lib/types";

/**
 * Panel de marca del inicio de sesión: la imagen de la empresa ocupa todo el espacio.
 * Al fondo va la misma foto ampliada, desenfocada y oscurecida; encima, la imagen original completa
 * con los bordes desvanecidos, para que el logo se vea entero y nítido sin importar la proporción.
 */
export function PortadaMarca({ empresa }: { empresa: Empresa }) {
  if (!empresa.portadaUrl) return <section className="hidden bg-riel lg:block" aria-hidden />;
  const desvanecido = "radial-gradient(ellipse 56% 54% at 50% 50%, #000 50%, transparent 100%)";
  return (
    <section className="relative isolate flex h-[42dvh] min-h-64 items-center justify-center overflow-hidden bg-riel lg:h-auto lg:min-h-dvh">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={empresa.portadaUrl}
        alt=""
        aria-hidden
        className="absolute inset-0 -z-10 h-full w-full scale-110 object-cover blur-xl brightness-75"
      />
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_center,transparent_40%,rgb(12_10_9/0.6)_100%)]" aria-hidden />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={empresa.portadaUrl}
        alt={`${empresa.razonSocial}: logo de la empresa`}
        fetchPriority="high"
        className="w-[135%] max-w-none shrink-0 object-contain lg:w-[125%]"
        style={{ maskImage: desvanecido, WebkitMaskImage: desvanecido }}
      />
    </section>
  );
}
