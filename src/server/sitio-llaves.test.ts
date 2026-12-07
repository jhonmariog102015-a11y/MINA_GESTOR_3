import { describe, expect, it } from "vitest";
import { nombreAparato, sitioDe } from "./sitio-llaves";

describe("sitioDe", () => {
  it("usa ORIGEN_PUBLICO cuando existe", () => {
    expect(sitioDe({ fijo: "https://gestor.carbotrans.com/", host: "otro.com" })).toEqual({
      origen: "https://gestor.carbotrans.com",
      rpID: "gestor.carbotrans.com",
    });
  });

  it("toma la dirección del proxy (Vercel)", () => {
    expect(sitioDe({ host: "interno:3000", hostReenviado: "mina-gestor.vercel.app", protoReenviado: "https" })).toEqual({
      origen: "https://mina-gestor.vercel.app",
      rpID: "mina-gestor.vercel.app",
    });
  });

  it("en este computador acepta http y conserva el puerto en el origen", () => {
    expect(sitioDe({ host: "localhost:3000" })).toEqual({ origen: "http://localhost:3000", rpID: "localhost" });
  });

  it("sin proxy y fuera de este computador supone HTTPS", () => {
    expect(sitioDe({ host: "gestor.carbotrans.com" }).origen).toBe("https://gestor.carbotrans.com");
  });

  it("rechaza http fuera de este computador", () => {
    expect(() => sitioDe({ host: "gestor.carbotrans.com", protoReenviado: "http" })).toThrow(/HTTPS/);
  });

  it("rechaza una petición sin Host", () => {
    expect(() => sitioDe({})).toThrow(/Host/);
  });
});

describe("nombreAparato", () => {
  it("reconoce los aparatos comunes", () => {
    expect(nombreAparato("Mozilla/5.0 (Linux; Android 14; SM-A145M) AppleWebKit/537.36 Chrome/131 Mobile Safari/537.36")).toBe("Celular Android");
    expect(nombreAparato("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X)")).toBe("iPhone");
    expect(nombreAparato("Mozilla/5.0 (Windows NT 10.0; Win64; x64)")).toBe("Computador Windows");
    expect(nombreAparato(undefined)).toBe("Aparato");
  });
});
