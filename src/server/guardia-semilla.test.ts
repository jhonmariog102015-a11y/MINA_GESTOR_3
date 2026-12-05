import { describe, expect, it } from "vitest";
import { baseMysqlLocal, exigirBaseDePrueba, motivoPorDireccion, motivoPorUsuarios } from "./guardia-semilla";

describe("baseMysqlLocal", () => {
  it("devuelve el nombre de la base de un MySQL en este PC", () => {
    expect(baseMysqlLocal("mysql://root@127.0.0.1:3306/mina_gestor")).toBe("mina_gestor");
    expect(baseMysqlLocal("mariadb://u:clave@localhost/u123_mina")).toBe("u123_mina");
  });

  it("no aplica a SQLite ni a un MySQL en otro servidor", () => {
    expect(baseMysqlLocal("file:./prisma/dev.db")).toBeNull();
    expect(baseMysqlLocal("mysql://u:c@db.ejemplo.com:3306/base")).toBeNull();
  });
});

describe("motivoPorDireccion", () => {
  it("deja pasar SQLite sin pedir nada", () => {
    expect(motivoPorDireccion("file:./prisma/dev.db", undefined)).toBeNull();
  });

  it("frena un MySQL en localhost si SEMILLA_BASE no trae el nombre exacto de la base", () => {
    // Así queda una base de Hostinger: MySQL en localhost con el usuario del hosting.
    expect(motivoPorDireccion("mysql://u123:clave@localhost:3306/u123_minagestor", undefined)).toContain("SEMILLA_BASE=u123_minagestor");
    expect(motivoPorDireccion("mysql://root@127.0.0.1:3306/mina_gestor", "otra_base")).not.toBeNull();
  });

  it("deja pasar un MySQL local cuando SEMILLA_BASE coincide", () => {
    expect(motivoPorDireccion("mysql://root@127.0.0.1:3306/mina_gestor", "mina_gestor")).toBeNull();
  });

  it("frena una dirección de MySQL sin nombre de base", () => {
    expect(motivoPorDireccion("mysql://root@localhost:3306/", "")).not.toBeNull();
  });
});

describe("motivoPorUsuarios", () => {
  it("acepta una base vacía o solo con cuentas de prueba", () => {
    expect(motivoPorUsuarios([])).toBeNull();
    expect(motivoPorUsuarios(["gerencia@carbotrans.test", "LaVega@Carbotrans.TEST"])).toBeNull();
  });

  it("frena si hay un usuario real", () => {
    expect(motivoPorUsuarios(["jefe@carbotrans.com.co"])).toContain("jefe@carbotrans.com.co");
  });
});

describe("exigirBaseDePrueba", () => {
  const base = (correos: string[]) => ({ usuario: { findMany: async () => correos.map((email) => ({ email })) } });

  it("no deja correr la semilla sobre una base con usuarios reales, aunque la dirección sea local", async () => {
    await expect(exigirBaseDePrueba(base(["admin@empresa.co"]), "file:./prisma/dev.db")).rejects.toThrow("usuarios reales");
  });

  it("no deja correr la semilla en un MySQL de localhost sin SEMILLA_BASE", async () => {
    await expect(exigirBaseDePrueba(base([]), "mysql://u:c@localhost:3306/produccion", undefined)).rejects.toThrow("SEMILLA_BASE");
  });

  it("deja correr la semilla en la base de desarrollo", async () => {
    await expect(exigirBaseDePrueba(base([]), "file:./prisma/dev.db")).resolves.toBeUndefined();
  });
});
