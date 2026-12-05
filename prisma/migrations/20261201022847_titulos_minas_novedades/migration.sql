/*
  Warnings:

  - You are about to drop the column `salario` on the `Trabajador` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "Despacho" ADD COLUMN "placa" TEXT;

-- AlterTable
ALTER TABLE "Titulo" ADD COLUMN "modalidad" TEXT;

-- CreateTable
CREATE TABLE "NovedadTurno" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "minaId" TEXT NOT NULL,
    "fecha" TEXT NOT NULL,
    "turno" INTEGER NOT NULL,
    "tipo" TEXT NOT NULL,
    "descripcion" TEXT NOT NULL,
    "registradoPor" TEXT NOT NULL,
    "creado" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "NovedadTurno_minaId_fkey" FOREIGN KEY ("minaId") REFERENCES "Mina" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Trabajador" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "minaId" TEXT NOT NULL,
    "cedula" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "estado" TEXT NOT NULL,
    "fechaIngreso" TEXT NOT NULL,
    "observaciones" TEXT,
    "actualizado" DATETIME NOT NULL,
    CONSTRAINT "Trabajador_minaId_fkey" FOREIGN KEY ("minaId") REFERENCES "Mina" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_Trabajador" ("actualizado", "cedula", "estado", "fechaIngreso", "id", "minaId", "nombre") SELECT "actualizado", "cedula", "estado", "fechaIngreso", "id", "minaId", "nombre" FROM "Trabajador";
DROP TABLE "Trabajador";
ALTER TABLE "new_Trabajador" RENAME TO "Trabajador";
CREATE UNIQUE INDEX "Trabajador_cedula_key" ON "Trabajador"("cedula");
CREATE INDEX "Trabajador_minaId_estado_idx" ON "Trabajador"("minaId", "estado");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "NovedadTurno_minaId_fecha_idx" ON "NovedadTurno"("minaId", "fecha");

-- CreateIndex
CREATE INDEX "NovedadTurno_fecha_idx" ON "NovedadTurno"("fecha");

-- Estados de mina nuevos: Activa, Mantenimiento, Cierre y Abandono.
-- Proyecto pasa a Activa (registraba producción); Suspendida y Depósito pasan a Mantenimiento (sin producción).
UPDATE "Mina" SET "estado" = 'ACTIVA' WHERE "estado" = 'PROYECTO';
UPDATE "Mina" SET "estado" = 'MANTENIMIENTO' WHERE "estado" IN ('SUSPENDIDA', 'DEPOSITO');
