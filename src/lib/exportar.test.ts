import { describe, expect, it } from "vitest";
import { aNumero, nombreArchivo, nombreHoja } from "./exportar";

describe("aNumero", () => {
  it("lee cifras en formato colombiano, con o sin unidad", () => {
    expect(aNumero("1.234,5")).toBe(1234.5);
    expect(aNumero("3.754,8 t")).toBe(3754.8);
    expect(aNumero("13,9 %")).toBe(13.9);
    expect(aNumero("109")).toBe(109);
    expect(aNumero("−122,2 %")).toBe(-122.2); // signo menos tipográfico
  });
  it("deja como texto los pesos, las fracciones y los nombres", () => {
    expect(aNumero("$ 561,7 M")).toBeNull();
    expect(aNumero("19 / 30")).toBeNull();
    expect(aNumero("La Vega")).toBeNull();
    expect(aNumero("1921T")).toBeNull();
    expect(aNumero("—")).toBeNull();
    expect(aNumero("")).toBeNull();
  });
});

describe("nombreArchivo", () => {
  it("quita tildes y signos y agrega la fecha", () => {
    expect(nombreArchivo("Carbotrans las regalías del título 867T", "2026-11-30", "xlsx")).toBe(
      "carbotrans-las-regalias-del-titulo-867t-2026-11-30.xlsx",
    );
  });
});

describe("nombreHoja", () => {
  it("corta a 31 caracteres, quita signos prohibidos y no repite nombres", () => {
    const usados = new Set<string>();
    expect(nombreHoja("Regalías del título 867T en 2026 / resumen", usados)).toHaveLength(31);
    expect(nombreHoja("Margen: por mina", usados)).toBe("Margen  por mina");
    expect(nombreHoja("Margen: por mina", usados)).toBe("Margen  por mina (2)");
  });
});
