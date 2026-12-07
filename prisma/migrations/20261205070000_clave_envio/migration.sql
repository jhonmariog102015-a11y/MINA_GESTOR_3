-- AlterTable
ALTER TABLE "Despacho" ADD COLUMN "claveEnvio" TEXT;

-- AlterTable
ALTER TABLE "NovedadTurno" ADD COLUMN "claveEnvio" TEXT;

-- AlterTable
ALTER TABLE "ProduccionTurno" ADD COLUMN "claveEnvio" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Despacho_claveEnvio_key" ON "Despacho"("claveEnvio");

-- CreateIndex
CREATE UNIQUE INDEX "NovedadTurno_claveEnvio_key" ON "NovedadTurno"("claveEnvio");

-- CreateIndex
CREATE UNIQUE INDEX "ProduccionTurno_claveEnvio_key" ON "ProduccionTurno"("claveEnvio");

