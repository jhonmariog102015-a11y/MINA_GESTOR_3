"use client";

import { cn } from "@/lib/cn";

import { ETIQUETA_TIPO_CARBON } from "@/lib/regalias";
import { useState } from "react";
import { Pencil, Settings } from "lucide-react";
import { EtiquetaTitulo } from "@/components/ui/titulo-mina";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, StatCard } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Segmented } from "@/components/ui/fields";
import { useAviso } from "@/components/ui/toast";
import { MinaDialog } from "@/features/titulos/formularios";
import { RendimientoChart } from "@/components/charts";
import { MetaProgreso } from "@/components/meta-progreso";
import { SoloSi } from "@/components/layout/page-header";
import { RequerimientosCard } from "@/features/requerimientos/requerimientos-card";
import { MOSTRAR_REQUERIMIENTOS } from "@/lib/fases";
import { avanceDeMina, metricas } from "@/lib/datos/consultas";
import { avanceMeta } from "@/lib/calculos";
import { useDatos } from "@/lib/datos/store";
import { fechaConDia, nombreMes, rangoDePeriodo } from "@/lib/fechas";
import Link from "next/link";
import { textoFalta, usePendientesRegistro } from "@/components/layout/campana-registro";
import { permite } from "@/lib/estado-mina";
import { etiquetaTipoNovedad } from "@/lib/tipo-novedad";
import { puedeRegistrar } from "@/lib/permisos";
import { useSesion } from "@/lib/datos/sesion";
import { fmtDos, fmtEntero, fmtPct, fmtPesos, fmtTon, fmtUno } from "@/lib/formato";
import { puedeEditar, puedeEditarMeta } from "@/lib/permisos";
import type { MetaProduccion, Mina, PeriodoMeta } from "@/lib/types";

