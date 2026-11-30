import "server-only";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "@/generated/prisma/client";

// Una sola instancia por proceso. En desarrollo se guarda en globalThis para que la recarga en caliente
// no abra una conexión nueva cada vez.
const global = globalThis as unknown as { prisma?: PrismaClient };

function crearCliente() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("Falta la variable DATABASE_URL (vea .env.example).");
  // Desarrollo con SQLite. En producción con MySQL se cambia por PrismaMariaDb (@prisma/adapter-mariadb).
  return new PrismaClient({ adapter: new PrismaBetterSqlite3({ url }) });
}

export const db = global.prisma ?? crearCliente();
if (process.env.NODE_ENV !== "production") global.prisma = db;
