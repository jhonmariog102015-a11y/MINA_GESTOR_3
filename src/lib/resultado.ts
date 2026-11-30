/** Respuesta de las acciones del servidor: el dato guardado o un mensaje de error para mostrar al usuario. */
export type Resultado<T> = { ok: true; dato: T } | { ok: false; error: string };
