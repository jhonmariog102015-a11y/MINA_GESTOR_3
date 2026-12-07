// Dirección de la página para las llaves de acceso (passkeys).
//
// Cada llave queda atada al dominio donde se creó (el "rpID", por ejemplo mina-gestor.vercel.app): el
// celular solo la ofrece en ese dominio, así que una página falsa no puede pedirla. Al pasar a otro dominio
// (de Vercel a Hostinger) hay que volver a registrar la huella.
//
// Si existe la variable ORIGEN_PUBLICO (por ejemplo https://gestor.carbotrans.com) se usa esa. Si no, se toma
// de las cabeceras de la petición, que es lo que el navegador está viendo.

export interface Sitio {
  /** https://dominio[:puerto], sin barra al final. */
  origen: string;
  /** Solo el dominio. */
  rpID: string;
}

const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;

/** Primer valor de una cabecera que un proxy puede repetir ("a, b"). */
const primero = (v: string | null | undefined) => v?.split(",")[0]?.trim() || undefined;

export function sitioDe(cabeceras: {
  fijo?: string;
  host?: string | null;
  hostReenviado?: string | null;
  protoReenviado?: string | null;
}): Sitio {
  let origen: string;
  const fijo = cabeceras.fijo?.trim();
  if (fijo) {
    origen = new URL(fijo).origin;
  } else {
    const host = primero(cabeceras.hostReenviado) ?? primero(cabeceras.host);
    if (!host) throw new Error("La petición no trae la dirección de la página (cabecera Host).");
    const proto = primero(cabeceras.protoReenviado) ?? (LOCAL.test(host) ? "http" : "https");
    if (proto !== "http" && proto !== "https") throw new Error(`Protocolo no válido: ${proto}`);
    origen = new URL(`${proto}://${host}`).origin;
  }
  const url = new URL(origen);
  // Fuera de este computador, las llaves solo funcionan con HTTPS.
  if (url.protocol !== "https:" && !LOCAL.test(url.host)) {
    throw new Error("La huella solo funciona con HTTPS.");
  }
  return { origen, rpID: url.hostname };
}

/** Nombre corto del aparato según el navegador, para reconocer la llave en la lista. */
export function nombreAparato(userAgent: string | null | undefined): string {
  const ua = userAgent ?? "";
  if (/iPhone/.test(ua)) return "iPhone";
  if (/iPad/.test(ua)) return "iPad";
  if (/Android/.test(ua)) return /Mobile/.test(ua) ? "Celular Android" : "Tableta Android";
  if (/Windows/.test(ua)) return "Computador Windows";
  if (/Macintosh|Mac OS X/.test(ua)) return "Mac";
  if (/CrOS/.test(ua)) return "Chromebook";
  if (/Linux/.test(ua)) return "Computador Linux";
  return "Aparato";
}
