import { describe, expect, it } from "vitest";
import { ipDeCabeceras, proxiesDeConfianza } from "./ip-cliente";

describe("ipDeCabeceras", () => {
  it("toma la IP que agregó el proxy, no la que escribió el cliente al comienzo", () => {
    // El atacante manda "x-forwarded-for: 1.2.3.4" y el proxy agrega su IP real al final.
    expect(ipDeCabeceras("1.2.3.4, 200.10.20.30", null, 1)).toBe("200.10.20.30");
  });

  it("con dos proxies de confianza toma el penúltimo valor", () => {
    expect(ipDeCabeceras("9.9.9.9, 200.10.20.30, 10.0.0.2", null, 2)).toBe("200.10.20.30");
  });

  it("con un solo valor lo usa", () => {
    expect(ipDeCabeceras("200.10.20.30", null, 1)).toBe("200.10.20.30");
    expect(ipDeCabeceras("200.10.20.30", null, 3)).toBe("200.10.20.30");
  });

  it("sin x-forwarded-for usa x-real-ip, y si no hay ninguna, 'desconocida'", () => {
    expect(ipDeCabeceras(null, " 200.1.1.1 ", 1)).toBe("200.1.1.1");
    expect(ipDeCabeceras(" , ", null, 1)).toBe("desconocida");
  });
});

describe("proxiesDeConfianza", () => {
  it("usa 1 si la variable falta o no es válida", () => {
    expect(proxiesDeConfianza(undefined)).toBe(1);
    expect(proxiesDeConfianza("cero")).toBe(1);
    expect(proxiesDeConfianza("0")).toBe(1);
    expect(proxiesDeConfianza("2")).toBe(2);
  });
});
