"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { fechaCorta } from "@/lib/fechas";
import { fmtDos, fmtEntero, fmtUno } from "@/lib/formato";
import type { PuntoDiario } from "@/lib/calculos";
import { useSyncExternalStore } from "react";

/** Con "reducir movimiento" en el sistema, las gráficas aparecen dibujadas, sin animación. */
function useAnimar() {
  return !useSyncExternalStore(
    (avisar) => {
      const m = window.matchMedia("(prefers-reduced-motion: reduce)");
      m.addEventListener("change", avisar);
      return () => m.removeEventListener("change", avisar);
    },
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );
}

const EJE = { fontSize: 12, fill: "#78716c" };
/** El texto de la leyenda va en color de texto; el color de la serie queda en el ícono. */
const textoLeyenda = (valor: string) => <span style={{ color: "#44403c" }}>{valor}</span>;
const CARBON = "#292524";
const PENA = "#a8a29e";
const ACOPIO = "#a07a2c";
const MARCA = "#a8822f";

export type Unidad = "toneladas" | "coches";

export function ProduccionDiariaChart({ datos, unidad }: { datos: PuntoDiario[]; unidad: Unidad }) {
  const animar = useAnimar();
  const filas = datos.map((d) => ({
    fecha: d.fecha,
    carbon: unidad === "toneladas" ? d.tonCarbon : d.cochesCarbon,
    pena: unidad === "toneladas" ? d.tonPena : d.cochesPena,
  }));
  const sufijo = unidad === "toneladas" ? " t" : " coches";
  return (
    <ResponsiveContainer width="100%" height={260}>
      <LineChart data={filas} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
        <CartesianGrid stroke="#e7e5e4" vertical={false} />
        <XAxis dataKey="fecha" tickFormatter={fechaCorta} tick={EJE} tickLine={false} axisLine={false} minTickGap={24} />
        <YAxis tick={EJE} tickLine={false} axisLine={false} width={44} tickFormatter={(v: number) => fmtEntero(v)} />
        <Tooltip
          labelFormatter={(f) => fechaCorta(String(f))}
          formatter={(v) => `${fmtUno(Number(v))}${sufijo}`}
          contentStyle={{ borderRadius: 10, borderColor: "#e7e5e4", fontSize: 13 }}
        />
        <Legend iconType="plainline" wrapperStyle={{ fontSize: 13 }} formatter={textoLeyenda} />
        <Line isAnimationActive={animar} name="Carbón" dataKey="carbon" stroke={CARBON} strokeWidth={2} dot={filas.length <= 20} />
        <Line isAnimationActive={animar} name="Peña" dataKey="pena" stroke={PENA} strokeWidth={2} dot={filas.length <= 20} />
      </LineChart>
    </ResponsiveContainer>
  );
}

export function PorTituloChart({ datos }: { datos: { titulo: string; carbon: number; despachado: number }[] }) {
  const animar = useAnimar();
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={datos} margin={{ top: 8, right: 12, left: 0, bottom: 0 }} barGap={4}>
        <CartesianGrid stroke="#e7e5e4" vertical={false} />
        <XAxis dataKey="titulo" tick={EJE} tickLine={false} axisLine={false} />
        <YAxis tick={EJE} tickLine={false} axisLine={false} width={44} tickFormatter={(v: number) => fmtEntero(v)} />
        <Tooltip
          formatter={(v) => `${fmtUno(Number(v))} t`}
          cursor={{ fill: "#f5f5f4" }}
          contentStyle={{ borderRadius: 10, borderColor: "#e7e5e4", fontSize: 13 }}
        />
        <Legend wrapperStyle={{ fontSize: 13 }} formatter={textoLeyenda} />
        <Bar isAnimationActive={animar} name="Carbón extraído" dataKey="carbon" fill={CARBON} radius={[4, 4, 0, 0]} maxBarSize={36} />
        <Bar isAnimationActive={animar} name="Despachado en acopio" dataKey="despachado" fill={ACOPIO} radius={[4, 4, 0, 0]} maxBarSize={36} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function RendimientoChart({ datos }: { datos: { fecha: string; rendimiento: number }[] }) {
  const animar = useAnimar();
  return (
    <ResponsiveContainer width="100%" height={220}>
      <LineChart data={datos} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
        <CartesianGrid stroke="#e7e5e4" vertical={false} />
        <XAxis dataKey="fecha" tickFormatter={fechaCorta} tick={EJE} tickLine={false} axisLine={false} minTickGap={24} />
        <YAxis tick={EJE} tickLine={false} axisLine={false} width={44} tickFormatter={(v: number) => fmtUno(v)} />
        <Tooltip
          labelFormatter={(f) => fechaCorta(String(f))}
          formatter={(v) => [`${fmtDos(Number(v))} t por persona`, "Rendimiento"]}
          contentStyle={{ borderRadius: 10, borderColor: "#e7e5e4", fontSize: 13 }}
        />
        <Line isAnimationActive={animar} dataKey="rendimiento" stroke={MARCA} strokeWidth={2} dot={datos.length <= 20} />
      </LineChart>
    </ResponsiveContainer>
  );
}
