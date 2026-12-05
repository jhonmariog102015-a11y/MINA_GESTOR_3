// Respalda el salario de cada trabajador antes de pasar una base vieja al esquema actual.
//
//   node --env-file=.env scripts/respaldar-salarios.mjs          (usa DATABASE_URL)
//   node scripts/respaldar-salarios.mjs "mysql://usuario:clave@localhost:3306/base"
//   node scripts/respaldar-salarios.mjs "file:./prisma/dev.db"   (una base SQLite de antes del 5-dic-2026)
//
// La columna Trabajador.salario se quitó el 1 de diciembre de 2026 (ya no se guarda un costo mensual por
// trabajador). Una base creada antes de esa fecha todavía la tiene: este script la copia a
// respaldos/salarios-AAAA-MM-DD.csv (cédula; nombre; salario) para no perder el dato al migrar.
//
// Solo lee: no cambia nada en la base. La carpeta respaldos/ está en .gitignore porque trae datos
// personales; guarde el archivo en un lugar seguro y bórrelo del proyecto cuando ya no lo necesite.

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const url = process.argv[2] ?? process.env.DATABASE_URL;
if (!url) {
  console.error("Falta la dirección de la base: pásela como argumento o en DATABASE_URL.");
  process.exit(1);
}

/** Filas { cedula, nombre, salario }, o null si la base no tiene la columna salario. */
async function leerSalarios() {
  if (url.startsWith("file:")) {
    const { DatabaseSync } = await import("node:sqlite");
    const db = new DatabaseSync(url.slice("file:".length), { readOnly: true });
    try {
      const columnas = db.prepare(`PRAGMA table_info("Trabajador")`).all();
      if (!columnas.some((c) => c.name === "salario")) return null;
      return db.prepare(`SELECT cedula, nombre, salario FROM "Trabajador" ORDER BY nombre`).all();
    } finally {
      db.close();
    }
  }
  if (/^(mysql|mariadb):\/\//.test(url)) {
    const mariadb = await import("mariadb");
    const direccion = new URL(url.replace(/^mysql:/, "mariadb:"));
    if (!direccion.searchParams.has("allowPublicKeyRetrieval")) direccion.searchParams.set("allowPublicKeyRetrieval", "true");
    const conexion = await mariadb.createConnection(direccion.toString());
    try {
      const [{ n }] = await conexion.query(
        "SELECT COUNT(*) AS n FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'Trabajador' AND COLUMN_NAME = 'salario'",
      );
      if (Number(n) === 0) return null;
      return await conexion.query("SELECT cedula, nombre, salario FROM `Trabajador` ORDER BY nombre");
    } finally {
      await conexion.end();
    }
  }
  throw new Error("La dirección debe empezar por file:, mysql:// o mariadb://.");
}

const filas = await leerSalarios();
if (filas === null) {
  console.log("Esta base ya no tiene la columna salario: no hay nada que respaldar.");
  process.exit(0);
}

// Un texto que empiece por = + - @ se escribe con un apóstrofo delante, para que Excel no lo lea como fórmula.
const celda = (v) => {
  const texto = String(v ?? "");
  return `"${(/^[=+\-@]/.test(texto) ? `'${texto}` : texto).replaceAll('"', '""')}"`;
};
const csv = ["cedula;nombre;salario", ...filas.map((f) => [f.cedula, f.nombre, f.salario].map(celda).join(";"))].join("\r\n");
const carpeta = join(process.cwd(), "respaldos");
mkdirSync(carpeta, { recursive: true });
const archivo = join(carpeta, `salarios-${new Date().toISOString().slice(0, 10)}.csv`);
// BOM para que Excel abra bien las tildes.
const BOM = String.fromCharCode(0xfeff);
writeFileSync(archivo, `${BOM}${csv}\r\n`, "utf8");
console.log(`Listo: ${filas.length} trabajadores en ${archivo}`);
