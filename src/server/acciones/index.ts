// Acciones del servidor: todo lo que modifica datos pasa por aquí, repartido por área.
// Cada acción (1) revisa la sesión, (2) revisa el permiso del rol, (3) valida los datos con zod
// y (4) guarda. Nunca se confía en lo que la interfaz oculta o muestra. Ver comun.ts (conPermiso).

export * from "./consultas";
export * from "./registro";
export * from "./finanzas";
export * from "./administracion";
export * from "./usuarios";
