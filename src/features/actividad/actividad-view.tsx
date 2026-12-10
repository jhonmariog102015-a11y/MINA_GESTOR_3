"use client";

import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Lock, Search } from "lucide-react";
import { FOCO, Input, Select } from "@/components/ui/fields";
import { Hoja } from "@/components/ui/hoja";
import { LineaFiltro } from "@/components/filtros";
import { useDatos } from "@/lib/datos/store";
import { NOMBRES_DIA, nombreMes } from "@/lib/fechas";
import { cn } from "@/lib/cn";
import { TableWrap, Td, Th } from "@/components/ui/table";
import { ExportButtons, ExportarCelular } from "@/components/export-buttons";
import { PageHeader, Restringido } from "@/components/layout/page-header";
import { puedeVerActividad } from "@/lib/permisos";
import type { FilaActividad } from "@/server/actividad";

const fechaHora = new Intl.DateTimeFormat("es-CO", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Bogota" });

export function ActividadView({ filas }: { filas: FilaActividad[] }) {
  const [usuario, setUsuario] = useState("todos");
  const [texto, setTexto] = useState("");
  const [hoja, setHoja] = useState(false);
  const usuarios = [...new Set(filas.map((f) => f.usuario))].sort((a, b) => a.localeCompare(b, "es"));
  const buscar = texto.trim().toLowerCase();
  const visibles = filas.filter(
    (f) =>
      (usuario === "todos" || f.usuario === usuario) &&
      (!buscar || `${f.accion} ${f.detalle}`.toLowerCase().includes(buscar)),
  );

  return (
    <Restringido permitido={puedeVerActividad}>
      <PageHeader
        titulo="Actividad"
        subtitulo="Últimas 500 anotaciones"
        descripcion="Quién entró a la página y quién cambió qué. Se muestran las últimas 500 anotaciones."
        acciones={<ExportButtons que="la actividad" />}
      />
      <Card className="mb-5 flex flex-col gap-3 p-4 max-sm:-mt-5 max-sm:mb-0 max-sm:gap-0 max-sm:border-y-0 max-sm:py-0 sm:flex-row">
        <LineaFiltro
          resumen={usuario === "todos" ? "Todos los usuarios" : usuario === "—" ? "Intentos fallidos" : usuario}
          onAbrir={() => setHoja(true)}
          className="border-b border-linea"
        />
        <label className="flex items-center gap-2.5 sm:hidden">
          <Search className="size-4 shrink-0 text-tinta-suave" aria-hidden />
          <input
            type="search"
            aria-label="Buscar en la actividad"
            placeholder="Buscar mina, acción o correo"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            className="h-12 min-w-0 flex-1 bg-transparent text-[15px] outline-none"
          />
        </label>
        <Select aria-label="Usuario" value={usuario} onChange={(e) => setUsuario(e.target.value)} className="max-sm:hidden sm:w-60">
          <option value="todos">Todos los usuarios</option>
          {usuarios.map((u) => (
            <option key={u} value={u}>
              {u === "—" ? "Sin usuario (intentos fallidos)" : u}
            </option>
          ))}
        </Select>
        <Input
          type="search"
          aria-label="Buscar en la actividad"
          placeholder="Buscar: mina, acción, correo…"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          className="max-sm:hidden sm:w-72"
        />
      </Card>
      {hoja && (
        <Hoja abierta onClose={() => setHoja(false)} titulo="Qué quiere ver" sub="Se aplica a la lista y a sus exportaciones">
          <div className="grid gap-2 px-4 pt-4 pb-5">
            {["todos", ...usuarios].map((u) => (
              <button
                key={u}
                type="button"
                aria-pressed={u === usuario}
                onClick={() => {
                  setUsuario(u);
                  setHoja(false);
                }}
                className={cn(
                  "min-h-12 rounded-lg border px-4 text-left text-[15px] font-medium",
                  FOCO,
                  u === usuario ? "border-tinta bg-tinta text-white" : "border-linea bg-panel",
                )}
              >
                {u === "todos" ? "Todos los usuarios" : u === "—" ? "Sin usuario (intentos fallidos)" : u}
              </button>
            ))}
          </div>
        </Hoja>
      )}
      <ActividadCelular filas={visibles} />
      <Card className="max-sm:hidden">
        {visibles.length === 0 ? (
          <p className="py-16 text-center text-sm text-tinta-suave">No hay actividad con estos filtros.</p>
        ) : (
          <TableWrap titulo="Registro de actividad" className="max-h-[70dvh]">
            <thead>
              <tr>
                <Th>Fecha y hora</Th>
                <Th>Usuario</Th>
                <Th>Acción</Th>
                <Th>Detalle</Th>
              </tr>
            </thead>
            <tbody>
              {visibles.map((f) => (
                <tr key={f.id} className="hover:bg-stone-50">
                  <Td className="text-tinta-suave">{fechaHora.format(new Date(f.fecha))}</Td>
                  <Td>{f.usuario}</Td>
                  <Td className={f.accion.startsWith("Intento fallido") ? "font-medium text-rose-700" : "font-medium"}>{f.accion}</Td>
                  <Td className="min-w-72 whitespace-normal text-tinta-suave">{f.detalle || "—"}</Td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        )}
      </Card>
      <ExportarCelular que="la actividad" />
    </Restringido>
  );
}

const diaBogota = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" });
const horaBogota = new Intl.DateTimeFormat("es-CO", { hour: "numeric", minute: "2-digit", timeZone: "America/Bogota" });

function etiquetaDia(dia: string, hoy: string) {
  const [a, m, d] = dia.split("-").map(Number);
  const fecha = new Date(Date.UTC(a, m - 1, d));
  const nombre = NOMBRES_DIA[fecha.getUTCDay()];
  const [ha, hm, hd] = hoy.split("-").map(Number);
  const ayer = new Date(Date.UTC(ha, hm - 1, hd) - 86_400_000).toISOString().slice(0, 10);
  if (dia === hoy) return `Hoy, ${nombre.toLowerCase()} ${d}`;
  if (dia === ayer) return `Ayer, ${nombre.toLowerCase()} ${d}`;
  return `${nombre} ${d} de ${nombreMes(m)}${a !== Number(hoy.slice(0, 4)) ? ` de ${a}` : ""}`;
}

/** "Inicio de sesión" → "inició sesión"; las demás acciones ya están en pasado ("Registró producción"). */
function enFrase(accion: string) {
  const a = accion.replace(/^Inicio de sesión/, "Inició sesión");
  return a.charAt(0).toLowerCase() + a.slice(1);
}

const iniciales = (n: string) =>
  n
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

/** Celular: la actividad por día, como frases ("Laura Méndez declaró regalías"), sin la tabla ancha. */
function ActividadCelular({ filas }: { filas: FilaActividad[] }) {
  const { hoy } = useDatos();
  const dias: { dia: string; filas: FilaActividad[] }[] = [];
  for (const f of filas) {
    const dia = diaBogota.format(new Date(f.fecha));
    const ultimo = dias.at(-1);
    if (ultimo?.dia === dia) ultimo.filas.push(f);
    else dias.push({ dia, filas: [f] });
  }
  if (filas.length === 0) return <p className="py-16 text-center text-sm text-tinta-suave sm:hidden">No hay actividad con estos filtros.</p>;
  return (
    <div className="sm:hidden">
      {dias.map(({ dia, filas: fs }) => (
        <section key={dia}>
          <h2 className="py-2.5 text-sm font-semibold">{etiquetaDia(dia, hoy)}</h2>
          <Card>
            <ul className="divide-y divide-linea">
              {fs.map((f) => {
                const fallido = f.accion.startsWith("Intento fallido");
                const sinUsuario = f.usuario === "—";
                return (
                  <li key={f.id} className="flex gap-3 px-4 py-3">
                    {fallido || sinUsuario ? (
                      <span className="grid size-9 shrink-0 place-items-center text-rose-700">
                        <Lock className="size-4" aria-hidden />
                      </span>
                    ) : (
                      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-stone-200 text-xs font-semibold">{iniciales(f.usuario)}</span>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-[15px]">
                        {!sinUsuario && <strong className="font-semibold">{f.usuario} </strong>}
                        <span className={cn(fallido && "font-semibold text-rose-800")}>
                          {sinUsuario ? f.accion : enFrase(f.accion)}
                        </span>
                      </p>
                      {f.detalle && <p className="text-sm break-words text-tinta-suave">{f.detalle}</p>}
                    </div>
                    <span className="shrink-0 text-sm text-tinta-suave tabular-nums">{horaBogota.format(new Date(f.fecha))}</span>
                  </li>
                );
              })}
            </ul>
          </Card>
        </section>
      ))}
    </div>
  );
}
