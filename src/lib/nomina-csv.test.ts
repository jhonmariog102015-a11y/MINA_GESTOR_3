import { describe, expect, it } from "vitest";
import { leerCsvNomina, leerPesos, totalesRaros } from "./nomina-csv";

describe("leerPesos", () => {
  it("lee el punto decimal sin multiplicar por 100", () => {
    expect(leerPesos("1500000.50")).toBe(1500000.5);
  });

  it("lee el formato colombiano", () => {
    expect(leerPesos("1.500.000")).toBe(1500000);
    expect(leerPesos("1.500.000,50")).toBe(1500000.5);
    expect(leerPesos("$ 1.500.000")).toBe(1500000);
    expect(leerPesos("1500000,5")).toBe(1500000.5);
  });

  it("lee el formato inglés", () => {
    expect(leerPesos("1,500,000.50")).toBe(1500000.5);
    expect(leerPesos("1,500,000")).toBe(1500000);
  });

  it("toma un solo separador seguido de tres cifras como separador de miles", () => {
    expect(leerPesos("1.500")).toBe(1500);
    expect(leerPesos("2,300")).toBe(2300);
  });

  it("no acepta textos", () => {
    expect(leerPesos("Total")).toBeNaN();
  });
});

describe("leerCsvNomina", () => {
  it("salta el encabezado y redondea al peso", () => {
    const csv = "cedula;nombre;total\n1023456789;Ana Pérez;1500000.50\n79876543;Luis Gómez;1.800.000\n";
    expect(leerCsvNomina(csv)).toEqual([
      { cedula: "1023456789", nombre: "Ana Pérez", total: 1500001 },
      { cedula: "79876543", nombre: "Luis Gómez", total: 1800000 },
    ]);
  });

  it("devuelve null si no hay filas válidas", () => {
    expect(leerCsvNomina("cedula;nombre;total\n")).toBeNull();
  });
});

describe("totalesRaros", () => {
  it("marca un total cien veces más alto que los demás", () => {
    const filas = [1_500_000, 1_600_000, 1_700_000, 150_000_050].map((total, i) => ({ cedula: String(10000 + i), nombre: "x", total }));
    expect(totalesRaros(filas).map((f) => f.total)).toEqual([150_000_050]);
  });

  it("no marca nada con pocas filas", () => {
    expect(totalesRaros([{ cedula: "10000", nombre: "x", total: 1 }])).toEqual([]);
  });
});
