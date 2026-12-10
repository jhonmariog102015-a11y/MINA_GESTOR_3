"use client";

import { BarraFiltros } from "@/components/filtros";
import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/fields";
import { TableWrap, Td, Th } from "@/components/ui/table";
import { ExportButtons } from "@/components/export-buttons";
import { PageHeader, Restringido } from "@/components/layout/page-header";
import { puedeVerActividad } from "@/lib/permisos";
import type { FilaActividad } from "@/server/actividad";

const fechaHora = new Intl.DateTimeFormat("es-CO", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Bogota" });

export function ActividadView({ filas }: { filas: FilaActividad[] }) {
  const [usuario, setUsuario] = useState("todos");
  const [texto, setTexto] = useState("");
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
                  <Td className={f.accion.startsWith("Intento fallido") ? "font-medium text-[#9b2c1f]" : "font-medium"}>{f.accion}</Td>
                  <Td className="min-w-72 whitespace-normal text-tinta-suave">{f.detalle || "—"}</Td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        )}
      </Card>
    </Restringido>
  );
}
