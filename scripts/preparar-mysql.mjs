// Revisa que el esquema de Prisma esté listo para MySQL.
//
//   node scripts/preparar-mysql.mjs
//
// Desde el 5 de diciembre de 2026 prisma/schema.prisma ya es MySQL y las migraciones de prisma/migrations
// son de MySQL (un solo historial para desarrollo, Vercel con TiDB y Hostinger), así que normalmente este
// script no cambia nada. Se conserva porque la compilación de la prueba en Vercel lo llama, y como
// protección: si alguien vuelve a poner provider = "sqlite" o quita un tipo de texto largo, lo corrige.
//
// Lo que asegura en prisma/schema.prisma:
//  1. provider = "mysql".
//  2. Un tipo de MySQL que admita los textos largos. Sin esto, MySQL guarda cada texto como
//     VARCHAR(191) y falla al guardar, por ejemplo, el logo (hasta 700 KB), una observación de 500 letras
//     o la descripción de un requerimiento de la ANM (hasta 1.000).
//
// Se puede correr varias veces: lo que ya está cambiado no se toca.

import { readFileSync, writeFileSync } from "node:fs";

const RUTA = new URL("../prisma/schema.prisma", import.meta.url);

/** [modelo, campo, tipo de MySQL] para los textos que pueden pasar de 191 caracteres. */
const TEXTOS_LARGOS = [
  ["Empresa", "logoUrl", "MediumText"], // imagen en base64, hasta 700 KB
  ["Empresa", "portadaUrl", "MediumText"],
  ["Empresa", "domicilio", "Text"],
  ["Mina", "direccion", "Text"],
  ["ProduccionTurno", "observaciones", "Text"],
  ["Regalia", "soporte", "Text"],
  ["NominaMes", "archivo", "Text"],
  ["CambioRegistro", "descripcion", "Text"], // cambios + motivo de la corrección
  ["RequerimientoANM", "acto", "Text"],
  ["RequerimientoANM", "descripcion", "Text"],
  ["RequerimientoANM", "norma", "Text"],
  ["RequerimientoANM", "fuente", "Text"],
  ["PrecioBaseRegalia", "fuente", "Text"],
  ["Actividad", "detalle", "Text"],
  ["SoporteRegalia", "nombre", "Text"],
  ["Trabajador", "observaciones", "Text"],
  ["NovedadTurno", "descripcion", "Text"],
];

let esquema = readFileSync(RUTA, "utf8").replace(/^﻿/, "");
const cambios = [];

if (/provider\s*=\s*"sqlite"/.test(esquema)) {
  esquema = esquema.replace(/provider\s*=\s*"sqlite"/, 'provider = "mysql"');
  cambios.push('provider = "mysql"');
}

for (const [modelo, campo, tipo] of TEXTOS_LARGOS) {
  const bloque = new RegExp(`(model ${modelo} \\{[\\s\\S]*?\\n\\})`);
  const m = esquema.match(bloque);
  if (!m) throw new Error(`No se encontró el modelo ${modelo} en el esquema.`);
  // [^\r\n]: en Windows las líneas terminan en \r\n y la anotación debe quedar antes del \r.
  const linea = new RegExp(`(\\n[ \\t]+${campo}[ \\t]+String\\??)([^\\r\\n]*)`);
  const l = m[1].match(linea);
  if (!l) throw new Error(`No se encontró el campo ${modelo}.${campo} (¿cambió de nombre?).`);
  if (l[2].includes("@db.")) continue;
  const nuevoBloque = m[1].replace(linea, `$1$2 @db.${tipo}`);
  esquema = esquema.replace(m[1], nuevoBloque);
  cambios.push(`${modelo}.${campo} @db.${tipo}`);
}

writeFileSync(RUTA, esquema, "utf8");
console.log(cambios.length ? `Esquema listo para MySQL:\n  ${cambios.join("\n  ")}` : "El esquema ya estaba listo para MySQL.");
if (cambios.length) console.log("\nSi el esquema cambió, cree la migración con  npm run db:migrate  contra un MySQL de pruebas.");
