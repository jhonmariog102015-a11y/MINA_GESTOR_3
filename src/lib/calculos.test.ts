import { describe, expect, it } from "vitest";
import {
  avanceMeta,
  calcularMargen,
  conteoPorEstado,
  diaHabilAnterior,
  metaMensualEquivalente,
  minasSinRegistro,
  nominaActiva,
  personalEfectivo,
  rendimientoPorHombre,
  serieDiaria,
  situacionPlazo,
  toneladas,
  totalesDespacho,
  totalesProduccion,
  trimestreDeMes,
  valorRegalia,
  manoDeObraPorTonelada,
  sumarMargenes,
} from "./calculos";
import { describirCambios } from "./revisiones";
import { TASA_REGALIA_CARBON } from "./regalias";
import type { Despacho, EstadoTrabajador, ProduccionTurno, Trabajador } from "./types";

// ── Datos de prueba ───────────────────────────────────────────────────

let n = 0;
function turno(fecha: string, cochesCarbon: number, cochesPena = 0, capacidadCocheTon = 2.5, minaId = "m1"): ProduccionTurno {
  return {
    id: `p${++n}`, minaId, fecha, turno: 1, cochesCarbon, cochesPena, capacidadCocheTon,
    registradoPor: "prueba", observaciones: null, revision: 1, historial: [],
  };
}

function despacho(toneladas: number, cenizasPct: number, viajes = 1): Despacho {
  return { id: `d${++n}`, minaId: "m1", fecha: "2026-11-10", viajes, toneladas, cenizasPct, destino: "Planta", placa: null, revision: 1, historial: [] };
}

function trabajador(estado: EstadoTrabajador): Trabajador {
  return { id: `t${++n}`, minaId: "m1", cedula: "12345", nombre: "Prueba", estado, fechaIngreso: "2026-01-01", observaciones: null };
}

// ── Producción ────────────────────────────────────────────────────────

describe("toneladas", () => {
  it("toneladas = coches × capacidad del coche", () => {
    expect(toneladas(3, 2.5)).toBe(7.5);
    expect(toneladas(0, 2.5)).toBe(0);
  });
});

describe("totalesProduccion", () => {
  it("suma coches y toneladas y cuenta días distintos", () => {
    const t = totalesProduccion([turno("2026-11-02", 10, 4), turno("2026-11-02", 6, 0), turno("2026-11-03", 8, 2)]);
    expect(t).toEqual({ cochesCarbon: 24, cochesPena: 6, tonCarbon: 60, tonPena: 15, dias: 2 });
  });

  it("usa la capacidad guardada en cada registro, no la actual de la mina", () => {
    // La mina cambió el coche de 2,5 t a 3 t: cada día se calcula con el coche que tenía.
    const t = totalesProduccion([turno("2026-11-02", 10, 0, 2.5), turno("2026-11-03", 10, 0, 3)]);
    expect(t.tonCarbon).toBe(55);
  });

  it("sin registros todo es cero", () => {
    expect(totalesProduccion([])).toEqual({ cochesCarbon: 0, cochesPena: 0, tonCarbon: 0, tonPena: 0, dias: 0 });
  });
});

describe("serieDiaria", () => {
  it("agrupa los turnos por día y los ordena por fecha", () => {
    const s = serieDiaria([turno("2026-11-03", 4), turno("2026-11-02", 2), turno("2026-11-03", 6)]);
    expect(s.map((p) => [p.fecha, p.tonCarbon])).toEqual([
      ["2026-11-02", 5],
      ["2026-11-03", 25],
    ]);
  });
});

// ── Despachos ─────────────────────────────────────────────────────────

describe("totalesDespacho", () => {
  it("las cenizas son un promedio ponderado por toneladas", () => {
    // 30 t al 10 % y 10 t al 20 % → (300 + 200) / 40 = 12,5 %
    const t = totalesDespacho([despacho(30, 10, 2), despacho(10, 20, 1)]);
    expect(t.viajes).toBe(3);
    expect(t.toneladas).toBe(40);
    expect(t.cenizasPct).toBeCloseTo(12.5);
  });

  it("sin despachos las cenizas quedan vacías (no 0 %)", () => {
    expect(totalesDespacho([]).cenizasPct).toBeNull();
  });
});

