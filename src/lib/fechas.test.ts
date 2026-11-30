import { describe, expect, it } from "vitest";
import {
  diasEntre,
  diasHabilesDelMes,
  enRango,
  fechaLarga,
  finDeMes,
  hoyEnColombia,
  inicioCargaInicial,
  mesAnterior,
  mesesRecientes,
  rangoDePeriodo,
  sumarDias,
} from "./fechas";

describe("hoyEnColombia", () => {
  it("usa la hora de Colombia (UTC−5), no la del servidor", () => {
    // 03:00 UTC del 1 de diciembre = 22:00 del 30 de noviembre en Bogotá.
    expect(hoyEnColombia(new Date("2026-12-01T03:00:00Z"))).toBe("2026-11-30");
    expect(hoyEnColombia(new Date("2026-12-01T05:00:00Z"))).toBe("2026-12-01");
  });
});

describe("finDeMes", () => {
  it("conoce los meses de 30 y 31 días", () => {
    expect(finDeMes(2026, 11)).toBe("2026-11-30");
    expect(finDeMes(2026, 12)).toBe("2026-12-31");
  });
  it("conoce febrero en años bisiestos y no bisiestos", () => {
    expect(finDeMes(2026, 2)).toBe("2026-02-28");
    expect(finDeMes(2028, 2)).toBe("2028-02-29");
  });
});

describe("sumarDias y diasEntre", () => {
  it("cruza el cambio de mes y de año", () => {
    expect(sumarDias("2026-12-31", 1)).toBe("2027-01-01");
    expect(sumarDias("2026-03-01", -1)).toBe("2026-02-28");
  });
  it("cuenta ambas fechas incluidas", () => {
    expect(diasEntre("2026-11-01", "2026-11-01")).toBe(1);
    expect(diasEntre("2026-11-01", "2026-11-30")).toBe(30);
  });
});

describe("rangoDePeriodo", () => {
  it("quincena actual: del 1 al 15", () => {
    expect(rangoDePeriodo("quincena", "2026-11-10")).toEqual({ desde: "2026-11-01", hasta: "2026-11-10" });
  });
  it("quincena actual: del 16 a fin de mes", () => {
    expect(rangoDePeriodo("quincena", "2026-11-29")).toEqual({ desde: "2026-11-16", hasta: "2026-11-29" });
  });
  it("el día 15 aún es primera quincena y el 16 ya es la segunda", () => {
    expect(rangoDePeriodo("quincena", "2026-11-15").desde).toBe("2026-11-01");
    expect(rangoDePeriodo("quincena", "2026-11-16").desde).toBe("2026-11-16");
  });
  it("quincena anterior desde la segunda quincena", () => {
    expect(rangoDePeriodo("quincena-anterior", "2026-11-20")).toEqual({ desde: "2026-11-01", hasta: "2026-11-15" });
  });
  it("quincena anterior en enero vuelve a diciembre del año anterior", () => {
    expect(rangoDePeriodo("quincena-anterior", "2027-01-05")).toEqual({ desde: "2026-12-16", hasta: "2026-12-31" });
  });
  it("mes anterior en enero es diciembre del año anterior", () => {
    expect(rangoDePeriodo("mes-anterior", "2027-01-05")).toEqual({ desde: "2026-12-01", hasta: "2026-12-31" });
  });
  it("últimos 90 días incluye hoy", () => {
    const r = rangoDePeriodo("90-dias", "2026-11-29");
    expect(diasEntre(r.desde, r.hasta)).toBe(90);
  });
});

describe("enRango", () => {
  it("incluye los extremos", () => {
    const r = { desde: "2026-11-01", hasta: "2026-11-15" };
    expect(enRango("2026-11-01", r)).toBe(true);
    expect(enRango("2026-11-15", r)).toBe(true);
    expect(enRango("2026-11-16", r)).toBe(false);
    expect(enRango("2026-10-31", r)).toBe(false);
  });
});

describe("diasHabilesDelMes", () => {
  it("cuenta de lunes a sábado (sin domingos)", () => {
    // Noviembre de 2026: 30 días, 5 domingos (1, 8, 15, 22, 29).
    expect(diasHabilesDelMes(2026, 11)).toBe(25);
    // Febrero de 2026: 28 días, 4 domingos.
    expect(diasHabilesDelMes(2026, 2)).toBe(24);
  });
});

describe("meses recientes", () => {
  it("va del mes actual hacia atrás y cruza el año", () => {
    expect(mesesRecientes("2027-02-10", 4)).toEqual([
      { anio: 2027, mes: 2 },
      { anio: 2027, mes: 1 },
      { anio: 2026, mes: 12 },
      { anio: 2026, mes: 11 },
    ]);
  });
  it("el mes anterior de enero es diciembre", () => {
    expect(mesAnterior("2027-01-20")).toEqual({ anio: 2026, mes: 12 });
  });
});

describe("inicioCargaInicial", () => {
  it("carga desde el día 1 de hace 5 meses (6 meses con el actual)", () => {
    expect(inicioCargaInicial("2026-11-29")).toBe("2026-06-01");
    expect(inicioCargaInicial("2027-02-10")).toBe("2026-09-01");
  });
  it("cubre todos los períodos del selector salvo el histórico", () => {
    for (const hoy of ["2026-11-29", "2026-03-01", "2027-01-15", "2026-12-31"]) {
      const inicio = inicioCargaInicial(hoy);
      for (const p of ["quincena", "quincena-anterior", "mes", "mes-anterior", "90-dias"] as const) {
        expect(rangoDePeriodo(p, hoy).desde >= inicio).toBe(true);
      }
      // Los 6 meses de la pantalla de margen también quedan dentro.
      const masViejo = mesesRecientes(hoy)[5];
      expect(`${masViejo.anio}-${String(masViejo.mes).padStart(2, "0")}-01` >= inicio).toBe(true);
    }
  });
});

describe("fechaLarga", () => {
  it("escribe la fecha en español", () => {
    expect(fechaLarga("2026-11-29")).toBe("29 de noviembre de 2026");
  });
});
