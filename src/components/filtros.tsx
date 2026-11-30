"use client";

import { useEffect } from "react";
import { Select } from "@/components/ui/fields";
import { useDatos } from "@/lib/datos/store";
import { PERIODOS, fechaCorta, rangoDePeriodo, type Periodo } from "@/lib/fechas";

export function SelectorPeriodo({ valor, onChange }: { valor: Periodo; onChange: (p: Periodo) => void }) {
  const { hoy, cargadoDesde, cargarHistorico, cargandoHistorico } = useDatos();
  const r = rangoDePeriodo(valor, hoy);
  // Un período que empieza antes de lo cargado al entrar trae el histórico del servidor.
  const faltaHistorico = r.desde < cargadoDesde;
  useEffect(() => {
    if (faltaHistorico) void cargarHistorico();
  }, [faltaHistorico, cargarHistorico]);
  return (
    <div className="flex flex-col gap-1">
      <Select aria-label="Período" value={valor} onChange={(e) => onChange(e.target.value as Periodo)} className="sm:w-48">
        {PERIODOS.map((p) => (
          <option key={p.valor} value={p.valor}>
            {p.etiqueta}
          </option>
        ))}
      </Select>
      <span className="text-xs text-tinta-suave tabular-nums">
        {cargandoHistorico
          ? "Cargando el histórico…"
          : valor === "todo"
            ? "Desde el primer registro"
            : `${fechaCorta(r.desde)} – ${fechaCorta(r.hasta)}`}
      </span>
    </div>
  );
}

export function FiltrosTablero({
  periodo,
  tituloId,
  minaId,
  onPeriodo,
  onTitulo,
  onMina,
}: {
  periodo: Periodo;
  tituloId: string;
  minaId: string;
  onPeriodo: (p: Periodo) => void;
  onTitulo: (t: string) => void;
  onMina: (m: string) => void;
}) {
  const datos = useDatos();
  const minas = datos.minas.filter((m) => tituloId === "todos" || m.tituloId === tituloId);
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
      <SelectorPeriodo valor={periodo} onChange={onPeriodo} />
      <Select
        aria-label="Título minero"
        value={tituloId}
        onChange={(e) => {
          onTitulo(e.target.value);
          onMina("todas");
        }}
        className="sm:w-44"
      >
        <option value="todos">Todos los títulos</option>
        {datos.titulos.map((t) => (
          <option key={t.id} value={t.id}>
            Título {t.codigo}
          </option>
        ))}
      </Select>
      <Select aria-label="Mina" value={minaId} onChange={(e) => onMina(e.target.value)} className="sm:w-56">
        <option value="todas">Todas las minas</option>
        {minas.map((m) => (
          <option key={m.id} value={m.id}>
            {m.nombre}
          </option>
        ))}
      </Select>
    </div>
  );
}
