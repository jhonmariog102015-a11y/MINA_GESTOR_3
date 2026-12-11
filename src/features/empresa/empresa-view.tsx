"use client";

import Link from "next/link";
import { useState } from "react";
import { ImageUp, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClass } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/fields";
import { TableWrap, Td, Th } from "@/components/ui/table";
import { useAviso } from "@/components/ui/toast";
import { LogoEmpresa } from "@/components/layout/logo-empresa";
import { Logotipo } from "@/components/layout/logotipo";
import { PageHeader, Restringido } from "@/components/layout/page-header";
import { NombreMina } from "@/components/nombre-mina";
import { EtiquetaTitulo } from "@/components/ui/titulo-mina";
import { useDatos } from "@/lib/datos/store";
import { puedeEditarEmpresa } from "@/lib/permisos";
import type { Empresa } from "@/lib/types";
import { MOSTRAR_REQUERIMIENTOS } from "@/lib/fases";

const PORTADAS = [
  { url: "/marca/carbotrans-portada-dorada.jpg", nombre: "Versión dorada", alt: "Logo de Carbotrans Colombia en dorado sobre carbón" },
  { url: "/marca/carbotrans-portada.jpg", nombre: "Versión negra y amarilla", alt: "Logo de Carbotrans Colombia en negro y amarillo con un minero" },
];

const CAMPOS: { clave: keyof Omit<Empresa, "logoUrl" | "portadaUrl">; etiqueta: string }[] = [
  { clave: "razonSocial", etiqueta: "Razón social" },
  { clave: "nombreCorto", etiqueta: "Nombre corto (menú)" },
  { clave: "nit", etiqueta: "NIT" },
  { clave: "actividad", etiqueta: "Actividad" },
  { clave: "domicilio", etiqueta: "Domicilio" },
  { clave: "representanteLegal", etiqueta: "Representante legal" },
];

