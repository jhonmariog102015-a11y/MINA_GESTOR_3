-- CreateTable
CREATE TABLE "SoporteRegalia" (
    "regaliaId" TEXT NOT NULL PRIMARY KEY,
    "nombre" TEXT NOT NULL,
    "tamano" INTEGER NOT NULL,
    "datos" BLOB NOT NULL,
    "subidoPor" TEXT NOT NULL,
    "fecha" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SoporteRegalia_regaliaId_fkey" FOREIGN KEY ("regaliaId") REFERENCES "Regalia" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
