"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select } from "@/components/ui/fields";
import { useAviso } from "@/components/ui/toast";
import { useDatos } from "@/lib/datos/store";
import type { EntradaMina, EntradaTitulo } from "@/lib/entradas";
import { DESCRIPCION_CATEGORIA_METANO } from "@/lib/calculos";
import type { CategoriaMetano, EstadoMina } from "@/lib/types";

export function NuevoTituloDialog({ onClose }: { onClose: () => void }) {
  const datos = useDatos();
  const avisar = useAviso();
  const [guardando, setGuardando] = useState(false);
  const [form, setForm] = useState<EntradaTitulo>({ codigo: "", municipio: "", titular: datos.empresa.razonSocial, relacion: "TITULAR" });
  const cambiar = (k: keyof EntradaTitulo) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  async function guardar() {
    setGuardando(true);
    const ok = await datos.crearTitulo(form);
    setGuardando(false);
    if (ok) {
      avisar(`Título ${form.codigo} creado.`);
      onClose();
    }
  }

  return (
    <Dialog
      abierto
      onClose={onClose}
      titulo="Nuevo título minero"
      descripcion="El título es el área; dentro se agregan sus minas."
      pie={
        <>
          <Button variante="secundario" onClick={onClose}>Cancelar</Button>
          <Button disabled={guardando || !form.codigo.trim() || !form.municipio.trim()} onClick={guardar}>
            {guardando ? "Guardando…" : "Guardar título"}
          </Button>
        </>
      }
    >
      <div className="grid gap-4">
        <Field etiqueta="Código del título">{(id) => <Input id={id} value={form.codigo} onChange={cambiar("codigo")} placeholder="Ej. 1921T" />}</Field>
        <Field etiqueta="Municipio">{(id) => <Input id={id} value={form.municipio} onChange={cambiar("municipio")} placeholder="Ej. Sogamoso" />}</Field>
        <Field etiqueta="Titular del contrato">{(id) => <Input id={id} value={form.titular} onChange={cambiar("titular")} />}</Field>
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

const MINA_VACIA: EntradaMina = { nombre: "", estado: "ACTIVA", capacidadCocheTon: 0, direccion: "", categoriaMetano: null };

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
      ? { nombre: mina.nombre, estado: mina.estado, capacidadCocheTon: mina.capacidadCocheTon, direccion: mina.direccion, categoriaMetano: mina.categoriaMetano }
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
      titulo={mina ? "Editar datos de la mina" : `Nueva mina en el título ${tituloCodigo}`}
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
        <Field etiqueta="Estado">
          {(id) => (
            <Select id={id} value={form.estado} onChange={(e) => setForm((f) => ({ ...f, estado: e.target.value as EstadoMina }))}>
              <option value="ACTIVA">Activa</option>
              <option value="PROYECTO">Proyecto</option>
              <option value="DEPOSITO">Depósito</option>
              <option value="SUSPENDIDA">Suspendida</option>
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
        <div className="sm:col-span-2">
          <Field
            etiqueta="Categoría de metano"
            ayuda={form.categoriaMetano ? DESCRIPCION_CATEGORIA_METANO[form.categoriaMetano] : "Según el Decreto 1886 de 2015. Déjela sin clasificar si no se conoce."}
          >
            {(id) => (
              <Select
                id={id}
                value={form.categoriaMetano ?? ""}
                onChange={(e) => setForm((f) => ({ ...f, categoriaMetano: (e.target.value || null) as CategoriaMetano | null }))}
              >
                <option value="">Sin clasificar</option>
                <option value="I">Categoría I</option>
                <option value="II">Categoría II</option>
                <option value="III">Categoría III</option>
              </Select>
            )}
          </Field>
        </div>
        <div className="sm:col-span-2">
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
