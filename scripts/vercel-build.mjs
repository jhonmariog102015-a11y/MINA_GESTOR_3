// Compilación para la PRUEBA en Vercel con una base MySQL gratuita (TiDB Cloud). Vercel lo corre solo
// (vercel.json → buildCommand). Pasos:
//
//  1. Cambia el esquema a MySQL (scripts/preparar-mysql.mjs). El cambio queda solo en la copia que compila
//     Vercel: el repositorio sigue en SQLite para el desarrollo.
//  2. Genera el cliente de Prisma para MySQL.
//  3. Solo en producción de Vercel: crea o actualiza las tablas (`prisma db push`). Si un cambio del esquema
//     fuera a borrar datos, Prisma se detiene, la compilación falla y la versión anterior sigue en línea.
//  4. Solo en producción y si existe DEMO_CLAVE: llena la base con los datos de ejemplo y las cuentas de
//     prueba, una sola vez (si la base ya tiene usuarios, no toca nada).
//  5. Compila la aplicación (next build).
//
// Variables (Vercel → Settings → Environment Variables): DATABASE_URL y DEMO_CLAVE. Ver README.

import { spawnSync } from "node:child_process";

function correr(comando, args) {
  console.log(`\n▶ ${comando} ${args.join(" ")}`);
  const r = spawnSync(comando, args, { stdio: "inherit", env: process.env });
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
// como producción.
const entorno = process.env.VERCEL_ENV ?? "production";

correr("node", ["scripts/preparar-mysql.mjs"]);
correr("npx", ["prisma", "generate"]);

if (entorno === "production") {
  correr("npx", ["prisma", "db", "push"]);
  if (process.env.DEMO_CLAVE) {
    correr("npx", ["tsx", "prisma/seed.ts", "--demo"]);
  } else {
    console.log("\nSin DEMO_CLAVE: no se cargan datos de ejemplo ni cuentas de prueba.");
  }
} else {
  console.log(`\nEntorno "${entorno}": no se cambia la base de datos.`);
}

correr("npx", ["next", "build"]);