// ── Personal y rendimiento ────────────────────────────────────────────

describe("personal", () => {
  const gente = [
    trabajador("BAJO_TIERRA"), trabajador("BAJO_TIERRA"), trabajador("SUPERFICIE"),
    trabajador("INCAPACITADO"), trabajador("RETIRADO"),
  ];

  it("personal efectivo = solo bajo tierra", () => {
    expect(personalEfectivo(gente)).toBe(2);
  });

  it("nómina activa = todos menos los retirados", () => {
    expect(nominaActiva(gente)).toBe(4);
  });

  it("cuenta por estado", () => {
    expect(conteoPorEstado(gente)).toEqual({ BAJO_TIERRA: 2, SUPERFICIE: 1, INCAPACITADO: 1, REUBICADO: 0, RETIRADO: 1 });
  });
});

describe("rendimientoPorHombre", () => {
  it("toneladas de carbón ÷ personal efectivo ÷ días trabajados", () => {
    // 600 t en 10 días con 20 personas → 3 t por persona al día
    expect(rendimientoPorHombre(600, 20, 10)).toBe(3);
  });

  it("sin personal o sin días no hay rendimiento (no divide por cero)", () => {
    expect(rendimientoPorHombre(100, 0, 5)).toBeNull();
    expect(rendimientoPorHombre(100, 10, 0)).toBeNull();
  });
});

// ── Metas ─────────────────────────────────────────────────────────────

describe("avanceMeta", () => {
  it("meta mensual: acumulado del mes y proyección al cierre", () => {
    // Hasta el 10 de noviembre: 10 días × 10 coches × 2,5 t = 250 t → al cierre (30 días) 750 t.
    const registros = Array.from({ length: 10 }, (_, i) => turno(`2026-11-${String(i + 1).padStart(2, "0")}`, 10));
    const a = avanceMeta({ minaId: "m1", periodo: "MENSUAL", toneladas: 1000 }, registros, "2026-11-10");
    expect(a.logrado).toBe(250);
    expect(a.avance).toBe(0.25);
    expect(a.proyeccion).toBe(750);
    expect(a.atrasada).toBe(true);
  });

  it("meta mensual alcanzable no se marca atrasada", () => {
    const registros = [turno("2026-11-01", 100)]; // 250 t el primer día
    const a = avanceMeta({ minaId: "m1", periodo: "MENSUAL", toneladas: 1000 }, registros, "2026-11-01");
    expect(a.proyeccion).toBe(7500);
    expect(a.atrasada).toBe(false);
  });

  it("meta quincenal de la segunda quincena cierra a fin de mes", () => {
    const a = avanceMeta({ minaId: "m1", periodo: "QUINCENAL", toneladas: 500 }, [turno("2026-11-16", 20)], "2026-11-20");
    expect(a.rango).toEqual({ desde: "2026-11-16", hasta: "2026-11-20" });
    // 50 t en 5 días → 15 días (16 al 30) → 150 t
    expect(a.proyeccion).toBe(150);
  });

  it("meta quincenal de la primera quincena cierra el 15", () => {
    const a = avanceMeta({ minaId: "m1", periodo: "QUINCENAL", toneladas: 500 }, [turno("2026-11-01", 20)], "2026-11-05");
    // 50 t en 5 días → 15 días → 150 t
    expect(a.proyeccion).toBe(150);
  });

  it("meta diaria compara el promedio diario del mes", () => {
    const registros = [turno("2026-11-02", 40), turno("2026-11-03", 20)]; // 100 t y 50 t → promedio 75 t
    const a = avanceMeta({ minaId: "m1", periodo: "DIARIA", toneladas: 100 }, registros, "2026-11-03");
    expect(a.logrado).toBe(75);
    expect(a.avance).toBe(0.75);
    expect(a.proyeccion).toBeNull();
  });

  it("ignora los registros de otras minas y de otros meses", () => {
    const registros = [turno("2026-11-02", 10), turno("2026-11-02", 99, 0, 2.5, "otra"), turno("2026-10-31", 99)];
    const a = avanceMeta({ minaId: "m1", periodo: "MENSUAL", toneladas: 1000 }, registros, "2026-11-02");
    expect(a.logrado).toBe(25);
  });
});

