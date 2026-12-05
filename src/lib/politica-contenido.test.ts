import { describe, expect, it } from "vitest";
import { nuevoNonce, politicaContenido } from "./politica-contenido";

describe("politicaContenido", () => {
  it("en producción solo deja correr scripts con el nonce, sin 'unsafe-inline' ni 'unsafe-eval'", () => {
    const csp = politicaContenido("abc123", false);
    const scripts = csp.split("; ").find((d) => d.startsWith("script-src"));
    expect(scripts).toBe("script-src 'self' 'nonce-abc123' 'strict-dynamic'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("upgrade-insecure-requests");
  });

  it("en desarrollo agrega 'unsafe-eval' y no obliga HTTPS", () => {
    const csp = politicaContenido("abc123", true);
    expect(csp).toContain("'unsafe-eval'");
    expect(csp).not.toContain("upgrade-insecure-requests");
  });
});

describe("nuevoNonce", () => {
  it("cambia en cada llamada y no trae caracteres que rompan la cabecera", () => {
    const a = nuevoNonce();
    expect(a).not.toBe(nuevoNonce());
    expect(a).toMatch(/^[A-Za-z0-9+/]+=*$/);
    expect(atob(a)).toHaveLength(16);
  });
});
