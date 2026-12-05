// Protección de la semilla de ejemplo (prisma/seed.ts): nunca debe llenar ni borrar una base con datos reales.
//
// La semilla crea cuentas de prueba cuyas contraseñas están publicadas en el repositorio, y con --reiniciar
// borra todo. En Hostinger la base MySQL suele estar en "localhost", igual que un MySQL de pruebas en este PC,
// así que la dirección sola no basta para distinguirlas. Por eso:
//
//  1. Un MySQL en localhost solo se acepta si la variable SEMILLA_BASE trae el nombre exacto de esa base
//     (por ejemplo SEMILLA_BASE=mina_gestor). Nadie la define en el servidor por accidente.
//  2. Ninguna base se toca si ya tiene un usuario que no sea de prueba (correo fuera de @carbotrans.test).

/** Dominio de los correos de las cuentas de prueba (prisma/usuarios-de-prueba.ts). */
export const DOMINIO_DE_PRUEBA = "@carbotrans.test";

const HOSTS_LOCALES = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);

/** Nombre de la base en una dirección mysql:// o mariadb:// en este PC; null si no es un MySQL local. */
export function baseMysqlLocal(url: string): string | null {
  if (!/^(mysql|mariadb):\/\//.test(url)) return null;
  let direccion: URL;
  try {
    direccion = new URL(url);
  } catch {
    return null;
  }
  if (!HOSTS_LOCALES.has(direccion.hostname)) return null;
  return decodeURIComponent(direccion.pathname.replace(/^\//, ""));
}

/**
 * Motivo para no correr la semilla con esta dirección, o null si se puede.
 * `nombreAutorizado` es el valor de SEMILLA_BASE.
 */
export function motivoPorDireccion(url: string, nombreAutorizado: string | undefined): string | null {
  const base = baseMysqlLocal(url);
  if (base === null) return null;
  if (!base) return "La dirección de MySQL no dice el nombre de la base.";
  if (nombreAutorizado?.trim() !== base) {
    return (
      `La base MySQL "${base}" está en localhost, como la de producción en Hostinger. ` +
      `Si de verdad es una base de pruebas de este PC, corra la semilla con SEMILLA_BASE=${base}.`
    );
  }
  return null;
}

/** Motivo para no correr la semilla porque la base ya tiene cuentas reales, o null si no las tiene. */
export function motivoPorUsuarios(correos: string[]): string | null {
  const reales = correos.filter((c) => !c.toLowerCase().endsWith(DOMINIO_DE_PRUEBA));
  if (reales.length === 0) return null;
  return `La base tiene usuarios reales (por ejemplo ${reales[0]}). La semilla de ejemplo no se corre sobre ella.`;
}

/** Lo mínimo de PrismaClient que necesita la revisión (así se prueba sin base de datos). */
interface BaseConUsuarios {
  usuario: {
    findMany(args: { where: { NOT: { email: { endsWith: string } } }; select: { email: true }; take: number }): Promise<{ email: string }[]>;
  };
}

/** Detiene la semilla (con un error que explica por qué) si la base puede tener datos reales. */
export async function exigirBaseDePrueba(db: BaseConUsuarios, url: string, nombreAutorizado = process.env.SEMILLA_BASE) {
  const porDireccion = motivoPorDireccion(url, nombreAutorizado);
  if (porDireccion) throw new Error(porDireccion);
  const reales = await db.usuario.findMany({ where: { NOT: { email: { endsWith: DOMINIO_DE_PRUEBA } } }, select: { email: true }, take: 1 });
  const porUsuarios = motivoPorUsuarios(reales.map((u) => u.email));
  if (porUsuarios) throw new Error(porUsuarios);
}