describe("metaMensualEquivalente", () => {
  it("lleva quincenal y diaria a su equivalente del mes", () => {
    expect(metaMensualEquivalente({ minaId: "m1", periodo: "MENSUAL", toneladas: 2000 }, 2026, 11)).toBe(2000);
    expect(metaMensualEquivalente({ minaId: "m1", periodo: "QUINCENAL", toneladas: 1000 }, 2026, 11)).toBe(2000);
    // Diaria × días hábiles (noviembre 2026 tiene 25 días sin domingos)
    expect(metaMensualEquivalente({ minaId: "m1", periodo: "DIARIA", toneladas: 80 }, 2026, 11)).toBe(2000);
  });
});

// ── Margen ────────────────────────────────────────────────────────────

describe("calcularMargen", () => {
  it("margen = ingresos − nómina + ajustes", () => {
    const m = calcularMargen({
      toneladasDespachadas: 1000,
      precioTonelada: 300_000,
      nomina: 60_000_000,
      ajustes: [{ valor: -20_000_000 }, { valor: 5_000_000 }],
    });
    expect(m.ingresos).toBe(300_000_000);
    expect(m.ajustes).toBe(-15_000_000);
    expect(m.margen).toBe(225_000_000);
    expect(m.margenPct).toBe(75);
  });

  it("sin nómina cargada no se calcula el margen", () => {
    const m = calcularMargen({ toneladasDespachadas: 1000, precioTonelada: 300_000, nomina: null, ajustes: [] });
    expect(m.margen).toBeNull();
    expect(m.margenPct).toBeNull();
  });

  it("sin ingresos el porcentaje queda vacío (no divide por cero)", () => {
    const m = calcularMargen({ toneladasDespachadas: 0, precioTonelada: 300_000, nomina: 10_000_000, ajustes: [] });
    expect(m.margen).toBe(-10_000_000);
    expect(m.margenPct).toBeNull();
  });
});

// ── Regalías ──────────────────────────────────────────────────────────

describe("regalías", () => {
  it("la tasa del carbón para minas pequeñas es 5 %", () => {
    expect(TASA_REGALIA_CARBON).toBe(0.05);
  });

  it("valor = toneladas × precio base UPME × 5 %", () => {
    // 1.000 t × $ 220.000 × 5 % = $ 11.000.000
    expect(valorRegalia(1000, 220_000, TASA_REGALIA_CARBON)).toBeCloseTo(11_000_000);
  });

  it("sin precio base del trimestre no hay valor", () => {
    expect(valorRegalia(1000, null, TASA_REGALIA_CARBON)).toBeNull();
  });

  it("cada mes cae en su trimestre", () => {
    expect([1, 3, 4, 6, 7, 9, 10, 12].map(trimestreDeMes)).toEqual([1, 1, 2, 2, 3, 3, 4, 4]);
  });
});

// ── Registro pendiente ────────────────────────────────────────────────

describe("manoDeObraPorTonelada", () => {
  it("divide la nómina del mes entre las toneladas de carbón producidas", () => {
    expect(manoDeObraPorTonelada(90_000_000, 1500)).toBe(60_000);
  });
  it("sin nómina o sin producción no hay costo por tonelada", () => {
    expect(manoDeObraPorTonelada(null, 1500)).toBeNull();
    expect(manoDeObraPorTonelada(90_000_000, 0)).toBeNull();
  });
});

describe("minasSinRegistro", () => {
  const minas = [
    { id: "a", estado: "ACTIVA" as const },
    { id: "b", estado: "ACTIVA" as const },
    { id: "m", estado: "MANTENIMIENTO" as const },
    { id: "c", estado: "CIERRE" as const },
    { id: "x", estado: "ABANDONO" as const },
  ];
  it("lista las minas activas sin ningún turno ese día", () => {
    const prod = [turno("2026-11-30", 5, 0, 2.5, "a"), turno("2026-11-29", 5, 0, 2.5, "b")];
    expect(minasSinRegistro(minas, prod, "2026-11-30").map((m) => m.id)).toEqual(["b"]);
  });
  it("no exige registro a minas en mantenimiento, cierre ni abandono", () => {
    expect(minasSinRegistro(minas, [], "2026-11-30").map((m) => m.id)).toEqual(["a", "b"]);
  });
});

