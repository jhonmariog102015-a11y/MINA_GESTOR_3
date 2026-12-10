// Mensajes para los errores del navegador al usar la huella (llaves de acceso, WebAuthn).

export function mensajeErrorHuella(e: unknown): string {
  const nombre = typeof e === "object" && e !== null && "name" in e ? String((e as { name: unknown }).name) : "";
  const codigo = typeof e === "object" && e !== null && "code" in e ? String((e as { code: unknown }).code) : "";
  if (codigo === "ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED" || nombre === "InvalidStateError") {
    return "Este aparato ya tiene la huella activada.";
  }
  if (nombre === "NotAllowedError" || nombre === "AbortError") {
    return "No se reconoció la huella, se canceló o se venció el tiempo. Limpie el dedo y el lector e intente de nuevo.";
  }
  if (nombre === "SecurityError") return "La huella solo funciona en la dirección segura (https) de la página.";
  if (nombre === "NotSupportedError") return "Este aparato no tiene huella, cara ni PIN para entrar.";
  return "Este aparato no pudo usar la huella. Entre con su contraseña.";
}