export function EmpresaView() {
  const datos = useDatos();
  const avisar = useAviso();
  // "Por confirmar" es un dato faltante, no un valor: el campo se ve vacío, con el aviso debajo.
  const faltante = (v: string) => /^\s*\(?por confirmar\)?\s*$/i.test(v);
  const [form, setForm] = useState(() =>
    Object.fromEntries(CAMPOS.map((c) => [c.clave, faltante(datos.empresa[c.clave]) ? "" : datos.empresa[c.clave]])) as Record<(typeof CAMPOS)[number]["clave"], string>,
  );
  const guardado = (clave: (typeof CAMPOS)[number]["clave"]) => (form[clave] === "" && faltante(datos.empresa[clave]) ? datos.empresa[clave] : form[clave]);
  const cambio = CAMPOS.some((c) => guardado(c.clave) !== datos.empresa[c.clave]);
  const porConfirmar = CAMPOS.filter((c) => faltante(datos.empresa[c.clave])).length;

  return (
    <Restringido permitido={puedeEditarEmpresa}>
      <PageHeader
        titulo="Empresa"
        descripcion={
          porConfirmar > 0
            ? `Datos de la empresa, logo y títulos mineros. Faltan ${porConfirmar} ${porConfirmar === 1 ? "dato" : "datos"} por confirmar con el cliente.`
            : "Datos de la empresa, logo y títulos mineros."
        }
      />

      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardHeader titulo="Datos de la empresa" />
          <form
            className="grid gap-4 p-4 sm:grid-cols-2 sm:p-5"
            onSubmit={async (e) => {
              e.preventDefault();
              const cambios = Object.fromEntries(CAMPOS.map((c) => [c.clave, guardado(c.clave)]));
              if (await datos.actualizarEmpresa(cambios)) avisar("Datos de la empresa actualizados.");
            }}
          >
            {CAMPOS.map((c) => (
              <Field
                key={c.clave}
                etiqueta={c.etiqueta}
                ayuda={form[c.clave] === "" && faltante(datos.empresa[c.clave]) ? "Por confirmar con el cliente" : undefined}
                className={c.clave === "domicilio" || c.clave === "actividad" ? "sm:col-span-2" : undefined}
              >
                {(id) => (
                  <Input
                    id={id}
                    value={form[c.clave]}
                    placeholder="Sin dato todavía"
                    onChange={(e) => setForm((f) => ({ ...f, [c.clave]: e.target.value }))}
                  />
                )}
              </Field>
            ))}
            <div className="sm:col-span-2">
              <Button type="submit" disabled={!cambio}>
                Guardar datos
              </Button>
            </div>
          </form>
        </Card>

        <Card className="h-fit">
          <CardHeader titulo="Logo" descripcion="Aparece en el menú y en el inicio de sesión" />
          <div className="grid gap-4 p-4 sm:p-5">
            <div className="flex items-center gap-4 rounded-xl bg-riel p-4">
              <LogoEmpresa className="size-14 rounded-xl" />
              <Logotipo sobreOscuro className="text-[22px]" />
            </div>
            <div className="flex flex-wrap gap-2">
              <label className={buttonClass("secundario", "md", "cursor-pointer")}>
                <ImageUp className="size-4" aria-hidden /> Elegir logo
                <input
                  type="file"
                  accept="image/png,image/svg+xml,image/jpeg,image/webp"
                  className="sr-only"
                  onChange={async (e) => {
                    const archivo = e.target.files?.[0];
                    e.target.value = "";
                    if (!archivo) return;
                    if (archivo.size > 500 * 1024) {
                      avisar("El logo pesa más de 500 KB. Use una versión más liviana (SVG o PNG optimizado).");
                      return;
                    }
                    const logoUrl = await leerComoDataUrl(archivo);
                    if (await datos.actualizarEmpresa({ logoUrl })) avisar("Logo actualizado para todos los usuarios.");
                  }}
                />
              </label>
              {datos.empresa.logoUrl && (
                <Button
                  variante="fantasma"
                  onClick={async () => {
                    if (await datos.actualizarEmpresa({ logoUrl: null })) avisar("Logo quitado.");
                  }}
                >
                  <Trash2 className="size-4" aria-hidden /> Quitar
                </Button>
              )}
            </div>
            <p className="text-xs text-tinta-suave">
              El emblema actual se recortó de la imagen de marca entregada. Para que se vea nítido conviene usar el logo original en
              SVG o PNG con fondo transparente (máximo 500 KB). El cambio queda guardado para todos los usuarios.
            </p>
          </div>
        </Card>
      </div>

      <Card className="mt-5">
        <CardHeader titulo="Imágenes de marca" descripcion="Elija cuál se muestra en el inicio de sesión" />
        <div className="grid gap-4 p-4 sm:grid-cols-2 sm:p-5">
          {PORTADAS.map((p) => {
            const activa = datos.empresa.portadaUrl === p.url;
            return (
              <figure key={p.url} className="grid gap-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.url} alt={p.alt} className="aspect-[739/415] w-full rounded-xl object-cover ring-1 ring-linea" />
                <figcaption className="flex items-center justify-between gap-2 text-sm">
                  <span className="text-tinta-suave">{p.nombre}</span>
                  {activa ? (
                    <Badge tono="marca">En el inicio de sesión</Badge>
                  ) : (
                    <Button variante="secundario" tamano="sm" onClick={() => datos.actualizarEmpresa({ portadaUrl: p.url })}>
                      Usar en el inicio
                    </Button>
                  )}
                </figcaption>
              </figure>
            );
          })}
        </div>
      </Card>

      <Card className="mt-5">
        <CardHeader titulo="Títulos mineros" descripcion="Dónde es titular la empresa y dónde solo opera minas" />
        <TableWrap titulo="Títulos mineros de la empresa">
          <thead>
            <tr>
              <Th>Título</Th>
              <Th>Municipio</Th>
              <Th>Titular</Th>
              <Th>Relación</Th>
              <Th num>Minas</Th>
              {MOSTRAR_REQUERIMIENTOS && <Th num>Requerimientos abiertos</Th>}
            </tr>
          </thead>
          <tbody>
            {datos.titulos.map((t) => (
              <tr key={t.id} className="hover:bg-stone-50">
                <th scope="row" className="border-b border-linea px-3 py-2.5 text-left font-medium">
                  <Link href={`/titulos/${t.id}`} aria-label={`Ver título ${t.codigo}`} className="rounded-md hover:opacity-85">
                    <EtiquetaTitulo codigo={t.codigo} />
                  </Link>
                </th>
                <Td>{faltante(t.municipio) ? <span className="text-[13px] text-tinta-suave">por confirmar</span> : t.municipio}</Td>
                <Td className="whitespace-normal">
                  <NombreMina nombre={t.titular} />
                </Td>
                <Td>
                  <Badge tono="neutro">{t.relacion === "OPERADOR" ? "Operador" : "Titular"}</Badge>
                </Td>
                <Td num>{datos.minas.filter((m) => m.tituloId === t.id).length}</Td>
                {MOSTRAR_REQUERIMIENTOS && <Td num>{datos.requerimientos.filter((r) => r.tituloId === t.id && r.estado !== "CUMPLIDO").length}</Td>}
              </tr>
            ))}
          </tbody>
        </TableWrap>
      </Card>
    </Restringido>
  );
}

/** Convierte la imagen elegida en texto (data URL) para guardarla en la base de datos. */
function leerComoDataUrl(archivo: File): Promise<string> {
  return new Promise((resolver, rechazar) => {
    const lector = new FileReader();
    lector.onload = () => resolver(String(lector.result));
    lector.onerror = () => rechazar(lector.error);
    lector.readAsDataURL(archivo);
  });
}