describe("diaHabilAnterior", () => {
  it("es ayer entre semana", () => {
    expect(diaHabilAnterior("2026-11-26")).toBe("2026-11-25"); // jueves → miércoles
  });
  it("el lunes mira el sábado (el domingo no se registra)", () => {
    expect(diaHabilAnterior("2026-11-30")).toBe("2026-11-28"); // lunes → sábado
  });
});

// ── Requerimientos de la ANM ──────────────────────────────────────────

describe("situacionPlazo", () => {
  const hoy = "2026-11-29";
  it("vencido si la fecha ya pasó", () => {
    expect(situacionPlazo({ vence: "2026-11-28", estado: "PENDIENTE" }, hoy)).toBe("VENCIDO");
  });
  it("por vencer si vence hoy o en los próximos 15 días", () => {
    expect(situacionPlazo({ vence: "2026-11-29", estado: "PENDIENTE" }, hoy)).toBe("POR_VENCER");
    expect(situacionPlazo({ vence: "2026-12-14", estado: "EN_CURSO" }, hoy)).toBe("POR_VENCER");
  });
  it("al día si faltan más de 15 días", () => {
    expect(situacionPlazo({ vence: "2026-12-15", estado: "PENDIENTE" }, hoy)).toBe("AL_DIA");
  });
  it("cumplido queda cerrado aunque la fecha haya pasado", () => {
    expect(situacionPlazo({ vence: "2026-01-01", estado: "CUMPLIDO" }, hoy)).toBe("CERRADO");
  });
  it("sin fecha límite o por verificar no tiene plazo", () => {
    expect(situacionPlazo({ estado: "PENDIENTE" }, hoy)).toBe("SIN_PLAZO");
    expect(situacionPlazo({ vence: "2026-11-01", estado: "POR_VERIFICAR" }, hoy)).toBe("SIN_PLAZO");
  });
});

// ── Revisiones ────────────────────────────────────────────────────────

describe("describirCambios", () => {
  it("describe solo los campos que cambiaron", () => {
    const d = describirCambios(
      { cochesCarbon: 8, cochesPena: 2 },
      { cochesCarbon: 10, cochesPena: 2 },
      { cochesCarbon: "Coches de carbón", cochesPena: "Coches de peña" },
    );
    expect(d).toBe("Coches de carbón: 8 → 10");
  });
  it("sin cambios devuelve vacío (la corrección se rechaza)", () => {
    expect(describirCambios({ viajes: 3 }, { viajes: 3 }, { viajes: "Viajes" })).toBe("");
  });
});

describe("sumarMargenes", () => {
  const conNomina = calcularMargen({ toneladasDespachadas: 100, precioTonelada: 200_000, nomina: 15_000_000, ajustes: [{ valor: -1_000_000 }] });
  const sinNomina = calcularMargen({ toneladasDespachadas: 300, precioTonelada: 200_000, nomina: null, ajustes: [{ valor: 500_000 }] });

  it("no infla el margen con los ingresos de las minas sin nómina", () => {
    const t = sumarMargenes([conNomina, sinNomina]);
    expect(t.ingresos).toBe(80_000_000);
    expect(t.ingresosConNomina).toBe(20_000_000);
    expect(t.margen).toBe(20_000_000 - 15_000_000 - 1_000_000);
    expect(t.margenPct).toBeCloseTo(20);
    expect(t.ajustes).toBe(-1_000_000);
    expect(t.sinNomina).toBe(1);
  });

  it("sin ninguna nómina no hay margen", () => {
    const t = sumarMargenes([sinNomina]);
    expect(t.margen).toBeNull();
    expect(t.nomina).toBeNull();
  });
});
