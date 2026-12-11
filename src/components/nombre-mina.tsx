import { IconoMina } from "@/components/ui/titulo-mina";

/**
 * El nombre con su nota entre paréntesis aparte, en gris: "Mina B" y "(por confirmar)" no se leen como un estado.
 * Con `icono` lleva el pico delante, para que no se confunda con un título.
 */
export function NombreMina({ nombre, className, icono = false }: { nombre: string; className?: string; icono?: boolean }) {
  const m = /^(.*\S)\s*(\([^()]+\))$/.exec(nombre);
  const texto = !m ? (
    nombre
  ) : (
    <>
      {m[1]} <span className="text-[13px] font-normal text-tinta-suave">{m[2].slice(1, -1)}</span>
    </>
  );
  if (!icono) return <span className={className}>{texto}</span>;
  return (
    <span className={className}>
      <IconoMina className="mr-1.5 inline-block -translate-y-px align-middle" />
      {texto}
    </span>
  );
}
