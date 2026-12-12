"use client";

import { BarraFiltros } from "@/components/filtros";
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
import { encabezadoDia, hoyEnColombia } from "@/lib/fechas";
import Link from "next/link";
import { ETIQUETA_ESTADO } from "@/lib/calculos";
import { ETIQUETA_ROL } from "@/lib/permisos";
import { puedeVerActividad } from "@/lib/permisos";
import type { FilaActividad } from "@/server/actividad";

const hora = new Intl.DateTimeFormat("es-CO", { hour: "numeric", minute: "2-digit", timeZone: "America/Bogota" });

type Clase = "todas" | "entradas" | "fallidos" | "registros" | "correcciones" | "ajustes";

const CLASES: { valor: Clase; etiqueta: string }[] = [
  { valor: "todas", etiqueta: "Todas las acciones" },
  { valor: "entradas", etiqueta: "Entradas y salidas" },
  { valor: "fallidos", etiqueta: "Intentos fallidos" },
  { valor: "registros", etiqueta: "Registros del día" },
  { valor: "correcciones", etiqueta: "Correcciones y borrados" },
  { valor: "ajustes", etiqueta: "Cambios de datos y usuarios" },
];

function claseDe(accion: string): Exclude<Clase, "todas"> {
  if (accion.startsWith("Intento fallido")) return "fallidos";
  if (/^(Inicio de sesión|Cierre de sesión)/.test(accion)) return "entradas";
  if (accion.startsWith("Registró")) return "registros";
  if (/^(Corrigió|Borró)/.test(accion)) return "correcciones";
  return "ajustes";
}

/** Una fila de la tabla: varias entradas o intentos fallidos seguidos e iguales se cuentan en una sola. */
interface Grupo {
  fila: FilaActividad;
  veces: number;
  primera: string;
}

function agrupar(filas: FilaActividad[]): Map<string, Grupo[]> {
  const dias = new Map<string, Grupo[]>();
  for (const f of filas) {
    const dia = hoyEnColombia(new Date(f.fecha));
    const lista = dias.get(dia) ?? [];
    const prev = lista.at(-1);
    if (
      prev &&
      (claseDe(f.accion) === "fallidos" || claseDe(f.accion) === "entradas") &&
      prev.fila.accion === f.accion &&
      prev.fila.usuario === f.usuario &&
      prev.fila.detalle === f.detalle
    ) {
      prev.veces += 1;
      prev.primera = f.fecha;
    } else {
      lista.push({ fila: f, veces: 1, primera: f.fecha });
    }
    dias.set(dia, lista);
  }
  return dias;
}

/** "7:52 a. m." o "7:40 a. m. a 7:47 a. m.": la hora de una fila, sin repetirla si es la misma. */
function rangoHoras(desde: string, hasta: string): string {
  const a = hora.format(new Date(desde));
  const b = hora.format(new Date(hasta));
  return a === b ? b : `${a} a ${b}`;
}

