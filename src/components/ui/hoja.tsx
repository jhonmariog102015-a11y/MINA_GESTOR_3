"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { FOCO } from "@/components/ui/fields";
import { cn } from "@/lib/cn";

/** Hoja que sube desde abajo en el celular, del alto de su contenido. */
export function Hoja({
  abierta,
  onClose,
  titulo,
  sub,
  children,
}: {
  abierta: boolean;
  onClose: () => void;
  titulo: string;
  sub?: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (abierta && !d.open) d.showModal();
    if (!abierta && d.open) d.close();
  }, [abierta]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      aria-label={titulo}
      className="mx-0 mt-auto mb-0 max-h-[88dvh] w-full max-w-none overflow-y-auto overscroll-contain rounded-t-xl bg-panel p-0 pb-[env(safe-area-inset-bottom)] text-tinta shadow-xl backdrop:bg-black/50"
    >
      <div className="flex items-start gap-2 border-b border-linea py-3 pr-2 pl-4">
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-lg font-bold">{titulo}</h2>
          {sub && <p className="text-[13px] text-tinta-suave">{sub}</p>}
        </div>
        <button type="button" onClick={onClose} aria-label="Cerrar" className={cn("grid size-11 place-items-center rounded-lg text-tinta-suave", FOCO)}>
          <X className="size-5" aria-hidden />
        </button>
      </div>
      {children}
    </dialog>
  );
}
