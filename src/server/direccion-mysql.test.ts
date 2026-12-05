import { describe, expect, it } from "vitest";
import { direccionMariaDb } from "./direccion-mysql";

describe("direccionMariaDb", () => {
  it("cambia mysql:// por mariadb:// y pide la clave pública", () => {
    const d = new URL(direccionMariaDb("mysql://root:clave@127.0.0.1:3306/mina_gestor"));
    expect(d.protocol).toBe("mariadb:");
    expect(d.searchParams.get("allowPublicKeyRetrieval")).toBe("true");
    expect(d.searchParams.has("ssl")).toBe(false);
  });

  it("traduce sslaccept=strict (TiDB Cloud) a ssl=true", () => {
    const d = new URL(
      direccionMariaDb("mysql://abc.root:clave@gateway01.us-east-1.prod.aws.tidbcloud.com:4000/test?sslaccept=strict"),
    );
    expect(d.searchParams.get("ssl")).toBe("true");
    expect(d.searchParams.has("sslaccept")).toBe(false);
    expect(d.port).toBe("4000");
    expect(d.username).toBe("abc.root");
  });

  it("no acepta certificados inválidos", () => {
    expect(() => direccionMariaDb("mysql://u:c@h:3306/db?sslaccept=accept_invalid_certs")).toThrow(/sslaccept/);
  });

  it("conserva contraseñas con caracteres especiales", () => {
    const d = new URL(direccionMariaDb("mysql://u:a%40b%23c@h:3306/db"));
    expect(decodeURIComponent(d.password)).toBe("a@b#c");
  });
});
