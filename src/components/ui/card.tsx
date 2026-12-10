import { cn } from "@/lib/cn";

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  // min-w-0: dentro de un grid, evita que una tabla ancha estire la página en el celular.
  return <div className={cn("min-w-0 rounded-xl border border-linea bg-panel", className)} {...props} />;
}

export function CardHeader({
  titulo,
  descripcion,
  accion,
}: {
  titulo: string;
  descripcion?: string;
  accion?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-linea px-4 py-3 sm:px-5">
      <div>
        <h2 className="font-display text-[15px] font-bold">{titulo}</h2>
        {descripcion && <p className="mt-0.5 text-sm text-tinta-suave">{descripcion}</p>}
      </div>
      {accion}
    </div>
  );
}

export function StatCard({
  etiqueta,
  valor,
  detalle,
  acento,
  icono,
  className,
}: {
  etiqueta: string;
  valor: string;
  detalle?: React.ReactNode;
  acento?: "carbon" | "acopio" | "marca";
  icono?: React.ReactNode;
  className?: string;
}) {
  // El color de la serie va en un punto junto a la etiqueta (no en una franja al borde de la tarjeta).
  const punto = acento && { carbon: "bg-carbon", acopio: "bg-despacho", marca: "bg-marca" }[acento];
  return (
    // @container: el tamaño de la cifra depende del ancho de la tarjeta, no de la pantalla,
    // así en celular (dos tarjetas por fila) la cifra cabe completa en una línea.
    <Card className={cn("@container relative overflow-hidden p-3.5 sm:p-4", className)}>
      <div className="flex items-start justify-between gap-2 text-[13px] leading-snug text-tinta-suave sm:text-sm">
        <span className="flex items-baseline gap-1.5">
          {punto && <span className={cn("size-2 shrink-0 translate-y-[-1px] rounded-full", punto)} aria-hidden />}
          {etiqueta}
        </span>
        {icono}
      </div>
      <p className="mt-1.5 font-display text-lg font-bold whitespace-nowrap tabular-nums tracking-tight @[12.5rem]:text-2xl">
        {valor}
      </p>
      {detalle && <p className="mt-1 text-[13px] leading-snug text-tinta-suave tabular-nums sm:text-sm">{detalle}</p>}
    </Card>
  );
}
