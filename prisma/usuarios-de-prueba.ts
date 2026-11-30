// Usuarios de PRUEBA para la base de datos de desarrollo.
// Los nombres son inventados y los correos usan el dominio reservado .test (no existe en internet).
// Las contraseñas son solo para desarrollo: en producción se crean usuarios reales con claves propias.

export interface UsuarioDePrueba {
  nombre: string;
  email: string;
  password: string;
  rol: "SUPERADMIN" | "ADMIN" | "VISUALIZADOR" | "OPERADOR";
  cargo: string;
  /** Mina asignada (solo encargados de mina). */
  minaId?: string;
}

export const USUARIOS_DE_PRUEBA: UsuarioDePrueba[] = [
  { nombre: "Sebastián Ortega", email: "superadmin@carbotrans.test", password: "Carbo-Super-2026", rol: "SUPERADMIN", cargo: "Soporte técnico (desarrollador)" },
  { nombre: "Laura Méndez", email: "ingenieria@carbotrans.test", password: "Carbo-Ingenieria-2026", rol: "ADMIN", cargo: "Ingeniera administradora" },
  { nombre: "Ricardo Salamanca", email: "gerencia@carbotrans.test", password: "Carbo-Gerencia-2026", rol: "VISUALIZADOR", cargo: "Gerencia" },
  { nombre: "Paola Ríos", email: "contabilidad@carbotrans.test", password: "Carbo-Contable-2026", rol: "VISUALIZADOR", cargo: "Contadora" },
  { nombre: "Wilson Cárdenas", email: "lavega@carbotrans.test", password: "Carbo-LaVega-2026", rol: "OPERADOR", cargo: "Encargado de mina", minaId: "m-la-vega" },
  { nombre: "Fredy Niño", email: "monserrate@carbotrans.test", password: "Carbo-Monserrate-2026", rol: "OPERADOR", cargo: "Encargado de mina", minaId: "m-monserrate" },
  { nombre: "Hernán Pinzón", email: "canales@carbotrans.test", password: "Carbo-Canales-2026", rol: "OPERADOR", cargo: "Encargado de mina", minaId: "m-canales" },
  { nombre: "Yesid Barrera", email: "acopio@carbotrans.test", password: "Carbo-Acopio-2026", rol: "OPERADOR", cargo: "Encargado de acopio" },
];