export function TabResumen({ mina, tituloCodigo }: { mina: Mina; tituloCodigo: string }) {
  const datos = useDatos();
  const [editar, setEditar] = useState(false);
  const [editarMeta, setEditarMeta] = useState(false);
  const avisar = useAviso();
  const q = metricas(datos, [mina.id], rangoDePeriodo("quincena", datos.hoy));
  const ultimos = metricas(datos, [mina.id], rangoDePeriodo("90-dias", datos.hoy));
  const avance = avanceDeMina(datos, mina.id);
  const meta = datos.metas.find((m) => m.minaId === mina.id);
  const serieRend = ultimos.serie.slice(-30).map((p) => ({
    fecha: p.fecha,
    rendimiento: ultimos.efectivo > 0 ? p.tonCarbon / ultimos.efectivo : 0,
  }));

  return (
    // En el celular las columnas se deshacen y el orden es: meta, cifras, datos de la mina y rendimiento.
    <div className="grid gap-5 max-sm:gap-3 lg:grid-cols-[1fr_1.6fr]">
      <EstadoDeHoy mina={mina} />
      <div className="grid content-start gap-5 max-lg:contents">
        <Card className="max-lg:order-1">
          <CardHeader
            titulo="Meta de producción"
            descripcion="Toneladas de carbón esperadas"
            accion={
              <SoloSi permitido={puedeEditarMeta}>
                <Button variante="secundario" tamano="sm" className="max-sm:h-11" onClick={() => setEditarMeta(true)}>
                  <Settings className="size-3.5" aria-hidden /> {meta ? "Configurar" : "Definir meta"}
                </Button>
              </SoloSi>
            }
          />
          <div className="p-4 sm:p-5">
            {avance ? (
              <MetaProgreso avance={avance} />
            ) : (
              <p className="text-sm text-tinta-suave">Esta mina todavía no tiene meta de producción.</p>
            )}
          </div>
        </Card>

        <Card className="max-lg:order-3">
          <CardHeader
            titulo="Datos de la mina"
            accion={
              <SoloSi permitido={puedeEditar}>
                <Button variante="secundario" tamano="sm" onClick={() => setEditar(true)}>
                  <Pencil className="size-3.5" aria-hidden /> Editar
                </Button>
              </SoloSi>
            }
          />
          <dl className="divide-y divide-linea text-sm">
            <Dato etiqueta="Placa del título" valor={<EtiquetaTitulo codigo={tituloCodigo} pequena />} soloEscritorio />
            <Dato etiqueta="Nombre" valor={mina.nombre} soloEscritorio />
            <Dato etiqueta="Capacidad del coche" valor={`${fmtUno(mina.capacidadCocheTon)} toneladas`} destacado />
            <Dato etiqueta="Tipo de carbón" valor={ETIQUETA_TIPO_CARBON[mina.tipoCarbon]} />
            <Dato etiqueta="Precio de venta por tonelada" valor={fmtPesos(mina.precioTonelada)} />
            <Dato etiqueta="Dirección" valor={mina.direccion} />
            <Dato etiqueta="Encargado" valor={mina.encargado} />
          </dl>
          <p className="border-t border-linea px-4 py-3 text-xs text-tinta-suave sm:px-5">
            Las toneladas se calculan solas: coches × capacidad del coche. Si la capacidad cambia, los meses anteriores conservan la capacidad que tenían.
          </p>
        </Card>
      </div>

      <div className="grid content-start gap-5 max-lg:contents">
        <div className="cifras-movil grid grid-cols-2 gap-3 max-lg:order-2">
          <StatCard etiqueta="Carbón, quincena" valor={fmtTon(q.produccion.tonCarbon)} detalle={`${fmtEntero(q.produccion.cochesCarbon)} coches`} acento="carbon" acentoSoloCelular />
          <StatCard etiqueta="Despachado, quincena" valor={fmtTon(q.despacho.toneladas)} detalle={`Cenizas ${fmtPct(q.despacho.cenizasPct)}`} acento="acopio" acentoSoloCelular />
          <StatCard etiqueta="Personal bajo tierra" valor={fmtEntero(q.efectivo)} detalle={`de ${q.nomina} en nómina activa`} />
          <StatCard etiqueta="Rendimiento por hombre" valor={q.rendimiento === null ? "—" : `${fmtDos(q.rendimiento)} t`} detalle="por persona al día" />
        </div>
        <Card className="max-lg:order-4">
          <CardHeader titulo="Rendimiento por hombre" descripcion="Toneladas de carbón por persona bajo tierra, últimos 30 días con registro" />
          <div className="p-3 sm:p-4">
            {serieRend.length ? <RendimientoChart datos={serieRend} /> : <p className="py-12 text-center text-sm text-tinta-suave">Esta mina no tiene producción registrada.</p>}
          </div>
        </Card>
      </div>

      {MOSTRAR_REQUERIMIENTOS && (
        <div className="min-w-0 lg:col-span-2">
          <RequerimientosCard tituloId={mina.tituloId} minaId={mina.id} />
        </div>
      )}

      {editar && (
        <MinaDialog
          onClose={() => setEditar(false)}
          tituloId={mina.tituloId}
          tituloCodigo={tituloCodigo}
          mina={{
            id: mina.id,
            nombre: mina.nombre,
            estado: mina.estado,
            capacidadCocheTon: mina.capacidadCocheTon,
            direccion: mina.direccion,
            categoriaMetano: mina.categoriaMetano,
            tipoCarbon: mina.tipoCarbon,
          }}
        />
      )}

      {editarMeta && (
        <MetaDialog
          minaId={mina.id}
          actual={meta}
          onClose={() => setEditarMeta(false)}
          onGuardar={async (m) => {
            const ok = await datos.guardarMeta(m);
            if (ok) avisar("Meta actualizada. El tablero ya muestra el nuevo avance.");
            return ok;
          }}
          onQuitar={async () => {
            const anterior = meta;
            const ok = await datos.quitarMeta(mina.id);
            if (ok && anterior)
              avisar(`${mina.nombre} quedó sin meta de producción.`, "info", { etiqueta: "Deshacer", alHacer: () => void datos.guardarMeta(anterior) });
            return ok;
          }}
        />
      )}
    </div>
  );
}

