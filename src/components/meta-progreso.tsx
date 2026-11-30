import { ETIQUETA_PERIODO_META, type AvanceMeta } from "@/lib/calculos";
import { fechaCorta } from "@/lib/fechas";
import { fmtEntero, fmtTon } from "@/lib/formato";
import { cn } from "@/lib/cn";

/** Barra de avance de una meta de producción. */
export function MetaProgreso({ avance }: { avance: AvanceMeta }) {
  const pct = Math.round(avance.avance * 100);
  const diaria = avance.periodo === "DIARIA";
  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-sm text-tinta-suave">
          Meta {ETIQUETA_PERIODO_META[avance.periodo]}: <strong className="text-tinta">{fmtTon(avance.meta)}</strong>
          {diaria && " por día"}
        </p>
        <p className={cn("text-2xl font-semibold tabular-nums", avance.atrasada ? "text-amber-700" : "text-emerald-700")}>
          {fmtEntero(pct)} %
        </p>
      </div>
      <div
        className="mt-2 h-2.5 overflow-hidden rounded-full bg-stone-100"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.min(pct, 100)}
        aria-label="Avance de la meta"
      >
        <div
          className={cn("h-full rounded-full", avance.atrasada ? "bg-acopio" : "bg-emerald-600")}
          style={{ width: `${Math.min(pct, 100)}%` }}
        />
      </div>
      <p className="mt-2 text-sm text-tinta-suave tabular-nums">
        {diaria
          ? `Promedio del mes: ${fmtTon(avance.logrado)} por día`
          : `${fmtTon(avance.logrado)} del ${fechaCorta(avance.rango.desde)} al ${fechaCorta(avance.rango.hasta)}`}
        {avance.proyeccion !== null && ` · proyección al cierre: ${fmtTon(avance.proyeccion)}`}
      </p>
      <p className={cn("mt-1 text-xs font-medium", avance.atrasada ? "text-amber-700" : "text-emerald-700")}>
        {avance.atrasada ? "Al ritmo actual no se alcanza la meta" : "Al ritmo actual se cumple la meta"}
      </p>
    </div>
  );
}
