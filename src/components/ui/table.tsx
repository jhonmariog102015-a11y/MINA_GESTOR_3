import { cn } from "@/lib/cn";

/** Contenedor accesible con scroll horizontal y encabezado fijo. */
export function TableWrap({
  titulo,
  className,
  children,
}: {
  titulo: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div role="region" aria-label={titulo} tabIndex={0} className={cn("overflow-x-auto lg:max-h-[560px] lg:overflow-auto", className)}>
      <table className="w-full border-collapse text-sm tabular-nums">
        <caption className="sr-only">{titulo}</caption>
        {children}
      </table>
    </div>
  );
}

export function Th({ className, num, ...props }: React.ThHTMLAttributes<HTMLTableCellElement> & { num?: boolean }) {
  return (
    <th
      scope="col"
      className={cn(
        "sticky top-0 z-10 border-b border-linea bg-stone-50 px-3 py-2.5 text-[13px] font-semibold text-tinta-suave whitespace-nowrap",
        num ? "text-right" : "text-left",
        className,
      )}
      {...props}
    />
  );
}

export function Td({ className, num, ...props }: React.TdHTMLAttributes<HTMLTableCellElement> & { num?: boolean }) {
  return (
    <td
      className={cn("border-b border-linea px-3 py-2.5 whitespace-nowrap", num && "text-right", className)}
      {...props}
    />
  );
}

export type Orden<K extends string> = { clave: K; desc: boolean };

/** Encabezado que ordena la tabla al hacer clic; el segundo clic invierte el orden. */
export function ThOrden<K extends string>({
  clave,
  orden,
  onOrden,
  num,
  className,
  title,
  children,
}: {
  clave: K;
  orden: Orden<K>;
  onOrden: (o: Orden<K>) => void;
  num?: boolean;
  className?: string;
  title?: string;
  children: React.ReactNode;
}) {
  const activo = orden.clave === clave;
  return (
    <Th num={num} className={className} aria-sort={activo ? (orden.desc ? "descending" : "ascending") : "none"}>
      <button
        type="button"
        title={title}
        onClick={() => onOrden({ clave, desc: activo ? !orden.desc : num === true })}
        className={cn("group/th inline-flex items-center gap-1 hover:text-tinta", activo && "text-tinta", num && "flex-row-reverse")}
      >
        {children}
        <span aria-hidden className={cn("text-[11px]", !activo && "opacity-0 group-hover/th:opacity-40")}>
          {activo && !orden.desc ? "▲" : "▼"}
        </span>
      </button>
    </Th>
  );
}
