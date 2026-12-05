-- Historial único de migraciones en MySQL (desde el 5 de diciembre de 2026).
-- Reemplaza las migraciones de SQLite: crea todo el esquema actual en una base vacía.

-- CreateTable
CREATE TABLE `Empresa` (
    `id` INTEGER NOT NULL DEFAULT 1,
    `razonSocial` VARCHAR(191) NOT NULL,
    `nombreCorto` VARCHAR(191) NOT NULL,
    `nit` VARCHAR(191) NOT NULL,
    `actividad` VARCHAR(191) NOT NULL,
    `domicilio` TEXT NOT NULL,
    `representanteLegal` VARCHAR(191) NOT NULL,
    `logoUrl` MEDIUMTEXT NULL,
    `portadaUrl` MEDIUMTEXT NULL,
    `actualizado` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Usuario` (
    `id` VARCHAR(191) NOT NULL,
    `nombre` VARCHAR(191) NOT NULL,
    `email` VARCHAR(191) NOT NULL,
    `passwordHash` VARCHAR(191) NOT NULL,
    `rol` VARCHAR(191) NOT NULL,
    `cargo` VARCHAR(191) NOT NULL,
    `minaId` VARCHAR(191) NULL,
    `activo` BOOLEAN NOT NULL DEFAULT true,
    `creado` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `ultimoIngreso` DATETIME(3) NULL,

    UNIQUE INDEX `Usuario_email_key`(`email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `IntentoIngreso` (
    `clave` VARCHAR(191) NOT NULL,
    `fallos` INTEGER NOT NULL DEFAULT 0,
    `bloqueadoHasta` DATETIME(3) NULL,
    `actualizado` DATETIME(3) NOT NULL,

    PRIMARY KEY (`clave`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Actividad` (
    `id` VARCHAR(191) NOT NULL,
    `fecha` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `usuarioId` VARCHAR(191) NULL,
    `usuario` VARCHAR(191) NOT NULL,
    `accion` VARCHAR(191) NOT NULL,
    `detalle` TEXT NOT NULL,

    INDEX `Actividad_fecha_idx`(`fecha`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Sesion` (
    `id` VARCHAR(191) NOT NULL,
    `tokenHash` VARCHAR(191) NOT NULL,
    `usuarioId` VARCHAR(191) NOT NULL,
    `expira` DATETIME(3) NOT NULL,
    `creada` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `Sesion_tokenHash_key`(`tokenHash`),
    INDEX `Sesion_usuarioId_idx`(`usuarioId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Titulo` (
    `id` VARCHAR(191) NOT NULL,
    `codigo` VARCHAR(191) NOT NULL,
    `nombre` VARCHAR(191) NOT NULL,
    `municipio` VARCHAR(191) NOT NULL,
    `titular` VARCHAR(191) NOT NULL,
    `relacion` VARCHAR(191) NOT NULL,
    `modalidad` VARCHAR(191) NULL,
    `activo` BOOLEAN NOT NULL DEFAULT true,
    `creado` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `Titulo_codigo_key`(`codigo`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Mina` (
    `id` VARCHAR(191) NOT NULL,
    `tituloId` VARCHAR(191) NOT NULL,
    `nombre` VARCHAR(191) NOT NULL,
    `estado` VARCHAR(191) NOT NULL,
    `capacidadCocheTon` DOUBLE NOT NULL,
    `precioTonelada` INTEGER NOT NULL,
    `categoriaMetano` VARCHAR(191) NULL,
    `tipoCarbon` VARCHAR(191) NOT NULL DEFAULT 'TERMICO',
    `direccion` TEXT NOT NULL,
    `encargado` VARCHAR(191) NOT NULL,
    `activo` BOOLEAN NOT NULL DEFAULT true,
    `creado` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `Mina_tituloId_idx`(`tituloId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `MetaProduccion` (
    `minaId` VARCHAR(191) NOT NULL,
    `periodo` VARCHAR(191) NOT NULL,
    `toneladas` DOUBLE NOT NULL,
    `actualizadoPor` VARCHAR(191) NOT NULL,
    `actualizado` DATETIME(3) NOT NULL,

    PRIMARY KEY (`minaId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ProduccionTurno` (
    `id` VARCHAR(191) NOT NULL,
    `minaId` VARCHAR(191) NOT NULL,
    `fecha` VARCHAR(191) NOT NULL,
    `turno` INTEGER NOT NULL,
    `cochesCarbon` INTEGER NOT NULL,
    `cochesPena` INTEGER NOT NULL,
    `capacidadCocheTon` DOUBLE NOT NULL,
    `registradoPor` VARCHAR(191) NOT NULL,
    `observaciones` TEXT NULL,
    `revision` INTEGER NOT NULL DEFAULT 1,
    `claveEnvio` VARCHAR(191) NULL,
    `creado` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `ProduccionTurno_claveEnvio_key`(`claveEnvio`),
    INDEX `ProduccionTurno_fecha_idx`(`fecha`),
    UNIQUE INDEX `ProduccionTurno_minaId_fecha_turno_key`(`minaId`, `fecha`, `turno`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Despacho` (
    `id` VARCHAR(191) NOT NULL,
    `minaId` VARCHAR(191) NOT NULL,
    `fecha` VARCHAR(191) NOT NULL,
    `viajes` INTEGER NOT NULL,
    `toneladas` DOUBLE NOT NULL,
    `cenizasPct` DOUBLE NOT NULL,
    `destino` VARCHAR(191) NOT NULL,
    `placa` VARCHAR(191) NULL,
    `registradoPor` VARCHAR(191) NOT NULL,
    `revision` INTEGER NOT NULL DEFAULT 1,
    `claveEnvio` VARCHAR(191) NULL,
    `creado` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `Despacho_claveEnvio_key`(`claveEnvio`),
    INDEX `Despacho_minaId_fecha_idx`(`minaId`, `fecha`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `NovedadTurno` (
    `id` VARCHAR(191) NOT NULL,
    `minaId` VARCHAR(191) NOT NULL,
    `fecha` VARCHAR(191) NOT NULL,
    `turno` INTEGER NOT NULL,
    `tipo` VARCHAR(191) NOT NULL,
    `descripcion` TEXT NOT NULL,
    `registradoPor` VARCHAR(191) NOT NULL,
    `claveEnvio` VARCHAR(191) NULL,
    `creado` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `NovedadTurno_claveEnvio_key`(`claveEnvio`),
    INDEX `NovedadTurno_minaId_fecha_idx`(`minaId`, `fecha`),
    INDEX `NovedadTurno_fecha_idx`(`fecha`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Trabajador` (
    `id` VARCHAR(191) NOT NULL,
    `minaId` VARCHAR(191) NOT NULL,
    `cedula` VARCHAR(191) NOT NULL,
    `nombre` VARCHAR(191) NOT NULL,
    `estado` VARCHAR(191) NOT NULL,
    `fechaIngreso` VARCHAR(191) NOT NULL,
    `observaciones` TEXT NULL,
    `actualizado` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Trabajador_cedula_key`(`cedula`),
    INDEX `Trabajador_minaId_estado_idx`(`minaId`, `estado`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Regalia` (
    `id` VARCHAR(191) NOT NULL,
    `minaId` VARCHAR(191) NOT NULL,
    `anio` INTEGER NOT NULL,
    `mes` INTEGER NOT NULL,
    `toneladasDeclaradas` DOUBLE NOT NULL,
    `estado` VARCHAR(191) NOT NULL,
    `soporte` TEXT NULL,
    `revision` INTEGER NOT NULL DEFAULT 1,

    UNIQUE INDEX `Regalia_minaId_anio_mes_key`(`minaId`, `anio`, `mes`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `SoporteRegalia` (
    `regaliaId` VARCHAR(191) NOT NULL,
    `nombre` TEXT NOT NULL,
    `tamano` INTEGER NOT NULL,
    `datos` LONGBLOB NOT NULL,
    `subidoPor` VARCHAR(191) NOT NULL,
    `fecha` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`regaliaId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `NominaMes` (
    `id` VARCHAR(191) NOT NULL,
    `minaId` VARCHAR(191) NOT NULL,
    `anio` INTEGER NOT NULL,
    `mes` INTEGER NOT NULL,
    `archivo` TEXT NOT NULL,
    `trabajadores` INTEGER NOT NULL,
    `totalPesos` INTEGER NOT NULL,
    `cargadoPor` VARCHAR(191) NOT NULL,
    `fechaCarga` VARCHAR(191) NOT NULL,
    `revision` INTEGER NOT NULL DEFAULT 1,

    UNIQUE INDEX `NominaMes_minaId_anio_mes_key`(`minaId`, `anio`, `mes`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `CambioRegistro` (
    `id` VARCHAR(191) NOT NULL,
    `entidad` VARCHAR(191) NOT NULL,
    `registroId` VARCHAR(191) NOT NULL,
    `revision` INTEGER NOT NULL,
    `fecha` VARCHAR(191) NOT NULL,
    `usuario` VARCHAR(191) NOT NULL,
    `descripcion` TEXT NOT NULL,
    `creado` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `CambioRegistro_entidad_registroId_idx`(`entidad`, `registroId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `AjusteMargen` (
    `id` VARCHAR(191) NOT NULL,
    `minaId` VARCHAR(191) NOT NULL,
    `anio` INTEGER NOT NULL,
    `mes` INTEGER NOT NULL,
    `concepto` VARCHAR(191) NOT NULL,
    `valor` INTEGER NOT NULL,

    INDEX `AjusteMargen_minaId_anio_mes_idx`(`minaId`, `anio`, `mes`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `RequerimientoANM` (
    `id` VARCHAR(191) NOT NULL,
    `tituloId` VARCHAR(191) NOT NULL,
    `minaId` VARCHAR(191) NULL,
    `acto` TEXT NOT NULL,
    `fecha` VARCHAR(191) NOT NULL,
    `descripcion` TEXT NOT NULL,
    `norma` TEXT NULL,
    `vence` VARCHAR(191) NULL,
    `estado` VARCHAR(191) NOT NULL,
    `fuente` TEXT NULL,
    `creado` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `RequerimientoANM_tituloId_idx`(`tituloId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `PrecioBaseRegalia` (
    `id` VARCHAR(191) NOT NULL,
    `anio` INTEGER NOT NULL,
    `trimestre` INTEGER NOT NULL,
    `tipoCarbon` VARCHAR(191) NOT NULL DEFAULT 'TERMICO',
    `precio` DOUBLE NULL,
    `fuente` TEXT NOT NULL,
    `confirmado` BOOLEAN NOT NULL DEFAULT false,

    UNIQUE INDEX `PrecioBaseRegalia_anio_trimestre_tipoCarbon_key`(`anio`, `trimestre`, `tipoCarbon`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `Usuario` ADD CONSTRAINT `Usuario_minaId_fkey` FOREIGN KEY (`minaId`) REFERENCES `Mina`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Sesion` ADD CONSTRAINT `Sesion_usuarioId_fkey` FOREIGN KEY (`usuarioId`) REFERENCES `Usuario`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Mina` ADD CONSTRAINT `Mina_tituloId_fkey` FOREIGN KEY (`tituloId`) REFERENCES `Titulo`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `MetaProduccion` ADD CONSTRAINT `MetaProduccion_minaId_fkey` FOREIGN KEY (`minaId`) REFERENCES `Mina`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ProduccionTurno` ADD CONSTRAINT `ProduccionTurno_minaId_fkey` FOREIGN KEY (`minaId`) REFERENCES `Mina`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Despacho` ADD CONSTRAINT `Despacho_minaId_fkey` FOREIGN KEY (`minaId`) REFERENCES `Mina`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `NovedadTurno` ADD CONSTRAINT `NovedadTurno_minaId_fkey` FOREIGN KEY (`minaId`) REFERENCES `Mina`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Trabajador` ADD CONSTRAINT `Trabajador_minaId_fkey` FOREIGN KEY (`minaId`) REFERENCES `Mina`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Regalia` ADD CONSTRAINT `Regalia_minaId_fkey` FOREIGN KEY (`minaId`) REFERENCES `Mina`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `SoporteRegalia` ADD CONSTRAINT `SoporteRegalia_regaliaId_fkey` FOREIGN KEY (`regaliaId`) REFERENCES `Regalia`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `NominaMes` ADD CONSTRAINT `NominaMes_minaId_fkey` FOREIGN KEY (`minaId`) REFERENCES `Mina`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AjusteMargen` ADD CONSTRAINT `AjusteMargen_minaId_fkey` FOREIGN KEY (`minaId`) REFERENCES `Mina`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `RequerimientoANM` ADD CONSTRAINT `RequerimientoANM_tituloId_fkey` FOREIGN KEY (`tituloId`) REFERENCES `Titulo`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `RequerimientoANM` ADD CONSTRAINT `RequerimientoANM_minaId_fkey` FOREIGN KEY (`minaId`) REFERENCES `Mina`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

