"use client";

/**
 * Lo que el celular recuerda para el inicio de sesión: el correo (si la persona marcó "Recordar este correo"),
 * su nombre (para saludarla) y si activó la huella en este aparato. Solo vive en este navegador; nunca la
 * contraseña. "¿No es usted?" lo borra.
 */
const CLAVE = "mina-gestor:recordar-ingreso";

export interface Recordado {
  email: string;
  nombre?: string;
  huella?: boolean;
}

export function leerRecordado(): Recordado | null {
  try {
    const crudo = window.localStorage.getItem(CLAVE);
    if (!crudo) return null;
    const r = JSON.parse(crudo) as Recordado;
    return typeof r?.email === "string" && r.email ? r : null;
  } catch {
    return null;
  }
}

function guardar(r: Recordado | null) {
  try {
    if (r) window.localStorage.setItem(CLAVE, JSON.stringify(r));
    else window.localStorage.removeItem(CLAVE);
  } catch {
    // Navegación privada o almacenamiento lleno: no recordar no impide entrar.
  }
}

/** Al enviar el formulario: recuerda el correo, o lo olvida si la casilla está apagada. */
export function recordarCorreo(email: string, recordar: boolean) {
  const previo = leerRecordado();
  if (!recordar) return guardar(null);
  const mismo = previo?.email.toLowerCase() === email.toLowerCase();
  guardar({ email, nombre: mismo ? previo?.nombre : undefined, huella: mismo ? previo?.huella : undefined });
}

/** Ya adentro: si este es el correo recordado, guarda el nombre para el saludo (y si activó la huella). */
export function completarRecordado(email: string, nombre: string, huella?: boolean) {
  const previo = leerRecordado();
  if (!previo || previo.email.toLowerCase() !== email.toLowerCase()) return;
  guardar({ ...previo, nombre, huella: huella ?? previo.huella });
}

export function olvidarRecordado() {
  guardar(null);
}

/** "j•••@carbotrans.com": el correo sin mostrarlo entero en la pantalla de saludo. */
export function correoOculto(email: string) {
  const [usuario, dominio] = email.split("@");
  if (!dominio) return email;
  return `${usuario.slice(0, 1)}•••@${dominio}`;
}
