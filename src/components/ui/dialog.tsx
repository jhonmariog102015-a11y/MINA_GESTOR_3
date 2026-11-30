"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";

/** Diálogo modal nativo (<dialog>), accesible y con cierre al tocar fuera. */
export function Dialog({
  abierto,
  onClose,
  titulo,
  descripcion,
  children,
  pie,
}: {
  abierto: boolean;
  onClose: () => void;
  titulo: string;
  descripcion?: string;
  children: React.ReactNode;
  pie?: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (abierto && !d.open) d.showModal();
    if (!abierto && d.open) d.close();
  }, [abierto]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="m-auto w-[min(92vw,520px)] overscroll-contain rounded-2xl border border-linea bg-panel p-0 text-tinta shadow-xl"
    >
      <div className="flex items-start justify-between gap-4 border-b border-linea px-5 py-4">
        <div>
          <h2 className="text-base font-semibold">{titulo}</h2>
          {descripcion && <p className="mt-1 text-sm text-tinta-suave">{descripcion}</p>}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar"
          className="rounded-md p-1 text-tinta-suave hover:bg-stone-100 hover:text-tinta"
        >
          <X className="size-5" />
        </button>
      </div>
      <div className="max-h-[65dvh] overflow-y-auto px-5 py-4">{children}</div>
      {pie && <div className="flex justify-end gap-2 border-t border-linea px-5 py-3">{pie}</div>}
    </dialog>
  );
}
