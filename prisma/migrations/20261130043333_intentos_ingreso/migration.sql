-- CreateTable
CREATE TABLE "IntentoIngreso" (
    "clave" TEXT NOT NULL PRIMARY KEY,
    "fallos" INTEGER NOT NULL DEFAULT 0,
    "bloqueadoHasta" DATETIME,
    "actualizado" DATETIME NOT NULL
);