function MetaDialog({
  minaId,
  actual,
  onClose,
  onGuardar,
  onQuitar,
}: {
  minaId: string;
  actual?: MetaProduccion;
  onClose: () => void;
  onGuardar: (m: MetaProduccion) => Promise<boolean>;
  onQuitar: () => Promise<boolean>;
}) {
  const datos = useDatos();
  const [periodo, setPeriodo] = useState<PeriodoMeta>(actual?.periodo ?? "MENSUAL");
  const [toneladas, setToneladas] = useState(actual?.toneladas ?? 0);
  const [guardando, setGuardando] = useState(false);
  // Vista previa: cómo quedaría el avance de hoy con la meta escrita.
  const previa = toneladas > 0 ? avanceMeta({ minaId, periodo, toneladas }, datos.produccion, datos.hoy) : null;
  return (
    <Dialog
      abierto
      onClose={onClose}
      titulo="Meta de producción"
      descripcion="Solo el administrador y el superadministrador pueden cambiarla."
      pie={
        <>
          {actual ? (
            <Button
              variante="secundario"
              disabled={guardando}
              onClick={async () => {
                setGuardando(true);
                const ok = await onQuitar();
                setGuardando(false);
                if (ok) onClose();
              }}
            >
              Sin meta
            </Button>
          ) : (
            <Button variante="secundario" onClick={onClose}>Cancelar</Button>
          )}
          <Button
            disabled={toneladas <= 0 || guardando}
            onClick={async () => {
              setGuardando(true);
              const ok = await onGuardar({ minaId, periodo, toneladas });
              setGuardando(false);
              if (ok) onClose();
            }}
          >
            {guardando ? "Guardando…" : "Guardar meta"}
          </Button>
        </>
      }
    >
      <div className="grid gap-4">
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">Período</span>
          <Segmented
            etiqueta="Período de la meta"
            valor={periodo}
            onChange={setPeriodo}
            opciones={[
              { valor: "DIARIA", etiqueta: "Diaria" },
              { valor: "QUINCENAL", etiqueta: "Quincenal" },
              { valor: "MENSUAL", etiqueta: "Mensual" },
            ]}
          />
        </div>
        <Field etiqueta="Toneladas de carbón" ayuda={periodo === "DIARIA" ? "Por cada día trabajado." : periodo === "QUINCENAL" ? "Para toda la quincena." : "Para todo el mes."}>
          {(id) => (
            <Input
              id={id}
              type="number"
              inputMode="decimal"
              min={0}
              step={periodo === "DIARIA" ? 1 : 50}
              value={toneladas || ""}
              onChange={(e) => setToneladas(Number(e.target.value))}
            />
          )}
        </Field>
        {previa && (
          <p className="text-sm text-tinta-suave" aria-live="polite">
            Con {fmtUno(toneladas)} t, hoy va en <strong className="text-tinta">{fmtEntero(previa.avance * 100)} %</strong>
            {previa.proyeccion !== null && ` y al ritmo actual cerraría en ${fmtTon(previa.proyeccion)}`}
            {previa.atrasada ? ": no alcanzaría la meta." : "."}
          </p>
        )}
      </div>
    </Dialog>
  );
}

function Dato({ etiqueta, valor, destacado, soloEscritorio }: { etiqueta: string; valor: React.ReactNode; destacado?: boolean; soloEscritorio?: boolean }) {
  // En el celular la barra de arriba ya dice el nombre y el título: esas filas no se repiten.
  return (
    <div className={cn("flex items-center justify-between gap-4 px-4 py-3 sm:px-5 max-sm:text-[15px]", soloEscritorio && "max-sm:hidden")}>
      <dt className="text-tinta-suave">{etiqueta}</dt>
      <dd className={cn("text-right", destacado ? "font-medium max-sm:font-semibold max-sm:text-marca-fuerte" : "font-medium")}>{valor}</dd>
    </div>
  );
}

