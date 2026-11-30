-- CreateTable
CREATE TABLE "Empresa" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT DEFAULT 1,
    "razonSocial" TEXT NOT NULL,
    "nombreCorto" TEXT NOT NULL,
    "nit" TEXT NOT NULL,
    "actividad" TEXT NOT NULL,
    "domicilio" TEXT NOT NULL,
    "representanteLegal" TEXT NOT NULL,
    "logoUrl" TEXT,
    "portadaUrl" TEXT,
    "actualizado" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Usuario" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "nombre" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "rol" TEXT NOT NULL,
    "cargo" TEXT NOT NULL,
    "minaId" TEXT,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "creado" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ultimoIngreso" DATETIME,
    CONSTRAINT "Usuario_minaId_fkey" FOREIGN KEY ("minaId") REFERENCES "Mina" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Sesion" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tokenHash" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "expira" DATETIME NOT NULL,
    "creada" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Sesion_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Titulo" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "codigo" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "municipio" TEXT NOT NULL,
    "titular" TEXT NOT NULL,
    "relacion" TEXT NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "creado" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "Mina" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tituloId" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "estado" TEXT NOT NULL,
    "capacidadCocheTon" REAL NOT NULL,
    "precioTonelada" INTEGER NOT NULL,
    "categoriaMetano" TEXT,
    "direccion" TEXT NOT NULL,
    "encargado" TEXT NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "creado" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Mina_tituloId_fkey" FOREIGN KEY ("tituloId") REFERENCES "Titulo" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "MetaProduccion" (
    "minaId" TEXT NOT NULL PRIMARY KEY,
    "periodo" TEXT NOT NULL,
    "toneladas" REAL NOT NULL,
    "actualizadoPor" TEXT NOT NULL,
    "actualizado" DATETIME NOT NULL,
    CONSTRAINT "MetaProduccion_minaId_fkey" FOREIGN KEY ("minaId") REFERENCES "Mina" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ProduccionTurno" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "minaId" TEXT NOT NULL,
    "fecha" TEXT NOT NULL,
    "turno" INTEGER NOT NULL,
    "cochesCarbon" INTEGER NOT NULL,
    "cochesPena" INTEGER NOT NULL,
    "capacidadCocheTon" REAL NOT NULL,
    "registradoPor" TEXT NOT NULL,
    "observaciones" TEXT,
    "revision" INTEGER NOT NULL DEFAULT 1,
    "creado" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ProduccionTurno_minaId_fkey" FOREIGN KEY ("minaId") REFERENCES "Mina" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Despacho" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "minaId" TEXT NOT NULL,
    "fecha" TEXT NOT NULL,
    "viajes" INTEGER NOT NULL,
    "toneladas" REAL NOT NULL,
    "cenizasPct" REAL NOT NULL,
    "destino" TEXT NOT NULL,
    "registradoPor" TEXT NOT NULL,
    "revision" INTEGER NOT NULL DEFAULT 1,
    "creado" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Despacho_minaId_fkey" FOREIGN KEY ("minaId") REFERENCES "Mina" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Trabajador" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "minaId" TEXT NOT NULL,
    "cedula" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "estado" TEXT NOT NULL,
    "fechaIngreso" TEXT NOT NULL,
    "salario" INTEGER NOT NULL DEFAULT 0,
    "actualizado" DATETIME NOT NULL,
    CONSTRAINT "Trabajador_minaId_fkey" FOREIGN KEY ("minaId") REFERENCES "Mina" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Regalia" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "minaId" TEXT NOT NULL,
    "anio" INTEGER NOT NULL,
    "mes" INTEGER NOT NULL,
    "toneladasDeclaradas" REAL NOT NULL,
    "estado" TEXT NOT NULL,
    "soporte" TEXT,
    "revision" INTEGER NOT NULL DEFAULT 1,
    CONSTRAINT "Regalia_minaId_fkey" FOREIGN KEY ("minaId") REFERENCES "Mina" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "NominaMes" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "minaId" TEXT NOT NULL,
    "anio" INTEGER NOT NULL,
    "mes" INTEGER NOT NULL,
    "archivo" TEXT NOT NULL,
    "trabajadores" INTEGER NOT NULL,
    "totalPesos" INTEGER NOT NULL,
    "cargadoPor" TEXT NOT NULL,
    "fechaCarga" TEXT NOT NULL,
    "revision" INTEGER NOT NULL DEFAULT 1,
    CONSTRAINT "NominaMes_minaId_fkey" FOREIGN KEY ("minaId") REFERENCES "Mina" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CambioRegistro" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "entidad" TEXT NOT NULL,
    "registroId" TEXT NOT NULL,
    "revision" INTEGER NOT NULL,
    "fecha" TEXT NOT NULL,
    "usuario" TEXT NOT NULL,
    "descripcion" TEXT NOT NULL,
    "creado" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "AjusteMargen" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "minaId" TEXT NOT NULL,
    "anio" INTEGER NOT NULL,
    "mes" INTEGER NOT NULL,
    "concepto" TEXT NOT NULL,
    "valor" INTEGER NOT NULL,
    CONSTRAINT "AjusteMargen_minaId_fkey" FOREIGN KEY ("minaId") REFERENCES "Mina" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "RequerimientoANM" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tituloId" TEXT NOT NULL,
    "minaId" TEXT,
    "acto" TEXT NOT NULL,
    "fecha" TEXT NOT NULL,
    "descripcion" TEXT NOT NULL,
    "norma" TEXT,
    "vence" TEXT,
    "estado" TEXT NOT NULL,
    "fuente" TEXT,
    "creado" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "RequerimientoANM_tituloId_fkey" FOREIGN KEY ("tituloId") REFERENCES "Titulo" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "RequerimientoANM_minaId_fkey" FOREIGN KEY ("minaId") REFERENCES "Mina" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PrecioBaseRegalia" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "anio" INTEGER NOT NULL,
    "trimestre" INTEGER NOT NULL,
    "precio" REAL,
    "fuente" TEXT NOT NULL,
    "confirmado" BOOLEAN NOT NULL DEFAULT false
);

