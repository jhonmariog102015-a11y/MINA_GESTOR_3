import { cn } from "@/lib/cn";

type Variante = "primario" | "secundario" | "fantasma" | "peligro";
type Tamano = "sm" | "md" | "lg";

const VARIANTES: Record<Variante, string> = {
  primario: "bg-marca font-semibold text-riel hover:bg-marca-hover",
  secundario: "bg-panel text-tinta border border-borde-campo hover:bg-stone-50",
  fantasma: "text-tinta-suave hover:bg-stone-100 hover:text-tinta",
  peligro: "bg-error text-white hover:bg-error-hover",
};

const TAMANOS: Record<Tamano, string> = {
  sm: "h-8 px-3 text-sm gap-1.5",
  md: "h-10 px-4 text-sm gap-2",
  lg: "h-12 px-5 text-base gap-2",
};

export function buttonClass(variante: Variante = "primario", tamano: Tamano = "md", extra?: string) {
  return cn(
    "inline-flex items-center justify-center rounded-lg font-medium transition-[background-color,transform] duration-150 [&_svg]:shrink-0",
    "active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca-fuerte",
    VARIANTES[variante],
    TAMANOS[tamano],
    extra,
  );
}

export function Button({
  variante = "primario",
  tamano = "md",
  className,
  type = "button",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variante?: Variante; tamano?: Tamano }) {
  return <button type={type} className={buttonClass(variante, tamano, className)} {...props} />;
}
