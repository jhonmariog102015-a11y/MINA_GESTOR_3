"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select } from "@/components/ui/fields";
import { EtiquetaTitulo, IconoMina } from "@/components/ui/titulo-mina";
import { useAviso } from "@/components/ui/toast";
import { useDatos } from "@/lib/datos/store";
import { ORDEN_ESTADOS_MINA, etiquetaEstadoMina, permite } from "@/lib/estado-mina";
import type { EntradaMina, EntradaTitulo } from "@/lib/entradas";
import { ETIQUETA_TIPO_CARBON, ORDEN_TIPOS_CARBON } from "@/lib/regalias";
import type { EstadoMina, TipoCarbon, Titulo } from "@/lib/types";

/** Modalidades de título minero más comunes en Colombia. Se puede escribir otra. */
const MODALIDADES = [
  "Contrato de concesión (Ley 685 de 2001)",
  "Contrato de concesión (Decreto 2655 de 1988)",
  "Licencia de explotación",
  "Licencia de exploración",
  "Contrato en virtud de aporte",
  "Reconocimiento de propiedad privada",
  "Autorización temporal",
  "Contrato especial de concesión (formalización)",
];

// "Por confirmar" es un dato faltante, no un valor: el campo se ve vacío (o sin la nota) y la nota va debajo.
const faltante = (v: string) => /^\s*\(?por confirmar\)?\s*$/i.test(v);
const conNota = (v: string) => /\(por confirmar\)\s*$/i.test(v);
const sinNota = (v: string) => (faltante(v) ? "" : v.replace(/\s*\(por confirmar\)\s*$/i, ""));

/** Crear un título nuevo o editar uno existente (si se pasa `titulo`). */
export function TituloDialog({ onClose, titulo }: { onClose: () => void; titulo?: Titulo }) {
  const datos = useDatos();
  const avisar = useAviso();
  const [guardando, setGuardando] = useState(false);
  const [form, setForm] = useState<EntradaTitulo>(
    titulo
      ? { codigo: titulo.codigo, modalidad: titulo.modalidad ?? "", municipio: sinNota(titulo.municipio), titular: sinNota(titulo.titular), relacion: titulo.relacion }
      : { codigo: "", modalidad: "", municipio: "", titular: datos.empresa.razonSocial, relacion: "TITULAR" },
  );
  const cambiar = (k: keyof EntradaTitulo) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));
  // Si un dato por confirmar se deja como estaba, se guarda como estaba (con su nota).
  const final = (k: "municipio" | "titular") =>
    titulo && (faltante(titulo[k]) || conNota(titulo[k])) && form[k].trim() === sinNota(titulo[k]) ? titulo[k] : form[k];
  const pendiente = (k: "municipio" | "titular") => Boolean(titulo && (faltante(titulo[k]) || conNota(titulo[k])) && form[k].trim() === sinNota(titulo[k]));
  const valido = form.codigo.trim() && form.modalidad.trim() && final("municipio").trim() && final("titular").trim();

  async function guardar() {
    setGuardando(true);
    const datosFinales = { ...form, municipio: final("municipio"), titular: final("titular") };
    const ok = titulo ? await datos.editarTitulo(titulo.id, datosFinales) : await datos.crearTitulo(datosFinales);
    setGuardando(false);
    if (ok) {
      avisar(titulo ? `Datos del título ${form.codigo.trim()} actualizados.` : `Título ${form.codigo.trim()} creado.`);
      onClose();
    }
  }

  return (
    <Dialog
      abierto
      onClose={onClose}
      titulo={titulo ? `Editar título ${titulo.codigo}` : "Nuevo título minero"}
      descripcion={titulo ? undefined : "El título es el área; dentro se agregan sus minas."}
      pie={
        <>
          <Button variante="secundario" onClick={onClose}>Cancelar</Button>
          <Button disabled={guardando || !valido} onClick={guardar}>
            {guardando ? "Guardando…" : titulo ? "Guardar cambios" : "Guardar título"}
          </Button>
        </>
      }
    >
      <div className="grid gap-4">
        <Field etiqueta="Placa del título">{(id) => <Input id={id} value={form.codigo} onChange={cambiar("codigo")} placeholder="Ej. 1921T" />}</Field>
        <Field etiqueta="Modalidad del título" ayuda="Elija de la lista o escríbala como aparece en el Catastro Minero.">
          {(id) => (
            <>
              <Input id={id} list={`${id}-modalidades`} value={form.modalidad} onChange={cambiar("modalidad")} placeholder="Ej. Contrato de concesión (Ley 685 de 2001)" />
              <datalist id={`${id}-modalidades`}>
                {MODALIDADES.map((m) => (
                  <option key={m} value={m} />
                ))}
              </datalist>
            </>
          )}
        </Field>
        <Field etiqueta="Municipio" ayuda={pendiente("municipio") ? "Por confirmar con el cliente" : undefined}>
          {(id) => <Input id={id} value={form.municipio} onChange={cambiar("municipio")} placeholder={titulo ? "Sin dato todavía" : "Ej. Sogamoso"} />}
        </Field>
        <Field etiqueta="Titular del contrato" ayuda={pendiente("titular") ? "Por confirmar con el cliente" : undefined}>
          {(id) => <Input id={id} value={form.titular} onChange={cambiar("titular")} placeholder="Sin dato todavía" />}
        </Field>
        <Field etiqueta="Relación de la empresa con el título">
          {(id) => (
            <Select id={id} value={form.relacion} onChange={cambiar("relacion")}>
              <option value="TITULAR">Es titular</option>
              <option value="OPERADOR">Solo opera minas del título</option>
            </Select>
          )}
        </Field>
      </div>
    </Dialog>
  );
}

