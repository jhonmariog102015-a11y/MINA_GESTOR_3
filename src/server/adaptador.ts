import { PrismaMariaDb } from "@prisma/adapter-mariadb";

/**
 * Adaptador de Prisma según DATABASE_URL:
 * - "file:..."   → error: SQLite ya no se usa (el esquema es MySQL).
 * - "mysql://..." o "mariadb://..." → MySQL/MariaDB (producción en Hostinger).
 * El esquema (prisma/schema.prisma) debe tener el mismo motor: vea scripts/preparar-mysql.mjs.
 */
export function crearAdaptador(url: string) {
  if (url.startsWith("file:")) {
    // Desde el 5 de diciembre de 2026 el esquema es MySQL en todas partes (un solo historial de migraciones).
    throw new Error("SQLite ya no se usa: ponga en DATABASE_URL la dirección de un MySQL local (vea .env.example y el README).");
  }
  if (url.startsWith("mysql://") || url.startsWith("mariadb://")) {
    // El conector de MariaDB lee la dirección con el prefijo "mariadb://"; funciona igual con MySQL 8 y 9.
    const conexion = new URL(url.replace(/^mysql:/, "mariadb:"));
    // MySQL 8+ usa por defecto caching_sha2_password: sin TLS, el conector necesita pedir la clave pública.
    if (!conexion.searchParams.has("allowPublicKeyRetrieval")) conexion.searchParams.set("allowPublicKeyRetrieval", "true");
    return new PrismaMariaDb(conexion.toString());
  }
  throw new Error("DATABASE_URL debe empezar por file:, mysql:// o mariadb:// (vea .env.example).");
}
