-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Mina" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tituloId" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "estado" TEXT NOT NULL,
    "capacidadCocheTon" REAL NOT NULL,
    "precioTonelada" INTEGER NOT NULL,
    "categoriaMetano" TEXT,
    "tipoCarbon" TEXT NOT NULL DEFAULT 'TERMICO',
    "direccion" TEXT NOT NULL,
    "encargado" TEXT NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "creado" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Mina_tituloId_fkey" FOREIGN KEY ("tituloId") REFERENCES "Titulo" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_Mina" ("activo", "capacidadCocheTon", "categoriaMetano", "creado", "direccion", "encargado", "estado", "id", "nombre", "precioTonelada", "tituloId") SELECT "activo", "capacidadCocheTon", "categoriaMetano", "creado", "direccion", "encargado", "estado", "id", "nombre", "precioTonelada", "tituloId" FROM "Mina";
DROP TABLE "Mina";
ALTER TABLE "new_Mina" RENAME TO "Mina";
CREATE INDEX "Mina_tituloId_idx" ON "Mina"("tituloId");
CREATE TABLE "new_PrecioBaseRegalia" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "anio" INTEGER NOT NULL,
    "trimestre" INTEGER NOT NULL,
    "tipoCarbon" TEXT NOT NULL DEFAULT 'TERMICO',
    "precio" REAL,
    "fuente" TEXT NOT NULL,
    "confirmado" BOOLEAN NOT NULL DEFAULT false
);
INSERT INTO "new_PrecioBaseRegalia" ("anio", "confirmado", "fuente", "id", "precio", "trimestre") SELECT "anio", "confirmado", "fuente", "id", "precio", "trimestre" FROM "PrecioBaseRegalia";
DROP TABLE "PrecioBaseRegalia";
ALTER TABLE "new_PrecioBaseRegalia" RENAME TO "PrecioBaseRegalia";
CREATE UNIQUE INDEX "PrecioBaseRegalia_anio_trimestre_tipoCarbon_key" ON "PrecioBaseRegalia"("anio", "trimestre", "tipoCarbon");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
