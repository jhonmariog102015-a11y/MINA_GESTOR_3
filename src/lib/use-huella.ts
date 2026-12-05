"use client";

import { useSyncExternalStore } from "react";
import { browserSupportsWebAuthn } from "@simplewebauthn/browser";

const sinCambios = () => () => {};

/** true si el navegador permite entrar con huella (llaves de acceso). En el servidor, false. */
export function useHuellaDisponible() {
  return useSyncExternalStore(sinCambios, browserSupportsWebAuthn, () => false);
}
