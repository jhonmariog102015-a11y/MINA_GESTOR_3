import { NextResponse, type NextRequest } from "next/server";
import { nuevoNonce, politicaContenido } from "@/lib/politica-contenido";

// Antes de cada página:
// 1. Pone la política de contenido (CSP) con un nonce nuevo. Next.js lo lee de la cabecera de la petición y
//    lo agrega a sus propios scripts (ver src/lib/politica-contenido.ts).
// 2. En las páginas protegidas, sin cookie de sesión vuelve al inicio de sesión. Es solo un filtro optimista:
//    la validación real de la sesión (en la base de datos) la hace el layout de la aplicación y cada acción.
const COOKIE_SESION = "mg_sesion";
const PROTEGIDAS = ["/tablero", "/titulos", "/minas", "/registro", "/regalias", "/margen", "/usuarios", "/empresa", "/actividad", "/soportes"];

export function proxy(request: NextRequest) {
  const ruta = request.nextUrl.pathname;
  const protegida = PROTEGIDAS.some((p) => ruta === p || ruta.startsWith(`${p}/`));
  if (protegida && !request.cookies.has(COOKIE_SESION)) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  const nonce = nuevoNonce();
  const csp = politicaContenido(nonce, process.env.NODE_ENV === "development");
  const cabeceras = new Headers(request.headers);
  cabeceras.set("x-nonce", nonce);
  cabeceras.set("Content-Security-Policy", csp);
  const respuesta = NextResponse.next({ request: { headers: cabeceras } });
  respuesta.headers.set("Content-Security-Policy", csp);
  return respuesta;
}

export const config = {
  matcher: [
    {
      // Todo menos los archivos estáticos y las imágenes, que no necesitan la política.
      source: "/((?!_next/static|_next/image|favicon.ico|icon.png|apple-icon.png|manifest.webmanifest|marca/).*)",
      // Las precargas de <Link> no llevan HTML nuevo: no hace falta generarles nonce.
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
