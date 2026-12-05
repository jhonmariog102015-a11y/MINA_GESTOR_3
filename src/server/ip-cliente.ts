// IP de quien hace la petición, para el límite de intentos de inicio de sesión.
//
// x-forwarded-for es una lista "cliente, proxy1, proxy2…". Cada proxy AGREGA al final la IP de quien le habló,
// pero el primer valor lo puede escribir cualquiera desde su navegador. Por eso se lee desde el final:
// con un proxy de confianza delante (el del hosting), la IP real del cliente es el último valor; con dos, el
// penúltimo, y así. La cantidad se ajusta con la variable PROXIES_DE_CONFIANZA (por defecto 1).

/** Cuántos proxies de confianza hay delante de la aplicación (PROXIES_DE_CONFIANZA, entre 1 y 5). */
export function proxiesDeConfianza(valor: string | undefined): number {
  const n = Number(valor);
  return Number.isInteger(n) && n >= 1 && n <= 5 ? n : 1;
}

/**
 * IP del cliente según las cabeceras que puso el proxy.
 * - `reenviada`: x-forwarded-for completa.
 * - `real`: x-real-ip (algunos proxies la ponen en lugar de x-forwarded-for).
 */
export function ipDeCabeceras(reenviada: string | null, real: string | null, proxies: number): string {
  const lista = (reenviada ?? "")
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
  if (lista.length > 0) return lista[Math.max(0, lista.length - proxies)];
  return real?.trim() || "desconocida";
}
