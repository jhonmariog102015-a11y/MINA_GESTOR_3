import { describe, expect, it } from "vitest";
import { claveDe, describirPendiente, porEnviar, rechazados, type Pendiente } from "./pendientes";

const despacho = (extra: Partial<Pendiente> = {}): Pendiente =>
  ({
    tipo: "despacho",
    id: "p-1",
    guardado: "2026-12-05T10:00:00.000Z",
    entrada: { minaId: "m1", fecha: "2026-12-05", viajes: 1, toneladas: 30, cenizasPct: 12, destino: "Termo", placa: "TKR482" },
    ...extra,
  }) as Pendiente;

describe("claveDe", () => {
  it("usa el id del pendiente para los guardados antes de existir la clave", () => {
    expect(claveDe(despacho())).toBe("p-1");
  });

  it("respeta la clave que ya traía la entrada", () => {
    const p = despacho();
    expect(claveDe({ ...p, entrada: { ...p.entrada, clave: "otra-clave" } } as Pendiente)).toBe("otra-clave");
  });
});

describe("porEnviar y rechazados", () => {
  it("separa los rechazados para que no se reintenten solos ni se borren", () => {
    const lista = [despacho({ id: "a" }), despacho({ id: "b", rechazo: "La mina está cerrada." })];
    expect(porEnviar(lista).map((p) => p.id)).toEqual(["a"]);
    expect(rechazados(lista).map((p) => p.id)).toEqual(["b"]);
  });
});

describe("describirPendiente", () => {
  it("escribe '1 viaje' en singular", () => {
    expect(describirPendiente(despacho())).toContain("1 viaje,");
  });
});
