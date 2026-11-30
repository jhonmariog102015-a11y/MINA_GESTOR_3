import { NextResponse, type NextRequest } from "next/server";

// Revisión rápida antes de cada página protegida: sin cookie de sesión, se vuelve al inicio de sesión.
// Es solo un filtro optimista; la validación real de la sesión (en la base de datos) la hace el layout
// de la aplicación y cada acción del servidor.
const COOKIE_SESION = "mg_sesion";

export function proxy(request: NextRequest) {
  if (!request.cookies.has(COOKIE_SESION)) {
    return NextResponse.redirect(new URL("/", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/tablero/:path*",
    "/titulos/:path*",
    "/minas/:path*",
    "/registro/:path*",
    "/regalias/:path*",
    "/margen/:path*",
    "/usuarios/:path*",
    "/empresa/:path*",
    "/actividad/:path*",
    "/soportes/:path*",
  ],
};
