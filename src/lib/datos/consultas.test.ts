import { describe, expect, it } from "vitest";
import { margenDeMina } from "./consultas";
import type { DatosApp } from "@/lib/types";

const datos = {
  minas: [{ id: "m1", precioTonelada: 200_000 }],
  despachos: [{ minaId: "m1", fecha: "2026-11-10", toneladas: 100, viajes: 4, cenizasPct: 10 }],
  produccion: [
    { minaId: "m1", fecha: "2026-11-03", cochesCarbon: 20, cochesPena: 0, capacidadCocheTon: 2.5 },
    { minaId: "m1", fecha: "2026-11-04", cochesCarbon: 20, cochesPena: 0, capacidadCocheTon: 2.5 },
    { minaId: "m1", fecha: "2026-12-01", cochesCarbon: 99, cochesPena: 0, capacidadCocheTon: 2.5 },
  ],
  nominas: [{ minaId: "m1", anio: 2026, mes: 11, totalPesos: 10_000_000, trabajadores: 12 }],
  ajustes: [],
} as unknown as DatosApp;

describe("margenDeMina", () => {
  it("trae la mano de obra por tonelada del mismo mes, para que la pantalla solo la muestre", () => {
    const m = margenDeMina(datos, "m1", 2026, 11);
    expect(m.toneladasCarbon).toBe(100);
    expect(m.manoDeObraPorTonelada).toBe(100_000);
    expect(m.trabajadoresNomina).toBe(12);
    expect(m.margen).toBe(20_000_000 - 10_000_000);
  });

  it("sin nómina no hay mano de obra por tonelada", () => {
    const m = margenDeMina(datos, "m1", 2026, 12);
    expect(m.manoDeObraPorTonelada).toBeNull();
    expect(m.trabajadoresNomina).toBeNull();
  });
});
