/** El nombre con su nota entre paréntesis aparte, en gris: "Mina B" y "(por confirmar)" no se leen como un estado. */
export function NombreMina({ nombre, className }: { nombre: string; className?: string }) {
  const m = /^(.*\S)\s*(\([^()]+\))$/.exec(nombre);
  if (!m) return <span className={className}>{nombre}</span>;
  return (
    <span className={className}>
      {m[1]} <span className="text-[13px] font-normal text-tinta-suave">{m[2].slice(1, -1)}</span>
    </span>
  );
}
