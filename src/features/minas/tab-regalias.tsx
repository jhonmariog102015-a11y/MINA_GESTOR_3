"use client";

import { Fragment, useRef, useState } from "react";
import { FileText, Pencil, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { TableWrap, Td, Th } from "@/components/ui/table";
import { useAviso } from "@/components/ui/toast";
import { CorregirDialog } from "@/components/corregir-dialog";
import { ExportButtons } from "@/components/export-buttons";
import { RevisionBadge } from "@/components/revision";
import { useDatos } from "@/lib/datos/store";
import { useSesion } from "@/lib/datos/sesion";
import { nombreMes } from "@/lib/fechas";
import { fmtEntero, fmtPesos } from "@/lib/formato";
import { trimestreDeMes } from "@/lib/calculos";
import { ETIQUETA_TIPO_CARBON, TIPO_CARBON_EN_FRASE, nombreTrimestre, precioBaseDe } from "@/lib/regalias";
import { puedeCorregir, puedeEditar } from "@/lib/permisos";
import type { Mina, Regalia } from "@/lib/types";
import { RegaliasCelular } from "./regalias-celular";

const MAX_PDF_MB = 5;

/** Descargar el PDF de soporte de una regalía, o subirlo / reemplazarlo si el usuario puede. */
function SoporteCelda({ regalia, puedeSubir }: { regalia: Regalia; puedeSubir: boolean }) {
  const datos = useDatos();
  const avisar = useAviso();
  const entrada = useRef<HTMLInputElement>(null);
  const [subiendo, setSubiendo] = useState(false);

  async function subir(archivo: File | undefined) {
    if (!archivo) return;
    if (archivo.size > MAX_PDF_MB * 1024 * 1024) {
      avisar(`El PDF pesa demasiado (máximo ${MAX_PDF_MB} MB).`, "error");
      return;
    }
    const formulario = new FormData();
    formulario.set("archivo", archivo);
    setSubiendo(true);
    const ok = await datos.subirSoporteRegalia(regalia.id, formulario);
    setSubiendo(false);
    if (entrada.current) entrada.current.value = "";
    if (ok) avisar(`Soporte de ${nombreMes(regalia.mes)} guardado.`);
  }

  return (
    <span className="inline-flex items-center gap-3">
      {regalia.soporte ? (
        <a
          href={`/soportes/regalias/${regalia.id}`}
          download
          title={regalia.soporte}
          className="inline-flex items-center gap-1.5 text-marca-fuerte hover:underline"
        >
          <FileText className="size-4" aria-hidden /> Descargar soporte (PDF)
        </a>
      ) : (
        !puedeSubir && <span className="text-tinta-suave">Sin soporte</span>
      )}
      {puedeSubir && (
        <>
          <input
            ref={entrada}
            type="file"
            accept="application/pdf,.pdf"
            className="sr-only"
            tabIndex={-1}
            aria-hidden
            onChange={(e) => subir(e.target.files?.[0])}
          />
          <Button variante={regalia.soporte ? "fantasma" : "secundario"} tamano="sm" disabled={subiendo} onClick={() => entrada.current?.click()}>
            <Upload className="size-3.5" aria-hidden /> {subiendo ? "Subiendo…" : regalia.soporte ? "Reemplazar" : "Subir soporte"}
          </Button>
        </>
      )}
    </span>
  );
}

export function TabRegalias({ mina }: { mina: Mina }) {
  const datos = useDatos();
  // Años con regalías de la mina, más el actual. El año elegido vale para el celular y para la tabla ancha.
  const anios = [...new Set([Number(datos.hoy.slice(0, 4)), ...datos.regalias.filter((r) => r.minaId === mina.id).map((r) => r.anio)])].sort();
  const [anio, setAnio] = useState(Number(datos.hoy.slice(0, 4)));
  const { rol } = useSesion();
  const avisar = useAviso();
  const [corrigiendo, setCorrigiendo] = useState<Regalia | null>(null);
  const editor = puedeCorregir(rol);
  // Precio base de liquidación de la UPME para el tipo de carbón de la mina en el trimestre del mes.
  const precioBase = (mes: number) => precioBaseDe(datos.preciosBase, anio, trimestreDeMes(mes), mina.tipoCarbon);
  const fmtPrecio = (p: number | null) => (p === null ? <Badge tono="acopio">Pendiente</Badge> : `${fmtPesos(p)}/t`);
  const tipo = ETIQUETA_TIPO_CARBON[mina.tipoCarbon];
  const filas = datos.regalias.filter((r) => r.minaId === mina.id && r.anio === anio);
  const trimestres = [1, 2, 3, 4].map((t) => ({
    t,
    meses: filas.filter((r) => Math.ceil(r.mes / 3) === t).sort((a, b) => a.mes - b.mes),
  }));

  if (filas.length === 0) {
    return <Card className="py-16 text-center text-sm text-tinta-suave">Esta mina no tiene regalías registradas.</Card>;
  }

  return (
    <>
      <RegaliasCelular mina={mina} anios={anios} anio={anio} onAnio={setAnio} onCorregir={editor ? setCorrigiendo : undefined} />
      {/* Esta tabla no se ve en pantalla, pero sigue en la página: el Excel la lee y el PDF la imprime. */}
      <Card className="hidden print:block">
        <CardHeader
          titulo={`Regalías ${anio}`}
          descripcion={`Toneladas declaradas y precio base de liquidación de la UPME para carbón ${TIPO_CARBON_EN_FRASE[mina.tipoCarbon]} de consumo interno, por mes y trimestre`}
          accion={
            <div className="flex gap-2">
              <ExportButtons que="las regalías" />
            </div>
          }
        />
        <TableWrap titulo="Regalías de la mina por mes">
          <thead>
            <tr>
              <Th>Mes</Th>
              <Th num>Toneladas declaradas</Th>
              <Th num>Precio base de liquidación</Th>
              <Th>Tipo de carbón</Th>
              <Th>Estado</Th>
              <Th>Rev.</Th>
              <Th>Soporte</Th>
              {editor && <Th><span className="sr-only">Acciones</span></Th>}
            </tr>
          </thead>
          <tbody>
            {trimestres.map(({ t, meses }) =>
              meses.length === 0 ? null : (
                <Fragment key={t}>
                  {meses.map((r) => (
                    <tr key={r.id} className="hover:bg-stone-50">
                      <th scope="row" className="border-b border-linea px-3 py-2.5 text-left font-medium capitalize">
                        {nombreMes(r.mes)}
                      </th>
                      <Td num>{fmtEntero(r.toneladasDeclaradas)}</Td>
                      <Td num className="whitespace-nowrap">{fmtPrecio(precioBase(r.mes))}</Td>
                      <Td className="whitespace-nowrap text-tinta-suave">{tipo}</Td>
                      <Td>
                        <Badge tono={r.estado === "DECLARADO" ? "exito" : "acopio"}>
                          {r.estado === "DECLARADO" ? "Declarado" : "Pendiente"}
                        </Badge>
                      </Td>
                      <Td>
                        <RevisionBadge registro={r} titulo={`Regalías de ${nombreMes(r.mes)}`} />
                      </Td>
                      <Td>
                        <SoporteCelda regalia={r} puedeSubir={puedeEditar(rol)} />
                      </Td>
                      {editor && (
                        <Td>
                          <button
                            type="button"
                            onClick={() => setCorrigiendo(r)}
                            className="inline-flex items-center gap-1 text-sm text-marca-fuerte hover:underline"
                          >
                            <Pencil className="size-3.5" aria-hidden /> Corregir
                          </button>
                        </Td>
                      )}
                    </tr>
                  ))}
                  <tr className="bg-stone-50 font-semibold">
                    <th scope="row" className="border-b border-linea px-3 py-2.5 text-left">
                      Total {nombreTrimestre(t as 1 | 2 | 3 | 4)}
                    </th>
                    <Td num>{fmtEntero(meses.reduce((s, r) => s + r.toneladasDeclaradas, 0))}</Td>
                    <Td num className="whitespace-nowrap">{fmtPrecio(precioBase(meses[0].mes))}</Td>
                    <Td colSpan={editor ? 5 : 4} />
                  </tr>
                </Fragment>
              ),
            )}
          </tbody>
        </TableWrap>
      </Card>
      {corrigiendo && (
        <CorregirDialog
          key={corrigiendo.id}
          abierto
          onClose={() => setCorrigiendo(null)}
          titulo={`Corregir regalías de ${nombreMes(corrigiendo.mes)}`}
          revisionActual={corrigiendo.revision}
          campos={[{ clave: "toneladasDeclaradas", etiqueta: "Toneladas declaradas", valor: corrigiendo.toneladasDeclaradas }]}
          onGuardar={async (v, motivo) => {
            const ok = await datos.corregirRegalia(corrigiendo.id, { toneladasDeclaradas: v.toneladasDeclaradas }, motivo);
            if (ok) avisar(`Regalía corregida: ahora está en la revisión ${corrigiendo.revision + 1}.`);
            return ok;
          }}
        />
      )}
    </>
  );
}
