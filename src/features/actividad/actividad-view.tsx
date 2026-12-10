"use client";

import { BarraFiltros } from "@/components/filtros";
import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/fields";
import { TableWrap, Td, Th } from "@/components/ui/table";
import { ExportButtons } from "@/components/export-buttons";
import { PageHeader, Restringido } from "@/components/layout/page-header";
import { encabezadoDia, hoyEnColombia } from "@/lib/fechas";
import Link from "next/link";
import { useDatos } from "@/lib/datos/store";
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
        descripcion="Quién entró a la página y quién cambió qué. Se muestran las últimas 500 anotaciones."
      />
      <BarraFiltros className="mb-5" descargas={<ExportButtons que="la actividad" />}>
        <Select aria-label="Usuario" value={usuario} onChange={(e) => setUsuario(e.target.value)} className="sm:w-60">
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
          className="sm:w-72"
        />
      </BarraFiltros>
      <Card>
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
