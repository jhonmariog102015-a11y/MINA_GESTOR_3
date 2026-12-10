import { useId } from "react";
import { cn } from "@/lib/cn";

// Borde de 3,75:1 y foco en dorado oscuro (6:1): se distinguen al sol. El dorado claro (2,4:1) queda solo
// para rellenos con texto negro encima.
const CAMPO =
  "h-10 w-full rounded-lg border border-borde-campo bg-panel px-3 text-sm text-tinta placeholder:text-stone-500 " +
  "focus:border-marca-fuerte focus:outline-2 focus:outline-offset-1 focus:outline-marca-fuerte disabled:bg-stone-50 disabled:text-tinta-suave";

/** Foco visible para botones propios (los que no usan <Button>). */
export const FOCO = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca-fuerte";

export function Field({
  etiqueta,
  ayuda,
  className,
  children,
}: {
  etiqueta: string;
  ayuda?: string;
  className?: string;
  children: (id: string) => React.ReactNode;
}) {
  const id = useId();
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-sm font-medium">
        {etiqueta}
      </label>
      {children(id)}
      {ayuda && <p className="text-sm text-tinta-suave">{ayuda}</p>}
    </div>
  );
}

export function Input({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(CAMPO, className)} {...props} />;
}

export function Select({ className, children, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cn(CAMPO, "select-flecha cursor-pointer pr-9", className)} {...props}>
      {children}
    </select>
  );
}

export function Textarea({ className, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(CAMPO, "h-auto min-h-20 py-2", className)} {...props} />;
}

/**
 * Selector de opciones en una fila (por ejemplo, el turno). La opción elegida va en negro con texto blanco,
 * para que se distinga al sol. Se maneja con las flechas como un grupo de opciones.
 * `grande`: 48 px de alto, para el registro diario (se toca con guantes).
 */
export function Segmented<T extends string>({
  opciones,
  valor,
  onChange,
  etiqueta,
  grande = false,
}: {
  opciones: { valor: T; etiqueta: string }[];
  valor: T;
  onChange: (v: T) => void;
  etiqueta: string;
  grande?: boolean;
}) {
  function alTeclado(e: React.KeyboardEvent<HTMLButtonElement>, i: number) {
    const paso = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!paso) return;
    e.preventDefault();
    const sig = (i + paso + opciones.length) % opciones.length;
    onChange(opciones[sig].valor);
    (e.currentTarget.parentElement?.children[sig] as HTMLElement | undefined)?.focus();
  }
  return (
    <div role="radiogroup" aria-label={etiqueta} className={cn("inline-flex rounded-lg border border-borde-campo bg-stone-100 p-0.5", grande && "lg:flex lg:w-full")}>
      {opciones.map((o, i) => (
        <button
          key={o.valor}
          type="button"
          role="radio"
          aria-checked={valor === o.valor}
          tabIndex={valor === o.valor ? 0 : -1}
          onClick={() => onChange(o.valor)}
          onKeyDown={(e) => alTeclado(e, i)}
          className={cn(
            "rounded-md px-3 text-sm font-medium whitespace-nowrap transition-colors",
            FOCO,
            grande ? "h-12 min-w-12 flex-1 px-4 text-base" : "h-9",
            valor === o.valor ? "bg-tinta text-white shadow-sm" : "text-tinta-suave hover:text-tinta",
          )}
        >
          {o.etiqueta}
        </button>
      ))}
    </div>
  );
}
