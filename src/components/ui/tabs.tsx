"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";
import { FOCO } from "@/components/ui/fields";

export function Tabs<T extends string>({
  pestanas,
  activa,
  onChange,
  etiqueta,
  className,
}: {
  pestanas: { valor: T; etiqueta: string; icono?: React.ReactNode }[];
  activa: T;
  onChange: (v: T) => void;
  etiqueta: string;
  className?: string;
}) {
  function alTeclado(e: React.KeyboardEvent, i: number) {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const sig = (i + (e.key === "ArrowRight" ? 1 : -1) + pestanas.length) % pestanas.length;
    onChange(pestanas[sig].valor);
    (e.currentTarget.parentElement?.children[sig] as HTMLElement | undefined)?.focus();
  }

  // En pantallas angostas las pestañas se desplazan de lado: una sombra con flecha avisa que hay más a la derecha.
  const ref = useRef<HTMLDivElement>(null);
  const [hayMas, setHayMas] = useState(false);
  const [hayAntes, setHayAntes] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const medir = () => {
      setHayMas(el.scrollWidth - el.scrollLeft - el.clientWidth > 4);
      setHayAntes(el.scrollLeft > 4);
    };
    medir();
    el.addEventListener("scroll", medir, { passive: true });
    const obs = new ResizeObserver(medir);
    obs.observe(el);
    return () => {
      el.removeEventListener("scroll", medir);
      obs.disconnect();
    };
  }, []);
  // La pestaña elegida siempre queda a la vista.
  useEffect(() => {
    ref.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [activa]);

  return (
    // En el celular la franja de pestañas va de borde a borde, en blanco y sin íconos.
    <div className={cn("relative max-sm:-mx-4 max-sm:bg-panel", className)}>
      <div
        ref={ref}
        role="tablist"
        aria-label={etiqueta}
        className="flex max-w-full min-w-0 gap-1 overflow-x-auto border-b border-linea [scrollbar-width:none] max-sm:gap-0.5 max-sm:px-2"
      >
        {pestanas.map((p, i) => (
          <button
            key={p.valor}
            role="tab"
            type="button"
            aria-selected={activa === p.valor}
            tabIndex={activa === p.valor ? 0 : -1}
            onClick={() => onChange(p.valor)}
            onKeyDown={(e) => alTeclado(e, i)}
            className={cn(
              "relative flex h-11 shrink-0 items-center gap-2 px-3 text-sm font-medium transition-colors max-sm:h-12 max-sm:px-2.5 max-sm:font-semibold max-sm:[&>svg]:hidden",
              FOCO,
              "focus-visible:-outline-offset-2",
              "after:absolute after:inset-x-2 after:-bottom-px after:h-[3px] after:rounded-full",
              activa === p.valor ? "text-tinta after:bg-marca-fuerte" : "text-tinta-suave hover:text-tinta after:bg-transparent",
            )}
          >
            {p.icono}
            {p.etiqueta}
          </button>
        ))}
      </div>
      {hayMas && (
        <button
          type="button"
          tabIndex={-1}
          aria-hidden
          onClick={() => ref.current?.scrollBy({ left: ref.current.clientWidth * 0.7, behavior: "smooth" })}
          className="absolute inset-y-0 right-0 flex w-16 items-center justify-end bg-linear-to-l from-fondo from-30% to-transparent pb-px text-tinta-suave max-sm:w-12 max-sm:from-panel max-sm:pr-1"
        >
          <ChevronRight className="size-4" />
        </button>
      )}
      {hayAntes && (
        <span aria-hidden className="pointer-events-none absolute inset-y-0 left-0 mb-px w-7 bg-linear-to-r from-fondo to-transparent max-sm:from-panel" />
      )}
    </div>
  );
}
