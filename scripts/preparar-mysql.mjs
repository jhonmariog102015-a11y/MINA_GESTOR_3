// Prepara el esquema de Prisma para MySQL (producción en Hostinger).
//
//   node scripts/preparar-mysql.mjs
//
// Hace dos cambios en prisma/schema.prisma:
//  1. provider = "sqlite" → provider = "mysql".
//  2. Da a los textos largos un tipo de MySQL que los admita. Sin esto, MySQL guarda cada texto como
//     VARCHAR(191) y falla al guardar, por ejemplo, el logo (hasta 700 KB), una observación de 500 letras
//     o la descripción de un requerimiento de la ANM (hasta 1.000).
//
// Se puede correr varias veces: lo que ya está cambiado no se toca.
// Después: borrar prisma/migrations (son de SQLite) y crear las de MySQL con `npx prisma migrate dev --name inicial`.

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
  ["LlaveAcceso", "credencialId", "VarChar(512)"], // identificador de la llave de acceso, hasta 1.023 bytes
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
console.log("\nSiguiente paso: borrar prisma/migrations y correr  npx prisma migrate dev --name inicial");
