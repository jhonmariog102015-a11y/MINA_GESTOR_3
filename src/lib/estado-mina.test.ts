import { describe, expect, it } from "vitest";
import { ORDEN_ESTADOS_MINA, leerEstadoMina, permite, type EstadoMina, type Operacion } from "./estado-mina";
import { leerTipoNovedad } from "./tipo-novedad";
import { leerTipoCarbon } from "./regalias";

describe("permite", () => {
  // Una sola tabla con todas las reglas: si cambia el negocio, cambia aquí y en estado-mina.ts.
  const tabla: Record<EstadoMina, Record<Operacion, boolean>> = {
    ACTIVA: { produce: true, despacha: true, novedades: true, enMargen: true },
    MANTENIMIENTO: { produce: false, despacha: true, novedades: true, enMargen: true },
    CIERRE: { produce: false, despacha: true, novedades: true, enMargen: true },
    ABANDONO: { produce: false, despacha: false, novedades: false, enMargen: false },
  };

  for (const estado of ORDEN_ESTADOS_MINA) {
    for (const [operacion, esperado] of Object.entries(tabla[estado]) as [Operacion, boolean][]) {
      it(`${estado} ${esperado ? "permite" : "no permite"} ${operacion}`, () => {
        expect(permite(estado, operacion)).toBe(esperado);
      });
    }
  }
});

describe("leerEstadoMina", () => {
  it("acepta los estados actuales", () => {
    expect(leerEstadoMina("CIERRE")).toBe("CIERRE");
  });

  it("traduce los estados de versiones anteriores", () => {
    expect(leerEstadoMina("PROYECTO")).toBe("ACTIVA");
    expect(leerEstadoMina("SUSPENDIDA")).toBe("MANTENIMIENTO");
    expect(leerEstadoMina("DEPOSITO")).toBe("MANTENIMIENTO");
  });

  it("no tapa un estado desconocido", () => {
    expect(() => leerEstadoMina("INVENTADO")).toThrow("INVENTADO");
  });
});

describe("lectores de catálogos", () => {
  it("validan el tipo de novedad y el de carbón", () => {
    expect(leerTipoNovedad("VENTILACION")).toBe("VENTILACION");
    expect(() => leerTipoNovedad("x")).toThrow();
    expect(leerTipoCarbon("ANTRACITA")).toBe("ANTRACITA");
    expect(() => leerTipoCarbon("x")).toThrow();
  });
});
