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
  titulo: React.ReactNode;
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
      // En el celular el diálogo es una hoja que sube desde abajo, a todo el ancho.
      className="m-auto w-[min(92vw,520px)] overscroll-contain rounded-2xl border border-linea bg-panel p-0 text-tinta shadow-xl backdrop:bg-black/50 max-sm:mx-0 max-sm:mt-auto max-sm:mb-0 max-sm:w-full max-sm:max-w-none max-sm:rounded-b-none max-sm:rounded-t-xl max-sm:max-h-[92dvh] max-sm:border-0 max-sm:pb-[env(safe-area-inset-bottom)] max-sm:open:flex max-sm:open:flex-col"
    >
      <div className="flex items-start justify-between gap-4 border-b border-linea px-5 py-4 max-sm:px-4 max-sm:py-3">
        <div>
          <h2 className="text-base font-semibold max-sm:font-display max-sm:text-lg max-sm:font-bold">{titulo}</h2>
          {descripcion && <p className="mt-1 text-sm text-tinta-suave">{descripcion}</p>}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar"
          className="rounded-md p-1 text-tinta-suave hover:bg-stone-100 hover:text-tinta max-sm:-mr-2 max-sm:grid max-sm:size-11 max-sm:place-items-center max-sm:p-0"
        >
          <X className="size-5" />
        </button>
      </div>
      <div className="max-h-[65dvh] overflow-y-auto px-5 py-4 max-sm:max-h-none max-sm:min-h-0 max-sm:flex-1 max-sm:px-4">{children}</div>
      {pie && <div className="flex justify-end gap-2 border-t border-linea px-5 py-3 max-sm:px-4 max-sm:*:h-12 max-sm:*:flex-1">{pie}</div>}
    </dialog>
  );
}
