import { db } from "@/server/db";
import { obtenerUsuarioActual } from "@/server/auth";
import { puedeConsultar } from "@/lib/permisos";

/**
 * Descarga el PDF de soporte de una regalía. Solo para quien puede consultar las regalías.
 * Se entrega como descarga (no se abre dentro de la página), así un archivo subido nunca se ejecuta
 * con los permisos de la página.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ regaliaId: string }> }) {
  const usuario = await obtenerUsuarioActual();
  if (!usuario || !puedeConsultar(usuario.rol)) {
    return new Response("No tiene permiso para ver este documento.", { status: 403, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
  const { regaliaId } = await params;
  const soporte = await db.soporteRegalia.findUnique({ where: { regaliaId } });
  if (!soporte) {
    return new Response("Esta regalía no tiene soporte guardado.", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
  const nombre = soporte.nombre.toLowerCase().endsWith(".pdf") ? soporte.nombre : `${soporte.nombre}.pdf`;
  return new Response(new Uint8Array(soporte.datos), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Length": String(soporte.datos.length),
      "Content-Disposition": `attachment; filename="soporte.pdf"; filename*=UTF-8''${encodeURIComponent(nombre)}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
