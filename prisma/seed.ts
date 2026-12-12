// Llena la base de datos de DESARROLLO con los datos de ejemplo y los usuarios de prueba.
//
//   npm run db:seed                  → solo si la base está vacía
//   npm run db:reiniciar            → borra todo lo de la base local y la vuelve a llenar
//   tsx prisma/seed.ts --demo        → base de la PRUEBA en Vercel (scripts/vercel-build.mjs): solo si está
//                                      vacía, y todas las cuentas de prueba con la clave de DEMO_CLAVE
//
// Nunca se ejecuta en la producción real (Hostinger).

import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "../src/generated/prisma/client";
import { crearAdaptador } from "../src/server/adaptador";
import * as ejemplo from "./datos-ejemplo";
import type { Revisable } from "../src/lib/types";
import { USUARIOS_DE_PRUEBA } from "./usuarios-de-prueba";
import { exigirBaseDePrueba, motivoPorDireccion } from "../src/server/guardia-semilla";

type Entidad = "PRODUCCION" | "DESPACHO" | "REGALIA" | "NOMINA";

/** Separa el historial de revisiones del registro: el historial va en su propia tabla. */
function partir<T extends Revisable & { id: string }>(registros: T[], entidad: Entidad) {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const filas = registros.map(({ historial, ...resto }) => resto);
  const cambios = registros.flatMap((r) =>
    r.historial.map((h) => ({ entidad, registroId: r.id, revision: h.revision, fecha: h.fecha, usuario: h.usuario, descripcion: h.descripcion })),
  );
  return { filas, cambios };
}

/**
 * Pone la clave de DEMO_CLAVE en las cuentas de prueba que tengan otra. A esas cuentas se les cierran las
 * sesiones y se les quita el bloqueo por intentos fallidos, para que se pueda entrar enseguida.
 */
async function ponerClaveDemo(db: PrismaClient, claveDemo: string) {
  let cambiadas = 0;
  for (const u of USUARIOS_DE_PRUEBA) {
    const fila = await db.usuario.findUnique({ where: { email: u.email }, select: { id: true, passwordHash: true } });
    if (!fila) {
      console.log(`  ${u.email}: no existe en la base (no se crea de nuevo).`);
      continue;
    }
    if (await bcrypt.compare(claveDemo, fila.passwordHash)) continue;
    await db.$transaction([
      db.usuario.update({ where: { id: fila.id }, data: { passwordHash: await bcrypt.hash(claveDemo, 10) } }),
      db.sesion.deleteMany({ where: { usuarioId: fila.id } }),
      db.intentoIngreso.deleteMany({ where: { OR: [{ clave: `correo:${u.email}` }, { clave: { startsWith: `correo-ip:${u.email}|` } }] } }),
    ]);
    cambiadas++;
  }
  console.log(
    cambiadas > 0
      ? `La base ya tenía datos. Se puso la clave de DEMO_CLAVE en ${cambiadas} ${cambiadas === 1 ? "cuenta" : "cuentas"} de prueba.`
      : "La base ya tenía datos y las cuentas de prueba ya usan la clave de DEMO_CLAVE; no se cambió nada.",
  );
}

