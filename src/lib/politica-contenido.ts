// Política de contenido (CSP) de la página. Se arma en cada petición en src/proxy.ts con un nonce nuevo:
// solo corren los scripts que traen ese nonce (los de Next.js y React) y los que ellos cargan
// ('strict-dynamic'). Un script inyectado en el HTML, aunque llegara a colarse, no se ejecuta.
//
// Los estilos siguen con 'unsafe-inline': React y las gráficas ponen atributos style="" y un nonce no los
// cubre. Un estilo inyectado no puede ejecutar código, así que el riesgo que queda es bajo.

export function politicaContenido(nonce: string, desarrollo: boolean): string {
  return [
    "default-src 'self'",
    // En desarrollo React necesita 'unsafe-eval' para sus mensajes de error; en producción no.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${desarrollo ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "font-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(desarrollo ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}

/** Nonce de un solo uso: 16 bytes al azar en base64. */
export function nuevoNonce(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes));
}
