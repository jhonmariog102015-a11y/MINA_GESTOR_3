/**
 * Convierte la DATABASE_URL de MySQL ("mysql://…", la forma que usa Prisma) en la dirección que entiende
 * el conector de MariaDB del adaptador ("mariadb://…").
 *
 * - MySQL 8+ usa por defecto caching_sha2_password: sin TLS, el conector necesita pedir la clave pública
 *   (allowPublicKeyRetrieval=true).
 * - TLS: Prisma (prisma db push / migrate) lo pide con `sslaccept=strict`, que es lo que entrega TiDB Cloud
 *   en su botón "Connect". El conector de MariaDB no conoce ese parámetro: se traduce a `ssl=true`, que
 *   cifra la conexión y verifica el certificado del servidor.
 */
export function direccionMariaDb(url: string): string {
  const conexion = new URL(url.replace(/^mysql:/, "mariadb:"));
  const parametros = conexion.searchParams;
  if (!parametros.has("allowPublicKeyRetrieval")) parametros.set("allowPublicKeyRetrieval", "true");

  const sslaccept = parametros.get("sslaccept");
  if (sslaccept !== null) {
    parametros.delete("sslaccept");
    if (sslaccept !== "strict") {
      // Aceptar certificados inválidos dejaría la conexión expuesta: no se permite.
      throw new Error(`DATABASE_URL: sslaccept=${sslaccept} no se admite; use sslaccept=strict.`);
    }
    if (!parametros.has("ssl")) parametros.set("ssl", "true");
  }
  // Parámetros de Prisma que el conector no usa (los certificados se toman de los del sistema).
  for (const p of ["sslcert", "sslidentity", "sslpassword"]) parametros.delete(p);
  return conexion.toString();
}
