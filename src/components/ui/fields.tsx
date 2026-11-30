import { useId } from "react";
import { cn } from "@/lib/cn";

const CAMPO =
  "h-10 w-full rounded-lg border border-linea bg-panel px-3 text-sm text-tinta placeholder:text-stone-400 " +
  "focus:border-marca focus:outline-2 focus:outline-marca/20 disabled:bg-stone-50 disabled:text-tinta-suave";

export function Field({
  etiqueta,
  ayuda,
  children,
}: {
  etiqueta: string;
  ayuda?: string;
  children: (id: string) => React.ReactNode;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {etiqueta}
      </label>
      {children(id)}
      {ayuda && <p className="text-xs text-tinta-suave">{ayuda}</p>}
    </div>
  );
}

export function Input({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(CAMPO, className)} {...props} />;
}

export function Select({ className, children, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cn(CAMPO, "cursor-pointer pr-8", className)} {...props}>
      {children}
    </select>
  );
}

export function Textarea({ className, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(CAMPO, "h-auto min-h-20 py-2", className)} {...props} />;
}

/** Selector de opciones en una fila (por ejemplo, Coches / Toneladas). */
export function Segmented<T extends string>({
  opciones,
  valor,
  onChange,
  etiqueta,
}: {
  opciones: { valor: T; etiqueta: string }[];
  valor: T;
  onChange: (v: T) => void;
  etiqueta: string;
}) {
  return (
    <div role="radiogroup" aria-label={etiqueta} className="inline-flex rounded-lg border border-linea bg-stone-100 p-0.5">
      {opciones.map((o) => (
        <button
          key={o.valor}
          type="button"
          role="radio"
          aria-checked={valor === o.valor}
          onClick={() => onChange(o.valor)}
          className={cn(
            "h-8 rounded-md px-3 text-sm font-medium transition-colors",
            valor === o.valor ? "bg-panel text-tinta shadow-sm" : "text-tinta-suave hover:text-tinta",
          )}
        >
          {o.etiqueta}
        </button>
      ))}
    </div>
  );
}