-- CreateIndex
CREATE UNIQUE INDEX "Usuario_email_key" ON "Usuario"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Sesion_tokenHash_key" ON "Sesion"("tokenHash");

-- CreateIndex
CREATE INDEX "Sesion_usuarioId_idx" ON "Sesion"("usuarioId");

-- CreateIndex
CREATE UNIQUE INDEX "Titulo_codigo_key" ON "Titulo"("codigo");

-- CreateIndex
CREATE INDEX "Mina_tituloId_idx" ON "Mina"("tituloId");

-- CreateIndex
CREATE INDEX "ProduccionTurno_fecha_idx" ON "ProduccionTurno"("fecha");

-- CreateIndex
CREATE UNIQUE INDEX "ProduccionTurno_minaId_fecha_turno_key" ON "ProduccionTurno"("minaId", "fecha", "turno");

-- CreateIndex
CREATE INDEX "Despacho_minaId_fecha_idx" ON "Despacho"("minaId", "fecha");

-- CreateIndex
CREATE UNIQUE INDEX "Trabajador_cedula_key" ON "Trabajador"("cedula");

-- CreateIndex
CREATE INDEX "Trabajador_minaId_estado_idx" ON "Trabajador"("minaId", "estado");

-- CreateIndex
CREATE UNIQUE INDEX "Regalia_minaId_anio_mes_key" ON "Regalia"("minaId", "anio", "mes");

-- CreateIndex
CREATE UNIQUE INDEX "NominaMes_minaId_anio_mes_key" ON "NominaMes"("minaId", "anio", "mes");

-- CreateIndex
CREATE INDEX "CambioRegistro_entidad_registroId_idx" ON "CambioRegistro"("entidad", "registroId");

-- CreateIndex
CREATE INDEX "AjusteMargen_minaId_anio_mes_idx" ON "AjusteMargen"("minaId", "anio", "mes");

-- CreateIndex
CREATE INDEX "RequerimientoANM_tituloId_idx" ON "RequerimientoANM"("tituloId");

-- CreateIndex
CREATE UNIQUE INDEX "PrecioBaseRegalia_anio_trimestre_key" ON "PrecioBaseRegalia"("anio", "trimestre");
