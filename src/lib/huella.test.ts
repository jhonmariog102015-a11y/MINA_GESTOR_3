import { describe, expect, it } from "vitest";
import { mensajeErrorHuella } from "./huella";

describe("mensajeErrorHuella", () => {
  it("explica la cancelación", () => {
    expect(mensajeErrorHuella({ name: "NotAllowedError" })).toMatch(/canceló/);
  });
  it("avisa que el aparato ya está activado", () => {
    expect(mensajeErrorHuella({ name: "InvalidStateError", code: "ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED" })).toMatch(/ya tiene/);
  });
  it("tiene un mensaje para lo desconocido", () => {
    expect(mensajeErrorHuella(new Error("x"))).toMatch(/contraseña/);
  });
});
