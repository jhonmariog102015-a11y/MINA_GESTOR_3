"use client";

import { Fragment, useState } from "react";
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
import { trimestreDeMes, valorRegalia } from "@/lib/calculos";
import { TASA_REGALIA_CARBON } from "@/lib/regalias";
import { puedeCorregir, puedeEditar } from "@/lib/permisos";
import type { Mina, Regalia } from "@/lib/types";

export function TabRegalias({ mina }: { mina: Mina }) {
  const datos = useDatos();
  const anio = Number(datos.hoy.slice(0, 4));
  const { rol } = useSesion();
  const avisar = useAviso();
  const [corrigiendo, setCorrigiendo] = useState<Regalia | null>(null);
  const editor = puedeCorregir(rol);
  const precioBase = (mes: number) =>
    datos.preciosBase.find((p) => p.anio === anio && p.trimestre === trimestreDeMes(mes))?.precio ?? null;
  const filas = datos.regalias.filter((r) => r.minaId === mina.id && r.anio === anio);
  const trimestres = [1, 2, 3, 4].map((t) => ({
    t,
    meses: filas.filter((r) => Math.ceil(r.mes / 3) === t).sort((a, b) => a.mes - b.mes),
  }));

  if (filas.length === 0) {
    return <Card className="py-16 text-center text-sm text-tinta-suave">Esta mina no tiene regalías registradas.</Card>;
  }

  return (
    <Card>
      <CardHeader
        titulo={`Regalías ${anio}`}
        descripcion="Toneladas declaradas y su valor (toneladas × precio base UPME × 5 %), por mes y trimestre"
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
            <Th num>Valor regalía</Th>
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
                    <Td num>{fmtPesos(valorRegalia(r.toneladasDeclaradas, precioBase(r.mes), TASA_REGALIA_CARBON))}</Td>
                    <Td>
                      <Badge tono={r.estado === "DECLARADO" ? "exito" : "acopio"}>
                        {r.estado === "DECLARADO" ? "Declarado" : "Pendiente"}
                      </Badge>
                    </Td>
                    <Td>
                      <RevisionBadge registro={r} titulo={`Regalías de ${nombreMes(r.mes)}`} />
                    </Td>
                    <Td>
                      {r.soporte ? (
                        <button
                          type="button"
                          onClick={() => avisar("Abrir los soportes estará disponible cuando se habilite la carga de documentos.")}
                          className="inline-flex items-center gap-1.5 text-marca-fuerte hover:underline"
                        >
                          <FileText className="size-4" aria-hidden /> Ver soporte
                        </button>
                      ) : puedeEditar(rol) ? (
                        <Button variante="secundario" tamano="sm" onClick={() => avisar("La carga de soportes en PDF estará disponible en la próxima versión.")}>
                          <Upload className="size-3.5" aria-hidden /> Subir soporte
                        </Button>
                      ) : (
                        <span className="text-tinta-suave">Sin soporte</span>
                      )}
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
                    Trimestre {t}
                  </th>
                  <Td num>{fmtEntero(meses.reduce((s, r) => s + r.toneladasDeclaradas, 0))}</Td>
                  <Td num>
                    {fmtPesos(valorRegalia(meses.reduce((s, r) => s + r.toneladasDeclaradas, 0), precioBase(meses[0].mes), TASA_REGALIA_CARBON))}
                  </Td>
                  <Td colSpan={editor ? 4 : 3} />
                </tr>
              </Fragment>
            ),
          )}
        </tbody>
      </TableWrap>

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
    </Card>
  );
}