export function ActividadView({ filas }: { filas: FilaActividad[] }) {
  const [usuario, setUsuario] = useState("todos");
  const [clase, setClase] = useState<Clase>("todas");
  const [texto, setTexto] = useState("");
  const hoy = hoyEnColombia();
  const [hoja, setHoja] = useState(false);
  const usuarios = [...new Set(filas.map((f) => f.usuario))].sort((a, b) => a.localeCompare(b, "es"));
  const buscar = texto.trim().toLowerCase();
  const visibles = filas.filter(
    (f) =>
      (usuario === "todos" || f.usuario === usuario) &&
      (clase === "todas" || claseDe(f.accion) === clase) &&
      (!buscar || `${f.accion} ${f.detalle} ${f.usuario}`.toLowerCase().includes(buscar)),
  );
  const dias = agrupar(visibles);
  const hayFiltros = usuario !== "todos" || clase !== "todas" || buscar !== "";

  return (
    <Restringido permitido={puedeVerActividad}>
      <PageHeader
        titulo="Actividad"
        subtitulo="Últimas 500 anotaciones"
        descripcion="Quién entró a la página y quién cambió qué. Se muestran las últimas 500 anotaciones."
      />
      <BarraFiltros className="mb-5 max-sm:-mt-5 max-sm:mb-0 max-sm:flex-col max-sm:items-stretch max-sm:gap-0 max-sm:border-y-0 max-sm:py-0" descargas={<ExportButtons que="la actividad" />}>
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
        <Select aria-label="Tipo de acción" value={clase} onChange={(e) => setClase(e.target.value as Clase)} className="sm:w-60">
          {CLASES.map((c) => (
            <option key={c.valor} value={c.valor}>
              {c.etiqueta}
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
      </BarraFiltros>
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
          <div className="py-16 text-center text-sm text-tinta-suave">
            <p>No hay actividad con estos filtros.</p>
            {hayFiltros && (
              <button
                type="button"
                onClick={() => {
                  setUsuario("todos");
                  setClase("todas");
                  setTexto("");
                }}
                className="mt-2 font-medium text-marca-fuerte hover:underline"
              >
                Quitar los filtros
              </button>
            )}
          </div>
        ) : (
          <TableWrap titulo="Registro de actividad" className="max-h-[70dvh] lg:max-h-[70dvh]">
            <thead>
              <tr>
                <Th className="w-28">Hora</Th>
                <Th>Usuario</Th>
                <Th>Acción</Th>
                <Th>Detalle</Th>
              </tr>
            </thead>
            {[...dias].map(([dia, grupos]) => (
              <tbody key={dia}>
                <tr>
                  <th
                    scope="rowgroup"
                    colSpan={4}
                    className="sticky top-[41px] z-[5] border-b border-linea bg-panel px-3 pt-4 pb-2 text-left text-[13px] font-semibold"
                  >
                    {encabezadoDia(dia, hoy)}
                    <span className="ml-2 font-normal text-tinta-suave">
                      {grupos.reduce((n, g) => n + g.veces, 0)} {grupos.length === 1 && grupos[0].veces === 1 ? "anotación" : "anotaciones"}
                    </span>
                  </th>
                </tr>
                {grupos.map(({ fila: f, veces, primera }) => {
                  const fallido = claseDe(f.accion) === "fallidos";
                  return (
                    <tr key={f.id} className="align-top hover:bg-stone-50">
                      <Td className="text-tinta-suave">
                        {rangoHoras(primera, f.fecha)}
                      </Td>
                      <Td>{f.usuario === "—" ? <span className="text-tinta-suave">Sin usuario</span> : f.usuario}</Td>
                      <Td className={fallido ? "font-medium text-error" : "font-medium"}>
                        {f.accion}
                        {veces > 1 && <span className="ml-1.5 font-normal">({veces} veces seguidas)</span>}
                      </Td>
                      <Td className="min-w-72 whitespace-normal text-tinta-suave">
                        <DetalleActividad fila={f} />
                      </Td>
                    </tr>
                  );
                })}
              </tbody>
            ))}
          </TableWrap>
        )}
      </Card>
      <ExportarCelular que="la actividad" />
    </Restringido>
  );
}

/** Pestaña de la mina donde se ve lo que cambió cada acción. */
function pestanaDe(accion: string): string | null {
  if (/regal/i.test(accion)) return "regalias";
  if (/producción/i.test(accion)) return "produccion";
  if (/despacho/i.test(accion)) return "despachos";
  if (/novedad/i.test(accion)) return "novedades";
  if (/nómina|ajuste|precio por tonelada/i.test(accion)) return "nomina";
  if (/trabajador/i.test(accion)) return "personal";
  if (/meta/i.test(accion)) return "resumen";
  return null;
}

const CODIGOS: Record<string, string> = { ...ETIQUETA_ESTADO, ...ETIQUETA_ROL };

/**
 * El detalle con palabras de la página (no los códigos guardados, como BAJO_TIERRA)
 * y, cuando se sabe de qué mina o trabajador habla, un enlace a la pestaña donde se ve.
 */
function DetalleActividad({ fila: f }: { fila: FilaActividad }) {
  const datos = useDatos();
  if (!f.detalle) return <>—</>;
  const texto = f.detalle
    .replace(/\b[A-Z][A-Z_]{3,}\b/g, (c) => CODIGOS[c as keyof typeof CODIGOS] ?? c)
    .replace(/\$ (-?)(\d{4,})(\.\d+)?/g, (_, signo: string, n: string) => `${signo ? "−" : ""}$ ${Number(n).toLocaleString("es-CO")}`);
  if (/usuario/i.test(f.accion)) {
    return (
      <Link href="/usuarios" className="hover:text-tinta hover:underline">
        {texto} <span className="text-marca-fuerte">›</span>
      </Link>
    );
  }
  const pestana = pestanaDe(f.accion);
  if (!pestana) return <>{texto}</>;
  // Primero un trabajador (sus acciones empiezan por su nombre), luego la mina más larga que encabece el detalle.
  const trabajador = pestana === "personal" ? datos.trabajadores.find((t) => texto.startsWith(t.nombre)) : undefined;
  const mina = trabajador
    ? datos.minas.find((m) => m.id === trabajador.minaId)
    : [...datos.minas].sort((a, b) => b.nombre.length - a.nombre.length).find((m) => texto.startsWith(m.nombre));
  if (!mina) return <>{texto}</>;
  return (
    <Link href={`/minas/${mina.id}?pestana=${pestana}`} className="hover:text-tinta hover:underline">
      {texto} <span className="text-marca-fuerte">›</span>
    </Link>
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
                      <span className="grid size-9 shrink-0 place-items-center text-error">
                        <Lock className="size-4" aria-hidden />
                      </span>
                    ) : (
                      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-stone-200 text-xs font-semibold">{iniciales(f.usuario)}</span>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-[15px]">
                        {!sinUsuario && <strong className="font-semibold">{f.usuario} </strong>}
                        <span className={cn(fallido && "font-semibold text-error")}>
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
