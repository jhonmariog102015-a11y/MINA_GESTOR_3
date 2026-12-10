import type { Empresa } from "@/lib/types";

/**
 * Marca del inicio de sesión.
 * - Celular: una franja arriba con la foto de carbón (el borde de la portada, sin el logo pegado), el emblema
 *   nítido y la razón social en texto real. Mide lo mismo en todos los estados, para que nada salte.
 * - Computador: la portada completa a la izquierda, con la foto ampliada y desenfocada detrás.
 */
export function PortadaMarca({ empresa }: { empresa: Empresa }) {
  const desvanecido = "radial-gradient(ellipse 56% 54% at 50% 50%, #000 50%, transparent 100%)";
  return (
    <>
      <section className="relative isolate flex h-56 flex-col items-center justify-center gap-2.5 overflow-hidden lg:hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/marca/carbotrans-fondo-ingreso.jpg"
          alt=""
          aria-hidden
          fetchPriority="high"
          className="absolute inset-0 -z-10 h-full w-full object-cover object-[center_20%] brightness-[0.7]"
        />
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-riel/15 via-transparent to-riel" aria-hidden />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={empresa.logoUrl ?? "/marca/carbotrans-emblema-192.png"}
          alt=""
          aria-hidden
          width={76}
          height={76}
          className="size-[76px] rounded-2xl object-cover shadow-[0_6px_20px_rgb(0_0_0/0.45)]"
        />
        <p className="font-display text-[17px] font-bold tracking-[0.02em] text-marca-claro [text-shadow:0_1px_6px_rgb(0_0_0/0.6)]">
          {empresa.razonSocial}
        </p>
      </section>

      {empresa.portadaUrl ? (
        <section className="relative isolate hidden items-center justify-center overflow-hidden bg-riel lg:flex lg:min-h-dvh">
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
            className="w-[125%] max-w-none shrink-0 object-contain"
            style={{ maskImage: desvanecido, WebkitMaskImage: desvanecido }}
          />
        </section>
      ) : (
        <section className="hidden bg-riel lg:block" aria-hidden />
      )}
    </>
  );
}