const MINA_VACIA: EntradaMina = { nombre: "", estado: "ACTIVA", capacidadCocheTon: 0, direccion: "", categoriaMetano: null, tipoCarbon: "TERMICO" };

/** Crear una mina nueva o editar una existente (si se pasa `mina`). */
export function MinaDialog({
  onClose,
  tituloId,
  tituloCodigo,
  mina,
}: {
  onClose: () => void;
  tituloId: string;
  tituloCodigo: string;
  mina?: { id: string } & EntradaMina;
}) {
  const datos = useDatos();
  const avisar = useAviso();
  const [guardando, setGuardando] = useState(false);
  const [form, setForm] = useState<EntradaMina>(
    mina
      ? { nombre: mina.nombre, estado: mina.estado, capacidadCocheTon: mina.capacidadCocheTon, direccion: mina.direccion, categoriaMetano: mina.categoriaMetano, tipoCarbon: mina.tipoCarbon }
      : MINA_VACIA,
  );

  async function guardar() {
    setGuardando(true);
    const ok = mina ? await datos.editarMina(mina.id, form) : await datos.crearMina(tituloId, form);
    setGuardando(false);
    if (ok) {
      avisar(mina ? "Datos de la mina actualizados." : `Mina ${form.nombre} creada en el título ${tituloCodigo}.`);
      onClose();
    }
  }

  return (
    <Dialog
      abierto
      onClose={onClose}
      titulo={
        mina ? (
          "Editar datos de la mina"
        ) : (
          <span className="inline-flex flex-wrap items-center gap-2">
            <IconoMina className="size-4" /> Nueva mina en el <EtiquetaTitulo codigo={tituloCodigo} />
          </span>
        )
      }
      pie={
        <>
          <Button variante="secundario" onClick={onClose}>Cancelar</Button>
          <Button disabled={guardando || !form.nombre.trim() || form.capacidadCocheTon <= 0} onClick={guardar}>
            {guardando ? "Guardando…" : mina ? "Guardar cambios" : "Guardar mina"}
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Field etiqueta="Nombre de la mina">
            {(id) => <Input id={id} value={form.nombre} onChange={(e) => setForm((f) => ({ ...f, nombre: e.target.value }))} placeholder="Ej. La Vega" />}
          </Field>
        </div>
        <Field etiqueta="Estado" ayuda={permite(form.estado, "produce") ? undefined : "Sin producción en este estado."}>
          {(id) => (
            <Select id={id} value={form.estado} onChange={(e) => setForm((f) => ({ ...f, estado: e.target.value as EstadoMina }))}>
              {ORDEN_ESTADOS_MINA.map((e) => (
                <option key={e} value={e}>
                  {etiquetaEstadoMina(e)}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field etiqueta="Capacidad del coche (t)" ayuda={mina ? "Aplica desde hoy; los registros anteriores no cambian." : "Se usa para pasar de coches a toneladas."}>
          {(id) => (
            <Input
              id={id}
              type="number"
              inputMode="decimal"
              step="0.1"
              min="0"
              value={form.capacidadCocheTon || ""}
              onChange={(e) => setForm((f) => ({ ...f, capacidadCocheTon: Number(e.target.value) }))}
            />
          )}
        </Field>
        <Field etiqueta="Tipo de carbón" ayuda="Define el precio base UPME con que se liquidan sus regalías.">
          {(id) => (
            <Select id={id} value={form.tipoCarbon} onChange={(e) => setForm((f) => ({ ...f, tipoCarbon: e.target.value as TipoCarbon }))}>
              {ORDEN_TIPOS_CARBON.map((t) => (
                <option key={t} value={t}>
                  {ETIQUETA_TIPO_CARBON[t]}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <div>
        <Field etiqueta="Dirección o vereda">
          {(id) => <Input id={id} value={form.direccion} onChange={(e) => setForm((f) => ({ ...f, direccion: e.target.value }))} />}
        </Field>
        </div>
      </div>
    </Dialog>
  );
}

/** Atajo para crear una mina en un título. */
export function NuevaMinaDialog(props: { onClose: () => void; tituloId: string; tituloCodigo: string }) {
  return <MinaDialog {...props} />;
}
