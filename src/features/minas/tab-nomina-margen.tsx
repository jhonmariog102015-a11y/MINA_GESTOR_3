"use client";

import { useState } from "react";
import { FileSpreadsheet, Lock, Plus, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Card, CardHeader, StatCard } from "@/components/ui/card";
import { Field, Input, Segmented, Select } from "@/components/ui/fields";
import { TableWrap, Td, Th } from "@/components/ui/table";
import { useAviso } from "@/components/ui/toast";
import { RevisionBadge } from "@/components/revision";
import { SoloSi } from "@/components/layout/page-header";
import { margenDeMina, type MargenDeMina } from "@/lib/datos/consultas";
import { useDatos } from "@/lib/datos/store";
import { useSesion } from "@/lib/datos/sesion";
import { fechaCorta, mesAnterior, mesesRecientes, nombreMes } from "@/lib/fechas";
import { fmtEntero, fmtMillones, fmtPct, fmtPesos, fmtTon } from "@/lib/formato";
import { puedeGestionarNomina } from "@/lib/permisos";
import { cn } from "@/lib/cn";
import { useParametro } from "@/lib/use-parametro";
import type { Mina } from "@/lib/types";
import { SubirNominaDialog } from "./subir-nomina-dialog";

export function TabNominaMargen({ mina }: { mina: Mina }) {
  const datos = useDatos();
  const { rol } = useSesion();
  const cerrado = mesAnterior(datos.hoy);
  const meses = mesesRecientes(datos.hoy).map((x) => `${x.anio}-${x.mes}`);
  const [mesSel, setMesSel] = useParametro<string>("mes", `${cerrado.anio}-${cerrado.mes}`, meses);
  const [subir, setSubir] = useState(false);
  const [anio, mes] = mesSel.split("-").map(Number);
  const admin = puedeGestionarNomina(rol);
  const m = margenDeMina(datos, mina.id, anio, mes);
  const nominas = datos.nominas
    .filter((n) => n.minaId === mina.id)
    .sort((a, b) => b.anio - a.anio || b.mes - a.mes);
  const ajustes = datos.ajustes.filter((a) => a.minaId === mina.id && a.anio === anio && a.mes === mes);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5 max-sm:gap-3">
      <Card className="flex flex-wrap items-center justify-between gap-3 p-4 max-sm:border-t-0 max-sm:py-3">
        <Select aria-label="Mes" value={mesSel} onChange={(e) => setMesSel(e.target.value)} className="capitalize sm:w-52">
          {mesesRecientes(datos.hoy).map((x) => (
            <option key={`${x.anio}-${x.mes}`} value={`${x.anio}-${x.mes}`}>
              {nombreMes(x.mes)} {x.anio}
            </option>
          ))}
        </Select>
        {admin ? (
          <Button onClick={() => setSubir(true)}>
            <Upload className="size-4" aria-hidden /> Subir nómina
          </Button>
        ) : (
          <p className="inline-flex items-center gap-1.5 text-sm text-tinta-suave max-sm:hidden">
            <Lock className="size-4 shrink-0" aria-hidden /> Solo el administrador y el superadministrador pueden subir la nómina y ajustar el margen.
          </p>
        )}
      </Card>

      {/* Celular: el margen como una cuenta, de arriba abajo. */}
      <Card className="p-4 sm:hidden">
        <h2 className="mb-2 font-display text-[15px] font-bold">Margen de {nombreMes(mes)}</h2>
        <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1.5 text-[15px] tabular-nums">
          <dt>
            Ingresos <span className="text-sm text-tinta-suave">{fmtTon(m.toneladasDespachadas)} × {fmtPesos(m.precioTonelada)}</span>
          </dt>
          <dd className="text-right">{fmtMillones(m.ingresos)}</dd>
          <dt>
            Nómina <span className="text-sm text-tinta-suave">{m.trabajadoresNomina ? `${fmtEntero(m.trabajadoresNomina)} trabajadores` : ""}</span>
            {m.manoDeObraPorTonelada !== null && (
              <span className="block text-sm text-tinta-suave">
                mano de obra: {fmtPesos(m.manoDeObraPorTonelada)} por tonelada producida ({fmtTon(m.toneladasCarbon)})
              </span>
            )}
          </dt>
          <dd className="text-right">{m.nomina === null ? "Pendiente" : `− ${fmtMillones(m.nomina)}`}</dd>
          <dt>
            Otros <span className="text-sm text-tinta-suave">({ajustes.length})</span>
          </dt>
          <dd className="text-right">{m.ajustes < 0 ? `− ${fmtMillones(-m.ajustes)}` : fmtMillones(m.ajustes)}</dd>
          <dt className="border-t border-tinta pt-1.5 font-bold">Margen</dt>
          <dd className="border-t border-tinta pt-1.5 text-right font-display text-lg font-bold">{m.margen === null ? "Falta la nómina" : fmtMillones(m.margen)}</dd>
          {m.margenPct !== null && <dd className="col-span-2 text-right text-sm text-tinta-suave">{fmtPct(m.margenPct)} de los ingresos</dd>}
        </dl>
        {!admin && (
          <p className="mt-3 flex items-start gap-1.5 text-sm text-tinta-suave">
            <Lock className="mt-0.5 size-4 shrink-0" aria-hidden /> Solo la administración sube la nómina y ajusta el margen.
          </p>
        )}
      </Card>

      <div className="cifras-movil grid grid-cols-2 gap-3 max-sm:hidden lg:grid-cols-4">
        <StatCard
          etiqueta="Ingresos"
          valor={fmtMillones(m.ingresos)}
          detalle={`${fmtTon(m.toneladasDespachadas)} despachadas × ${fmtPesos(m.precioTonelada)}`}
        />
        <StatCard
          etiqueta="Nómina"
          valor={m.nomina === null ? "Pendiente" : fmtMillones(m.nomina)}
          detalle={m.nomina === null ? "Aún no se ha subido" : "Mano de obra del mes"}
        />
        <StatCard etiqueta="Ajustes" valor={fmtMillones(m.ajustes)} detalle={`${ajustes.length} ${ajustes.length === 1 ? "concepto" : "conceptos"}`} />
        <StatCard
          etiqueta="Margen"
          valor={fmtMillones(m.margen)}
          detalle={m.margenPct === null ? "Falta la nómina" : `${fmtPct(m.margenPct)} de los ingresos`}
        />
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-2">
        <ParametrosMargen key={`${anio}-${mes}`} mina={mina} margen={m} anio={anio} mes={mes} editable={admin} />

        <Card>
          <CardHeader titulo="Nóminas cargadas" descripcion="Una por mes. Si se vuelve a subir, sube su revisión." />
          {nominas.length > 0 && (
            <ul className="divide-y divide-linea sm:hidden">
              {nominas.map((n) => (
                <li key={n.id} className="flex items-center gap-3 px-4 py-2.5">
                  <FileSpreadsheet className="size-5 shrink-0 text-marca-fuerte" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold capitalize">
                      {nombreMes(n.mes)} {n.anio}
                    </span>
                    <span className="block text-sm text-tinta-suave tabular-nums">
                      {fmtEntero(n.trabajadores)} trab. · {fechaCorta(n.fechaCarga)} · {n.cargadoPor}
                    </span>
                  </span>
                  <span className="shrink-0 text-right font-semibold tabular-nums">{fmtPesos(n.totalPesos)}</span>
                  {n.revision > 1 && <RevisionBadge registro={n} titulo={`Nómina de ${nombreMes(n.mes)}`} />}
                </li>
              ))}
            </ul>
          )}
          {nominas.length === 0 ? (
            <p className="py-12 text-center text-sm text-tinta-suave">Todavía no hay nóminas cargadas.</p>
          ) : (
            <TableWrap titulo="Nóminas cargadas" className="max-sm:hidden">
              <thead>
                <tr>
                  <Th>Mes</Th>
                  <Th num>Trabajadores</Th>
                  <Th num>Total</Th>
                  <Th>Revisión</Th>
                  <Th>Cargada</Th>
                </tr>
              </thead>
              <tbody>
                {nominas.map((n) => (
                  <tr key={n.id} className="hover:bg-stone-50">
                    <th scope="row" className="border-b border-linea px-3 py-2.5 text-left font-medium capitalize">
                      <span className="inline-flex items-center gap-1.5">
                        <FileSpreadsheet className="size-4 text-bien" aria-hidden />
                        {nombreMes(n.mes)}
                      </span>
                    </th>
                    <Td num>{fmtEntero(n.trabajadores)}</Td>
                    <Td num className="font-medium">{fmtPesos(n.totalPesos)}</Td>
                    <Td>
                      <RevisionBadge registro={n} titulo={`Nómina de ${nombreMes(n.mes)}`} />
                    </Td>
                    <Td className="text-tinta-suave">
                      {fechaCorta(n.fechaCarga)} · {n.cargadoPor}
                    </Td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
          )}
        </Card>
      </div>

      {subir && (
        <SubirNominaDialog
          mina={mina}
          trabajadores={datos.trabajadores.filter((t) => t.minaId === mina.id && t.estado !== "RETIRADO")}
          onClose={() => setSubir(false)}
        />
      )}
    </div>
  );
}

function ParametrosMargen({ mina, margen, anio, mes, editable }: { mina: Mina; margen: MargenDeMina; anio: number; mes: number; editable: boolean }) {
  const datos = useDatos();
  const avisar = useAviso();
  const precioActual = datos.minas.find((x) => x.id === mina.id)!.precioTonelada;
  const [precio, setPrecio] = useState(precioActual);
  const [confirmando, setConfirmando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  // El margen del mes con el precio nuevo, para mostrar el efecto antes de guardar.
  const margenNuevo = margen.margen === null ? null : margen.margen + margen.toneladasDespachadas * (precio - precioActual);
  const [concepto, setConcepto] = useState("");
  const [valor, setValor] = useState(0);
  const [tipo, setTipo] = useState<"costo" | "ingreso">("costo");
  const ajustes = datos.ajustes.filter((a) => a.minaId === mina.id && a.anio === anio && a.mes === mes);
  // La mano de obra por tonelada la calcula margenDeMina: aquí solo se muestra.
  const { nomina, toneladasCarbon: tonCarbon, manoDeObraPorTonelada: porTonelada, trabajadoresNomina } = margen;

  return (
    <Card>
      <CardHeader titulo="Cómo se calcula el margen" descripcion="Ingresos − nómina (mano de obra) + ajustes" />
      <div className="grid gap-5 p-4 sm:p-5">
        <div>
          <p className="text-sm font-medium">Mano de obra de {nombreMes(mes)}</p>
          <dl className="mt-2 divide-y divide-linea rounded-lg border border-linea text-sm">
            <div className="flex items-center justify-between gap-3 px-3 py-2">
              <dt>Nómina mensual</dt>
              <dd className="font-medium tabular-nums">{nomina === null ? "Pendiente" : fmtPesos(nomina)}</dd>
            </div>
            <div className="flex items-center justify-between gap-3 px-3 py-2">
              <dt>Carbón producido en el mes</dt>
              <dd className="tabular-nums">{fmtTon(tonCarbon)}</dd>
            </div>
            <div className="flex items-center justify-between gap-3 bg-stone-50 px-3 py-2">
              <dt className="font-medium">Mano de obra por tonelada</dt>
              <dd className="font-semibold tabular-nums">{porTonelada === null ? "—" : `${fmtPesos(porTonelada)}/t`}</dd>
            </div>
          </dl>
          <p className="mt-1 text-xs text-tinta-suave">
            {nomina !== null
              ? `Nómina mensual ÷ toneladas de carbón producidas${trabajadoresNomina ? `; ${fmtEntero(trabajadoresNomina)} trabajadores en la nómina.` : "."}`
              : "Se calcula cuando se suba la nómina del mes."}
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-48 flex-1">
            <Field etiqueta="Precio por tonelada despachada (COP)">
              {(id) => (
                <Input
                  id={id}
                  type="text"
                  inputMode="numeric"
                  value={precio ? `$ ${precio.toLocaleString("es-CO")}` : ""}
                  placeholder="$ 0"
                  disabled={!editable}
                  onChange={(e) => setPrecio(Number(e.target.value.replace(/\D/g, "")) || 0)}
                  className="tabular-nums"
                />
              )}
            </Field>
            <p className="mt-1 text-xs text-tinta-suave tabular-nums">
              Es un solo precio para la mina: si lo cambia, se recalculan también los márgenes de los meses anteriores.
            </p>
          </div>
          <SoloSi permitido={puedeGestionarNomina}>
            <Button
              variante="secundario"
              disabled={precio === precioActual || precio <= 0}
              onClick={() => setConfirmando(true)}
            >
              Guardar precio
            </Button>
          </SoloSi>
          {confirmando && (
            <Dialog
              abierto
              onClose={() => setConfirmando(false)}
              titulo="Cambiar el precio por tonelada"
              descripcion={mina.nombre}
              pie={
                <>
                  <Button variante="secundario" onClick={() => setConfirmando(false)}>
                    Cancelar
                  </Button>
                  <Button
                    disabled={guardando}
                    onClick={async () => {
                      const antes = precioActual;
                      setGuardando(true);
                      const ok = await datos.cambiarPrecio(mina.id, precio);
                      setGuardando(false);
                      if (!ok) return;
                      setConfirmando(false);
                      avisar(`Precio cambiado a ${fmtPesos(precio)}/t: los márgenes ya se recalcularon.`, "info", {
                        etiqueta: "Deshacer",
                        alHacer: () => {
                          setPrecio(antes);
                          void datos.cambiarPrecio(mina.id, antes);
                        },
                      });
                    }}
                  >
                    {guardando ? "Guardando…" : "Cambiar precio"}
                  </Button>
                </>
              }
            >
              <p className="text-sm tabular-nums">
                {fmtPesos(precioActual)}/t → <strong>{fmtPesos(precio)}/t</strong>
              </p>
              <p className="mt-2 text-sm text-tinta-suave">
                Se recalculan los márgenes de todos los meses de la mina, también los anteriores: el precio no se guarda por mes.
              </p>
              {margenNuevo !== null && (
                <p className="mt-2 text-sm tabular-nums">
                  Margen de {nombreMes(mes)}: {fmtPesos(margen.margen!)} → <strong>{fmtPesos(margenNuevo)}</strong>
                </p>
              )}
            </Dialog>
          )}
        </div>

        <div>
          <p className="text-sm font-medium">Ajustes de {nombreMes(mes)}</p>
          {ajustes.length === 0 ? (
            <p className="mt-1 text-sm text-tinta-suave">Sin ajustes este mes.</p>
          ) : (
            <ul className="mt-2 divide-y divide-linea rounded-lg border border-linea text-sm">
              {ajustes.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-3 px-3 py-2">
                  <span>{a.concepto}</span>
                  <span className="flex items-center gap-2">
                    <span className={cn("font-medium tabular-nums", a.valor < 0 ? "text-tinta" : "text-bien")}>
                      {fmtPesos(a.valor)}
                    </span>
                    {editable && (
                      <button
                        type="button"
                        onClick={async () => {
                          // Se quita de una vez y se puede deshacer: el aviso vuelve a agregar el mismo ajuste.
                          if (await datos.quitarAjuste(a.id)) {
                            avisar(`Se quitó «${a.concepto}» (${fmtPesos(a.valor)}).`, "info", {
                              etiqueta: "Deshacer",
                              alHacer: () => void datos.agregarAjuste({ minaId: a.minaId, anio: a.anio, mes: a.mes, concepto: a.concepto, valor: a.valor }),
                            });
                          }
                        }}
                        aria-label={`Quitar ajuste ${a.concepto}`}
                        className="grid size-11 place-items-center rounded-lg text-tinta-suave hover:bg-stone-100 hover:text-error"
                      >
                        <Trash2 className="size-4" aria-hidden />
                      </button>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {editable && (
          <form
            className="grid gap-3 rounded-xl bg-stone-50 p-3"
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await datos.agregarAjuste({
                minaId: mina.id,
                anio,
                mes,
                concepto: concepto.trim(),
                valor: tipo === "costo" ? -Math.abs(valor) : Math.abs(valor),
              });
              if (ok) {
                setConcepto("");
                setValor(0);
              }
            }}
          >
            <Segmented
              etiqueta="Tipo de ajuste"
              valor={tipo}
              onChange={setTipo}
              opciones={[
                { valor: "costo", etiqueta: "Costo (resta)" },
                { valor: "ingreso", etiqueta: "Ingreso (suma)" },
              ]}
            />
            <div className="grid gap-3 sm:grid-cols-[1fr_10rem_auto] sm:items-end">
              <Field etiqueta="Concepto">{(id) => <Input id={id} value={concepto} onChange={(e) => setConcepto(e.target.value)} placeholder="Ej. Combustible" />}</Field>
              <Field etiqueta="Valor (COP)">
                {(id) => (
                  <Input id={id} type="number" inputMode="numeric" min={0} step={1} value={valor || ""} onChange={(e) => setValor(Number(e.target.value))} />
                )}
              </Field>
              <Button type="submit" disabled={concepto.trim().length < 2 || valor <= 0}>
                <Plus className="size-4" aria-hidden /> Agregar
              </Button>
            </div>
          </form>
        )}
      </div>
    </Card>
  );
}
