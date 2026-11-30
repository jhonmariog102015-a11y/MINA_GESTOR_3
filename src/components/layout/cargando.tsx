/** Esqueleto que se muestra mientras carga una página. */
export function CargandoPagina() {
  return (
    <div aria-busy="true" aria-label="Cargando" className="animate-pulse">
      <div className="h-4 w-40 rounded bg-stone-200" />
      <div className="mt-3 h-7 w-64 rounded bg-stone-200" />
      <div className="mt-6 h-11 w-full rounded bg-stone-200/70" />
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div className="h-40 rounded-xl bg-stone-200/70" />
        <div className="h-40 rounded-xl bg-stone-200/70" />
      </div>
    </div>
  );
}
