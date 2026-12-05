import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Cada acción que se puede llamar desde el navegador ("use server") debe pasar por conPermiso, que revisa la
// sesión y el rol. Esta prueba lee el código: si alguien agrega una acción y olvida el permiso, falla aquí.
const carpeta = join(process.cwd(), "src/server/acciones");
const archivos = readdirSync(carpeta).filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts"));

/** Cuerpo de cada función exportada: desde su firma hasta la siguiente función exportada (o el final). */
function acciones(codigo: string) {
  const partes = codigo.split(/^export async function /m).slice(1);
  return partes.map((p) => ({ nombre: p.slice(0, p.indexOf("(")), cuerpo: p }));
}

describe("acciones del servidor", () => {
  const conDirectiva = archivos.filter((f) => /^"use server";/.test(readFileSync(join(carpeta, f), "utf8")));

  it("hay archivos de acciones con la directiva use server", () => {
    expect(conDirectiva.length).toBeGreaterThanOrEqual(5);
  });

  for (const archivo of conDirectiva) {
    for (const { nombre, cuerpo } of acciones(readFileSync(join(carpeta, archivo), "utf8"))) {
      it(`${archivo}: ${nombre} revisa sesión y permiso con conPermiso`, () => {
        expect(cuerpo).toMatch(/\breturn conPermiso\(/);
      });
    }
  }

  it("comun.ts no se puede llamar desde el navegador", () => {
    expect(readFileSync(join(carpeta, "comun.ts"), "utf8")).not.toMatch(/^"use server";/m);
  });
});
