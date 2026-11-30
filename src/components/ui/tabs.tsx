"use client";

import { cn } from "@/lib/cn";

export function Tabs<T extends string>({
  pestanas,
  activa,
  onChange,
  etiqueta,
}: {
  pestanas: { valor: T; etiqueta: string; icono?: React.ReactNode }[];
  activa: T;
  onChange: (v: T) => void;
  etiqueta: string;
}) {
  function alTeclado(e: React.KeyboardEvent, i: number) {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const sig = (i + (e.key === "ArrowRight" ? 1 : -1) + pestanas.length) % pestanas.length;
    onChange(pestanas[sig].valor);
    (e.currentTarget.parentElement?.children[sig] as HTMLElement | undefined)?.focus();
  }

  return (
    <div role="tablist" aria-label={etiqueta} className="flex max-w-full min-w-0 gap-1 overflow-x-auto border-b border-linea [scrollbar-width:none]">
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
            "relative flex h-11 shrink-0 items-center gap-2 px-3 text-sm font-medium transition-colors",
            "after:absolute after:inset-x-2 after:-bottom-px after:h-[3px] after:rounded-full",
            activa === p.valor ? "text-tinta after:bg-marca" : "text-tinta-suave hover:text-tinta after:bg-transparent",
          )}
        >
          {p.icono}
          {p.etiqueta}
        </button>
      ))}
    </div>
  );
}
