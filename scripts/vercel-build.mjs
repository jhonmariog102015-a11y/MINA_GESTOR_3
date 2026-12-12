// Compilación para la PRUEBA en Vercel con una base MySQL gratuita (TiDB Cloud). Vercel lo corre solo
// (vercel.json → buildCommand). Pasos:
//
//  1. Cambia el esquema a MySQL (scripts/preparar-mysql.mjs). El cambio queda solo en la copia que compila
//     Vercel: el repositorio sigue en SQLite para el desarrollo.
//  2. Genera el cliente de Prisma para MySQL.
//  3. Solo en producción de Vercel: crea o actualiza las tablas. Compara la base con el esquema
//     (`prisma migrate diff`): si el cambio borra o transforma columnas o tablas, se detiene, la compilación
//     falla y la versión anterior sigue en línea. Lo demás (tablas, columnas e índices nuevos) se ejecuta tal
//     cual (`prisma db execute`).
//  4. Solo en producción y si existe DEMO_CLAVE: llena la base con los datos de ejemplo y las cuentas de
//     prueba, una sola vez. Si la base ya tiene usuarios, solo pone la clave de DEMO_CLAVE en las cuentas de
//     prueba (así se cambia la clave editando la variable y volviendo a desplegar).
//  5. Compila la aplicación (next build).
//
// Variables (Vercel → Settings → Environment Variables): DATABASE_URL y DEMO_CLAVE. Ver README.

import { spawnSync } from "node:child_process";

function correr(comando, args) {
  console.log(`\n▶ ${comando} ${args.join(" ")}`);
  const r = spawnSync(comando, args, { stdio: "inherit", env: process.env });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

/** Corre un comando y devuelve lo que escribió (sin mostrarlo). */
function leer(comando, args) {
  console.log(`\n▶ ${comando} ${args.join(" ")}`);
  const r = spawnSync(comando, args, { stdio: ["ignore", "pipe", "inherit"], env: process.env, encoding: "utf8" });
  if (r.status !== 0) process.exit(r.status ?? 1);
  return r.stdout;
}

// Sentencias de MySQL que pueden perder datos. Agregar un índice único a una columna nueva no está aquí:
// Prisma lo avisa como posible pérdida, pero solo falla (sin borrar nada) si hubiera valores repetidos.
const PELIGROSAS = /\bDROP\s+(TABLE|COLUMN)\b|\bMODIFY\b|\bCHANGE\s+(COLUMN\s+)?`|\bRENAME\b|\bTRUNCATE\b/i;

function actualizarTablas() {
  const sql = leer("npx", ["prisma", "migrate", "diff", "--from-config-datasource", "--to-schema", "prisma/schema.prisma", "--script"]);
  const sentencias = sql.split("\n").filter((l) => l.trim() && !l.trim().startsWith("--"));
  if (sentencias.length === 0) {
    console.log("La base ya está al día.");
    return;
  }
  const peligrosas = sentencias.filter((l) => PELIGROSAS.test(l));
  if (peligrosas.length > 0) {
    console.error(
      "\nEste cambio del esquema puede borrar o transformar datos de la base de la prueba, así que no se aplica:\n  " +
        peligrosas.join("\n  ") +
        "\nLa versión anterior de la página sigue en línea. Revise el cambio antes de publicarlo.",
    );
    process.exit(1);
  }
  console.log(sentencias.join("\n"));
  // Se ejecuta exactamente el SQL revisado arriba (no `db push`, que podría decidir otra cosa).
  console.log("\n▶ npx prisma db execute --stdin");
  const r = spawnSync("npx", ["prisma", "db", "execute", "--stdin"], { input: sql, stdio: ["pipe", "inherit", "inherit"], env: process.env });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

const url = process.env.DATABASE_URL ?? "";
if (!/^(mysql|mariadb):\/\//.test(url)) {
  console.error(
    "En Vercel, DATABASE_URL debe ser la dirección MySQL de TiDB Cloud (mysql://…?sslaccept=strict).\n" +
      "SQLite no sirve allí: Vercel borra los archivos en cada arranque.",
  );
  process.exit(1);
}

// VERCEL_ENV: production, preview o development. Sin la variable (una prueba en otro computador) se trata
// como producción. Las ramas claude/* no se publican (vercel.json → git.deploymentEnabled), y una vista
// previa de otra rama compila sin tocar la base.
const entorno = process.env.VERCEL_ENV || "production";

correr("node", ["scripts/preparar-mysql.mjs"]);
correr("npx", ["prisma", "generate"]);

if (entorno === "production") {
  actualizarTablas();
  if (process.env.DEMO_CLAVE) {
    correr("npx", ["tsx", "prisma/seed.ts", "--demo"]);
  } else {
    console.log("\nSin DEMO_CLAVE: no se cargan datos de ejemplo ni cuentas de prueba.");
  }
} else {
  console.log(`\nEntorno "${entorno}": no se cambia la base de datos.`);
}

correr("npx", ["next", "build"]);
