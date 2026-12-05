-- CreateTable
CREATE TABLE "LlaveAcceso" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "credencialId" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "clavePublica" BLOB NOT NULL,
    "contador" INTEGER NOT NULL DEFAULT 0,
    "transportes" TEXT NOT NULL DEFAULT '',
    "nombre" TEXT NOT NULL,
    "creada" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ultimoUso" DATETIME,
    CONSTRAINT "LlaveAcceso_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "RetoAcceso" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "reto" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "usuarioId" TEXT,
    "expira" DATETIME NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "LlaveAcceso_credencialId_key" ON "LlaveAcceso"("credencialId");

-- CreateIndex
CREATE INDEX "LlaveAcceso_usuarioId_idx" ON "LlaveAcceso"("usuarioId");

-- CreateIndex
CREATE INDEX "RetoAcceso_expira_idx" ON "RetoAcceso"("expira");
