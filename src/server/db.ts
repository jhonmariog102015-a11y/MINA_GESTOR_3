import "server-only";
import { PrismaClient } from "@/generated/prisma/client";
import { crearAdaptador } from "./adaptador";

// Una sola instancia por proceso. En desarrollo se guarda en globalThis para que la recarga en caliente
// no abra una conexión nueva cada vez.
const global = globalThis as unknown as { prisma?: PrismaClient };

function crearCliente() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("Falta la variable DATABASE_URL (vea .env.example).");
  // SQLite en desarrollo, MySQL en producción: el adaptador se elige por la dirección.
  return new PrismaClient({ adapter: crearAdaptador(url) });
}

export const db = global.prisma ?? crearCliente();
if (process.env.NODE_ENV !== "production") global.prisma = db;