async function main() {
  const url = process.env.DATABASE_URL;
  const reiniciar = process.argv.includes("--reiniciar");
  // Prueba en Vercel: la base está en internet y el repositorio es público, así que las contraseñas de
  // USUARIOS-DE-PRUEBA.md no sirven allí. Todas las cuentas de prueba usan la clave de DEMO_CLAVE, que solo
  // está en las variables de Vercel.
  const demo = process.argv.includes("--demo");
  const claveDemo = process.env.DEMO_CLAVE ?? "";

  if (demo) {
    if (!url) throw new Error("Falta la variable DATABASE_URL.");
    if (claveDemo.length < 12) throw new Error("DEMO_CLAVE debe tener al menos 12 caracteres.");
    if (reiniciar) throw new Error("La base de la prueba no se borra desde aquí (no use --reiniciar con --demo).");
  } else {
    if (process.env.NODE_ENV === "production") {
      throw new Error("La semilla de datos de ejemplo no se ejecuta en producción.");
    }
    // Solo bases de este computador: la de SQLite o un MySQL local de pruebas. Nunca la del hosting.
    const local = url?.startsWith("file:") || /^(mysql|mariadb):\/\/[^@/]*@?(localhost|127\.0\.0\.1)[:/]/.test(url ?? "");
    if (!url || !local) {
      throw new Error("La semilla solo llena una base local (SQLite, o MySQL en localhost para pruebas).");
    }
  }
  const db = new PrismaClient({ adapter: crearAdaptador(url) });

  try {
    // Prueba en Vercel con la base ya llena: no se cargan datos; solo se pone la clave de DEMO_CLAVE en las
    // cuentas de prueba. Así, cambiar DEMO_CLAVE en Vercel y volver a desplegar cambia la clave de entrada.
    // Las cuentas reales que se hayan creado en la prueba no se tocan.
    if (demo && (await db.usuario.count()) > 0) {
      const porDireccion = motivoPorDireccion(url, process.env.SEMILLA_BASE);
      if (porDireccion) throw new Error(porDireccion);
      await ponerClaveDemo(db, claveDemo);
      return;
    }
    // MySQL en localhost (como Hostinger) solo con SEMILLA_BASE, y nunca sobre una base con usuarios reales.
    await exigirBaseDePrueba(db, url);
    if ((await db.usuario.count()) > 0) {
      if (!reiniciar) {
        console.log("La base ya tiene datos; no se cambió nada.");
        if (!demo) console.log("Para borrarla y volver a llenarla: npm run db:reiniciar");
        return;
      }
      console.log("Borrando los datos de la base local…");
      await db.$transaction([
        db.sesion.deleteMany(),
        db.retoAcceso.deleteMany(),
        db.llaveAcceso.deleteMany(),
        db.intentoIngreso.deleteMany(),
        db.actividad.deleteMany(),
        db.cambioRegistro.deleteMany(),
        db.usuario.deleteMany(),
        db.requerimientoANM.deleteMany(),
        db.ajusteMargen.deleteMany(),
        db.nominaMes.deleteMany(),
        db.regalia.deleteMany(),
        db.trabajador.deleteMany(),
        db.novedadTurno.deleteMany(),
        db.despacho.deleteMany(),
        db.produccionTurno.deleteMany(),
        db.metaProduccion.deleteMany(),
        db.mina.deleteMany(),
        db.titulo.deleteMany(),
        db.precioBaseRegalia.deleteMany(),
        db.empresa.deleteMany(),
      ]);
    }

    console.log(`Generando datos de ejemplo hasta el ${ejemplo.HOY}…`);
    const produccion = partir(ejemplo.PRODUCCION, "PRODUCCION");
    const despachos = partir(ejemplo.DESPACHOS, "DESPACHO");
    const regalias = partir(ejemplo.REGALIAS, "REGALIA");
    const nominas = partir(ejemplo.NOMINAS, "NOMINA");

    await db.empresa.create({ data: { id: 1, ...ejemplo.EMPRESA } });
    await db.titulo.createMany({ data: ejemplo.TITULOS });
    await db.mina.createMany({ data: ejemplo.MINAS });
    await db.metaProduccion.createMany({ data: ejemplo.METAS.map((m) => ({ ...m, actualizadoPor: "Datos de ejemplo" })) });
    await db.trabajador.createMany({ data: ejemplo.TRABAJADORES });
    await db.produccionTurno.createMany({ data: produccion.filas });
    await db.despacho.createMany({ data: despachos.filas.map((d) => ({ ...d, registradoPor: "Acopio" })) });
    await db.novedadTurno.createMany({ data: ejemplo.NOVEDADES });
    await db.regalia.createMany({ data: regalias.filas });
    await db.nominaMes.createMany({ data: nominas.filas });
    await db.cambioRegistro.createMany({
      data: [...produccion.cambios, ...despachos.cambios, ...regalias.cambios, ...nominas.cambios],
    });
    await db.ajusteMargen.createMany({ data: ejemplo.AJUSTES });
    await db.requerimientoANM.createMany({ data: ejemplo.REQUERIMIENTOS });
    await db.precioBaseRegalia.createMany({ data: ejemplo.PRECIOS_BASE_UPME });

    for (const u of USUARIOS_DE_PRUEBA) {
      await db.usuario.create({
        data: {
          nombre: u.nombre,
          email: u.email,
          passwordHash: await bcrypt.hash(demo ? claveDemo : u.password, 10),
          rol: u.rol,
          cargo: u.cargo,
          minaId: u.minaId ?? null,
        },
      });
    }

    console.log(
      `Listo: ${ejemplo.TITULOS.length} títulos, ${ejemplo.MINAS.length} minas, ${produccion.filas.length} turnos, ` +
        `${despachos.filas.length} despachos, ${ejemplo.TRABAJADORES.length} trabajadores, ${USUARIOS_DE_PRUEBA.length} usuarios.`,
    );
    console.log(
      demo
        ? "Los correos están en USUARIOS-DE-PRUEBA.md; la contraseña de todas las cuentas es la de DEMO_CLAVE."
        : "Los correos y contraseñas de prueba están en USUARIOS-DE-PRUEBA.md",
    );
  } finally {
    await db.$disconnect();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
