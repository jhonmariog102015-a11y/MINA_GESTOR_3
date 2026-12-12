# Usuarios de prueba (solo desarrollo)

Cuentas que crea la semilla de la base de datos local (`npm run db:seed`). Los nombres son inventados y los correos usan el dominio reservado `.test`, que no existe en internet.

> **No usar en producción.** Antes de publicar la página se crean usuarios reales con contraseñas propias, y estas cuentas no se cargan (la semilla se niega a correr en producción).

| Rol | Nombre | Correo | Contraseña | Qué ve y qué puede hacer |
| --- | --- | --- | --- | --- |
| Superadministrador | Sebastián Ortega | `superadmin@carbotrans.test` | `Carbo-Super-2026` | Todo: datos, nómina, margen, usuarios (incluidos otros superadministradores) y empresa. |
| Administrador | Laura Méndez | `ingenieria@carbotrans.test` | `Carbo-Ingenieria-2026` | Todo, salvo crear o desactivar superadministradores. |
| Solo consulta | Ricardo Salamanca (Gerencia) | `gerencia@carbotrans.test` | `Carbo-Gerencia-2026` | Tablero, títulos y minas, regalías y margen, sin modificar nada. |
| Solo consulta | Paola Ríos (Contabilidad) | `contabilidad@carbotrans.test` | `Carbo-Contable-2026` | Igual que Gerencia. |
| Encargado de mina | Wilson Cárdenas | `lavega@carbotrans.test` | `Carbo-LaVega-2026` | Solo el registro diario de La Vega (producción, despachos y novedades de turno). |
| Encargado de mina | Fredy Niño | `monserrate@carbotrans.test` | `Carbo-Monserrate-2026` | Solo el registro diario de Monserrate. |
| Encargado de mina | Hernán Pinzón | `canales@carbotrans.test` | `Carbo-Canales-2026` | Solo el registro diario de Canales (título 867T). |
| Encargado de acopio | Yesid Barrera | `acopio@carbotrans.test` | `Carbo-Acopio-2026` | Solo despachos en acopio, de cualquier mina. |

Las mismas cuentas están definidas en `prisma/usuarios-de-prueba.ts`.

**En la prueba de Vercel** (ver README, "Prueba gratis en Vercel") existen los mismos correos, pero **todas las cuentas usan la clave de la variable `DEMO_CLAVE`**, no las de esta tabla: el repositorio es público y estas contraseñas las puede leer cualquiera. Si se cambia `DEMO_CLAVE` en Vercel, la clave nueva vale después de volver a desplegar.

## Volver a empezar

Para borrar todo lo que se haya registrado en la base local y volver a cargar los datos de ejemplo y estas cuentas:

```bash
npm run db:reiniciar
```

Después de 5 intentos fallidos con un mismo correo, ese correo queda bloqueado 10 minutos.