/** En computador: una franja con lo de hoy, para no tener que abrir tres pestañas para saberlo. */
function EstadoDeHoy({ mina }: { mina: Mina }) {
  const datos = useDatos();
  const { rol } = useSesion();
  const { faltas, anterior, hoyCuenta } = usePendientesRegistro();
  const falta = faltas.find((f) => f.mina.id === mina.id);
  const activa = permite(mina.estado, "produce");
  const cuando = (f: string) => (f === datos.hoy ? "hoy" : f === anterior ? "ayer" : fechaConDia(f));
  const despacho = datos.despachos.filter((d) => d.minaId === mina.id).sort((a, b) => b.fecha.localeCompare(a.fecha))[0];
  const novedad = datos.novedades.filter((n) => n.minaId === mina.id).sort((a, b) => b.fecha.localeCompare(a.fecha) || b.turno - a.turno)[0];
  // Regalías: meses ya cerrados que siguen sin declarar (el mes en curso todavía no se declara).
  const hoyAnio = Number(datos.hoy.slice(0, 4));
  const hoyMes = Number(datos.hoy.slice(5, 7));
  const sinDeclarar = datos.regalias
    .filter((r) => r.minaId === mina.id && r.estado === "PENDIENTE" && (r.anio < hoyAnio || (r.anio === hoyAnio && r.mes < hoyMes)))
    .sort((a, b) => a.anio - b.anio || a.mes - b.mes);
  const tieneRegalias = datos.regalias.some((r) => r.minaId === mina.id);
  const tono = !activa ? "neutro" : falta ? (falta.anterior ? "error" : hoyCuenta ? "aviso" : "neutro") : "bien";

  return (
    <Card className="hidden px-5 py-3 lg:col-span-2 lg:flex lg:flex-wrap lg:items-center lg:gap-x-8 lg:gap-y-2">
      <p className="text-sm">
        <span className="text-tinta-suave">Producción: </span>
        <span
          className={cn(
            tono === "error" && "font-semibold text-error",
            tono === "aviso" && "font-semibold text-aviso",
            tono === "bien" && "font-semibold text-bien",
            tono === "neutro" && "text-tinta-suave",
          )}
        >
          {!activa ? "No lleva registro diario" : falta ? textoFalta(falta, anterior, hoyCuenta) : "Al día"}
        </span>
        {activa && falta && puedeRegistrar(rol) && (
          <Link
            href={`/registro?tipo=produccion&mina=${mina.id}&fecha=${falta.anterior ? anterior : datos.hoy}`}
            className="ml-2 font-medium text-marca-fuerte hover:underline"
          >
            Registrar
          </Link>
        )}
      </p>
      <p className="text-sm">
        <span className="text-tinta-suave">Último despacho: </span>
        {despacho ? (
          <span className="font-medium">
            {cuando(despacho.fecha)}, {fmtUno(despacho.toneladas)} t
          </span>
        ) : (
          <span className="text-tinta-suave">ninguno</span>
        )}
      </p>
      {tieneRegalias && (
        <p className="text-sm">
          <span className="text-tinta-suave">Regalías: </span>
          {sinDeclarar.length === 0 ? (
            <span className="font-semibold text-bien">al día</span>
          ) : (
            <Link href={`/minas/${mina.id}?pestana=regalias`} className="font-semibold text-aviso underline underline-offset-2 hover:text-tinta">
              {sinDeclarar.map((r) => nombreMes(r.mes)).join(", ")} por declarar ›
            </Link>
          )}
        </p>
      )}
      <p className="min-w-0 flex-1 truncate text-sm">
        <span className="text-tinta-suave">Última novedad: </span>
        {novedad ? (
          <span>
            <span className="font-medium">
              {cuando(novedad.fecha)}, {etiquetaTipoNovedad(novedad.tipo).toLowerCase()}
            </span>
            <span className="text-tinta-suave"> · {novedad.descripcion}</span>
          </span>
        ) : (
          <span className="text-tinta-suave">ninguna</span>
        )}
      </p>
    </Card>
  );
}
