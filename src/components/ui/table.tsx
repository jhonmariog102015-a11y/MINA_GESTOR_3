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
        "sticky top-0 z-10 border-b border-linea bg-stone-50 px-3 py-2.5 text-xs font-semibold tracking-wide text-tinta-suave uppercase whitespace-nowrap",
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
