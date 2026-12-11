"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronRight, ImageUp, Pencil, Trash2, TriangleAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClass } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { FOCO, Field, Input } from "@/components/ui/fields";
import { Hoja } from "@/components/ui/hoja";
import { cn } from "@/lib/cn";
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
  const [editando, setEditando] = useState(false);

  async function subirLogo(archivo: File | undefined) {
    if (!archivo) return;
    if (archivo.size > 500 * 1024) {
      avisar("El logo pesa más de 500 KB. Use una versión más liviana (SVG o PNG optimizado).");
      return;
    }
    const logoUrl = await leerComoDataUrl(archivo);
    if (await datos.actualizarEmpresa({ logoUrl })) avisar("Logo actualizado para todos los usuarios.");
  }

  return (
    <Restringido permitido={puedeEditarEmpresa}>
      <PageHeader
        titulo="Empresa"
        subtitulo="Datos, marca y títulos"
        descripcion={
          porConfirmar > 0
            ? `Datos de la empresa, logo y títulos mineros. Faltan ${porConfirmar} ${porConfirmar === 1 ? "dato" : "datos"} por confirmar con el cliente.`
            : "Datos de la empresa, logo y títulos mineros."
        }
      />

      <EmpresaCelular onEditar={() => setEditando(true)} onLogo={subirLogo} />
      {editando && (
        <HojaDatos
          onClose={() => setEditando(false)}
          onGuardado={(nuevos) => setForm((f) => ({ ...f, ...nuevos }))}
        />
      )}

      <div className="grid gap-5 max-sm:hidden lg:grid-cols-[1.4fr_1fr]">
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
                  onChange={(e) => {
                    const archivo = e.target.files?.[0];
                    e.target.value = "";
                    void subirLogo(archivo);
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

      <Card className="mt-5 max-sm:hidden">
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

      <Card className="mt-5 max-sm:hidden">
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

const porConfirmar = (v: string) => /por confirmar/i.test(v);
const CORTO: Partial<Record<(typeof CAMPOS)[number]["clave"], string>> = { nombreCorto: "Nombre corto", representanteLegal: "representante legal", domicilio: "dirección" };

/** "Ubaté, Cundinamarca (dirección por confirmar)" → ["Ubaté, Cundinamarca", "dirección por confirmar"]. */
function partir(v: string): [string, string | null] {
  const m = /^(.*?)\s*\(([^)]*)\)\s*$/.exec(v);
  return m ? [m[1], m[2]] : [v, null];
}

/** Celular: los datos se leen como una ficha y se editan en una hoja; logo, imagen del inicio y títulos debajo. */
function EmpresaCelular({ onEditar, onLogo }: { onEditar: () => void; onLogo: (archivo: File | undefined) => void }) {
  const datos = useDatos();
  const e = datos.empresa;
  const faltan = CAMPOS.filter((c) => porConfirmar(e[c.clave]));
  const nombreFalta = (c: (typeof CAMPOS)[number]) => (CORTO[c.clave] ?? c.etiqueta).replace(/^./, (x) => (c.clave === "nit" ? x : x.toLowerCase()));
  return (
    <div className="sm:hidden">
      <div className="-mx-4 -mt-5 flex items-center gap-3 bg-riel px-4 py-4">
        <LogoEmpresa className="size-12 rounded-lg" />
        <div className="min-w-0">
          <p className="truncate font-semibold text-marca-claro">{e.razonSocial}</p>
          <p className="text-sm text-stone-300">Así aparece en el menú y en el inicio de sesión</p>
        </div>
      </div>
      {faltan.length > 0 && (
        <p className="-mx-4 flex gap-2 bg-aviso-suave px-4 py-3 text-sm text-aviso">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            {faltan.length === 1 ? "Falta 1 dato por confirmar" : `Faltan ${faltan.length} datos por confirmar`}:{" "}
            {faltan.length === 1 ? nombreFalta(faltan[0]) : `${faltan.slice(0, -1).map(nombreFalta).join(", ")} y ${nombreFalta(faltan.at(-1)!)}`}.
          </span>
        </p>
      )}

      <div className="mt-3 flex items-center justify-between py-1">
        <h2 className="font-semibold">Datos de la empresa</h2>
        <button type="button" onClick={onEditar} className={cn("flex min-h-11 items-center gap-1.5 px-1 font-semibold text-marca-fuerte", FOCO)}>
          <Pencil className="size-4" aria-hidden /> Editar
        </button>
      </div>
      <Card>
        <dl className="divide-y divide-linea">
          {CAMPOS.map((c) => {
            const v = e[c.clave];
            const [principal, nota] = partir(v);
            const sinDato = /^por confirmar$/i.test(v.trim()) || !v.trim();
            return (
              <div key={c.clave} className="flex items-start justify-between gap-3 px-4 py-3">
                <dt className="text-tinta-suave">{c.etiqueta.replace(" (menú)", "")}</dt>
                <dd className="text-right">
                  {sinDato ? (
                    <span className="font-semibold text-aviso">por confirmar</span>
                  ) : (
                    <>
                      <span className="block font-medium">{principal}</span>
                      {nota && <span className="block text-sm text-tinta-suave">{nota}</span>}
                    </>
                  )}
                </dd>
              </div>
            );
          })}
        </dl>
      </Card>

      <div className="mt-3 flex items-center justify-between py-1">
        <h2 className="font-semibold">Logo</h2>
        <span className="flex items-center gap-1">
          {e.logoUrl && (
            <button
              type="button"
              className={cn("min-h-11 px-2 text-sm text-tinta-suave", FOCO)}
              onClick={async () => {
                await datos.actualizarEmpresa({ logoUrl: null });
              }}
            >
              Quitar
            </button>
          )}
          <label className="flex min-h-11 cursor-pointer items-center px-1 font-semibold text-marca-fuerte has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-marca-fuerte">
            Cambiar
            <input
              type="file"
              accept="image/png,image/svg+xml,image/jpeg,image/webp"
              className="sr-only"
              aria-label="Cambiar el logo de la empresa"
              onChange={(ev) => {
                const archivo = ev.target.files?.[0];
                ev.target.value = "";
                onLogo(archivo);
              }}
            />
          </label>
        </span>
      </div>
      <Card className="flex items-center gap-3 px-4 py-3">
        <span className="grid size-14 shrink-0 place-items-center rounded-lg bg-riel">
          <LogoEmpresa className="size-11 rounded-md" />
        </span>
        <p className="text-sm text-tinta-suave">
          {e.logoUrl ? "Logo cargado por la empresa." : "Emblema recortado de la imagen entregada."} Para que se vea nítido, use SVG o PNG con fondo
          transparente (máximo 500 KB).
        </p>
      </Card>

      <h2 className="mt-3 py-2.5 font-semibold">Imagen del inicio de sesión</h2>
      <Card className="grid grid-cols-2 gap-3 px-4 py-3" role="radiogroup" aria-label="Imagen del inicio de sesión">
        {PORTADAS.map((p) => {
          const activa = e.portadaUrl === p.url;
          return (
            <button
              key={p.url}
              type="button"
              role="radio"
              aria-checked={activa}
              aria-label={`${p.nombre}${activa ? ", en uso en el inicio de sesión" : ""}`}
              onClick={() => !activa && datos.actualizarEmpresa({ portadaUrl: p.url })}
              className={cn("grid gap-1.5 text-left", FOCO)}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.url} alt="" className={cn("aspect-[739/415] w-full rounded-lg object-cover", activa ? "ring-2 ring-marca" : "ring-1 ring-linea")} />
              <span className="flex items-center gap-1.5 text-sm font-medium">
                <span className={cn("grid size-4 place-items-center rounded-full border-2", activa ? "border-tinta" : "border-stone-400")}>
                  {activa && <span className="size-2 rounded-full bg-tinta" />}
                </span>
                {p.nombre.replace("Versión ", "").replace(/^./, (x) => x.toUpperCase())}
              </span>
              {activa && <span className="-mt-1 pl-5.5 text-xs text-tinta-suave">en uso</span>}
            </button>
          );
        })}
      </Card>

      <h2 className="mt-3 py-2.5 font-semibold">Títulos mineros</h2>
      <Card>
        <ul className="divide-y divide-linea">
          {datos.titulos.map((t) => (
            <li key={t.id}>
              <Link href={`/titulos/${t.id}`} className={cn("flex min-h-14 items-center gap-3 px-4 py-2.5", FOCO)}>
                <span className="min-w-0 flex-1">
                  <EtiquetaTitulo codigo={t.codigo} />
                  <span className="mt-1 block text-sm text-tinta-suave">{porConfirmar(t.municipio) ? "municipio por confirmar" : t.municipio}</span>
                </span>
                <span className="max-w-[45%] text-right text-sm text-tinta-suave">
                  {t.relacion === "OPERADOR" ? `Opera; titular ${partir(t.titular)[1] ?? t.titular}` : `${e.nombreCorto} es titular`}
                </span>
                <ChevronRight className="size-4 shrink-0 text-tinta-suave" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

/** Celular: editar los datos de la empresa en una hoja. */
function HojaDatos({ onClose, onGuardado }: { onClose: () => void; onGuardado: (d: Partial<Empresa>) => void }) {
  const datos = useDatos();
  const avisar = useAviso();
  const [form, setForm] = useState(datos.empresa);
  const [guardando, setGuardando] = useState(false);
  const cambio = CAMPOS.some((c) => form[c.clave] !== datos.empresa[c.clave]);
  return (
    <Hoja abierta onClose={onClose} titulo="Datos de la empresa" sub="Lo que falte, escríbalo como «Por confirmar»">
      <form
        className="grid gap-4 px-4 pt-4 pb-5"
        onSubmit={async (ev) => {
          ev.preventDefault();
          setGuardando(true);
          const cambios = Object.fromEntries(CAMPOS.map((c) => [c.clave, form[c.clave]]));
          const ok = await datos.actualizarEmpresa(cambios);
          setGuardando(false);
          if (ok) {
            avisar("Datos de la empresa actualizados.");
            onGuardado(cambios);
            onClose();
          }
        }}
      >
        {CAMPOS.map((c) => (
          <Field key={c.clave} etiqueta={c.etiqueta}>
            {(id) => <Input id={id} className="h-12" value={form[c.clave]} onChange={(ev) => setForm((f) => ({ ...f, [c.clave]: ev.target.value }))} />}
          </Field>
        ))}
        <div className="mt-1 grid grid-cols-[auto_1fr] gap-2">
          <Button variante="secundario" className="h-12 px-5" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" className="h-12" disabled={!cambio || guardando}>
            {guardando ? "Guardando…" : "Guardar datos"}
          </Button>
        </div>
      </form>
    </Hoja>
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
