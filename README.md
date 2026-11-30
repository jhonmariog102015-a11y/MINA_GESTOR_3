# Mina Gestor · Carbotrans

Página web para registrar y consultar la producción, los despachos de acopio, el personal y las regalías de las minas de Carbotrans, organizadas por **título minero → mina**.

> **Estado actual: versión funcional en desarrollo.** Inicio de sesión real, roles verificados en el servidor y todo se guarda en una base de datos. La base local trae **datos de ejemplo** y **usuarios de prueba** (ver `USUARIOS-DE-PRUEBA.md`). Los nombres marcados "por confirmar" deben reemplazarse con la lista oficial de títulos y minas.

## Cómo correrlo en local

```bash
npm install                 # instala y genera el cliente de Prisma
cp .env.example .env        # en Windows: copy .env.example .env
npm run db:migrate          # crea la base local prisma/dev.db (SQLite)
npm run db:seed             # carga datos de ejemplo y usuarios de prueba
npm run dev
```

Abrir <http://localhost:3000> y entrar con una de las cuentas de `USUARIOS-DE-PRUEBA.md`.

## Pruebas automáticas

```bash
npm test            # corre una vez todas las pruebas
npm run test:watch  # las vuelve a correr al guardar un archivo
```

Las pruebas (`src/lib/*.test.ts`, con Vitest) revisan las reglas de negocio: toneladas, rendimiento por hombre, metas y proyección, margen, regalías, plazos de la ANM y períodos de fechas. Si se cambia una regla, la prueba que falle muestra qué cifra cambió.
Para borrar lo registrado y volver a los datos de ejemplo: `npm run db:seed -- --reiniciar`.

## Pantallas

| Ruta | Qué muestra |
| --- | --- |
| `/` | Inicio de sesión con correo y contraseña |
| `/tablero` | Resumen general con filtros por período, título y mina; quincena actual por defecto |
| `/titulos` | Los títulos mineros y sus minas |
| `/titulos/[id]` | Minas de un título |
| `/minas/[id]` | Información, producción, despachos, personal y regalías de una mina |
| `/registro` | Formulario rápido del encargado (producción por turno y despacho en acopio) |
| `/regalias` | Consolidado por título: minas × meses y totales por trimestre |
| `/margen` | Resumen y margen por mina y por mes (ingresos − nómina + ajustes) |
| `/empresa` | Datos de la empresa, logo y títulos (titular u operador) |
| `/usuarios` | Usuarios y roles |

## Estructura

```
src/
  app/            Rutas (Next.js App Router)
  components/     Interfaz reutilizable (ui/, layout/, gráficas, filtros)
  features/       Pantallas por área: tablero, titulos, minas, registro, regalias, usuarios
  lib/
    calculos.ts   Reglas de negocio puras (toneladas, rendimiento, conteos)
    fechas.ts     Períodos (quincena, mes, etc.) sobre fechas ISO
    permisos.ts   Qué puede hacer cada rol
    datos/        Datos en el navegador: sesión, almacén (llama a las acciones) y consultas
    semilla/      Generador de datos de ejemplo para la base de desarrollo
  server/         Solo servidor: base de datos, sesiones, carga de datos por rol y acciones
  proxy.ts        Devuelve al inicio de sesión a quien entra sin cookie de sesión
prisma/
  schema.prisma   Modelo de la base de datos
  seed.ts         Llena la base de desarrollo
```

## Seguridad

- **Sesiones en base de datos:** la cookie (`httpOnly`, `sameSite=lax`, `secure` en producción) guarda un token aleatorio; la base solo guarda su hash SHA-256. Duran 14 días y se borran al salir o al desactivar al usuario.
- **Contraseñas** con bcrypt. Tras 5 intentos fallidos, el correo queda bloqueado 10 minutos; tras 20 desde una misma IP, esa IP también. Los intentos se guardan en la base (tabla `IntentoIngreso`), así que el bloqueo sigue aunque se reinicie el servidor. El mensaje de error no revela si el correo existe ni si el usuario está desactivado.
- **Cabeceras de seguridad** (`next.config.ts`): política de contenido (CSP), prohibido mostrar la página dentro de otro sitio, HSTS en producción y sin la cabecera `x-powered-by`.
- **Servidor de desarrollo solo en este PC:** `npm run dev` escucha en `localhost`. Para probar desde el celular en la misma red wifi, usar `npm run dev:red`.
- **Cada acción del servidor** revisa la sesión y el permiso del rol, y valida los datos con zod. Lo que la interfaz oculta no es la protección: la protección está en el servidor.
- **Cada rol recibe solo lo que puede ver:** los encargados reciben su mina; la nómina, el margen y los usuarios no salen del servidor para quien no tiene permiso.
- **Revisiones con control de concurrencia:** si dos personas corrigen el mismo registro a la vez, la segunda recibe un aviso en vez de pisar el cambio.

## Reglas de negocio

- **Toneladas = coches × capacidad del coche** de la mina. Cada registro guarda la capacidad vigente ese día.
- **Rendimiento por hombre = toneladas de carbón ÷ personal efectivo**, promediado por día trabajado.
- **Personal efectivo:** por ahora solo "bajo tierra" (`ESTADOS_EFECTIVOS` en `src/lib/calculos.ts`). Pendiente confirmar con el cliente si incluye superficie.
- Las tablas muestran por defecto la **quincena actual** (1–15 o 16–fin de mes); el histórico se consulta cambiando el período.
- **Número de revisión:** cada registro de producción, despacho, regalía y nómina nace en la revisión 1 y sube con cada corrección, que exige un motivo y queda en el historial (`src/lib/revisiones.ts`).
- **Meta de producción:** una por mina, diaria, quincenal o mensual, en toneladas de carbón. La configuran el administrador y el superadministrador. Mensual y quincenal muestran avance y proyección al cierre; la diaria compara el promedio diario del mes.
- **Margen = ingresos − nómina + ajustes**, donde ingresos = toneladas despachadas × precio por tonelada de la mina. El precio y los ajustes (costos o ingresos extra) se pueden cambiar.
- **Regalías en pesos = toneladas × precio base UPME del trimestre × 5 %** (Ley 756 de 2002, art. 16, minas de menos de 3 Mt/año). El administrador ajusta el precio base de cada trimestre; los valores precargados son de carbón térmico de consumo interno.
- **Requerimientos de la ANM:** por título y por mina, con acto, fecha, norma, plazo y estado. El tablero avisa los vencidos y los que vencen en 15 días. Los del título 867T se tomaron de publicaciones de la ANM (2022–2023) y quedan "por verificar".
- **Minas suspendidas:** en una mina con estado "Suspendida" no se registra producción.
- **Marca:** las imágenes del cliente están en `public/marca/`. El emblema (`carbotrans-emblema.png`, también usado como ícono de la pestaña en `src/app/`) se recortó de la portada dorada; conviene reemplazarlo por el logo original en SVG o PNG con fondo transparente cuando el cliente lo entregue.
- **Empresa:** Carbotrans Colombia S.A.S. Es titular de 833, 1921T, 012 y H4 (por confirmar) y opera bocaminas del título 867T de Guachetá (titular: PROMINCARG S.A.S.).
- **Nómina y margen:** el administrador y el superadministrador pueden subir la nómina y ajustar el margen (`puedeGestionarNomina` en `src/lib/permisos.ts`). Los demás roles, salvo los encargados, lo ven en solo lectura. La nómina se lee de un CSV (cédula; nombre; total); con un Excel, por ahora se usan los salarios de referencia de cada trabajador.
- **Registro diario:** un turno por mina y día (no se puede registrar dos veces el mismo); fechas de hasta 60 días atrás y nunca futuras. Los encargados solo registran en su mina; el de acopio, solo despachos.

## Stack

Next.js 16 (App Router, Cache Components, Server Actions), React 19, TypeScript, Tailwind CSS 4, Prisma 7 (SQLite en desarrollo), bcryptjs, zod, Recharts, lucide-react.

## Pasar a producción (Hostinger con MySQL)

Probado el 30 de noviembre de 2026 con MySQL 9.5 en local: migraciones, datos de ejemplo, inicio de sesión, registro, tablero, histórico, margen y regalías funcionan igual que con SQLite.

1. `node scripts/preparar-mysql.mjs` — cambia el motor del esquema a MySQL y da tipo `TEXT`/`MEDIUMTEXT` a los textos largos (logo, observaciones, descripciones). Sin esto MySQL los corta a 191 caracteres y falla al guardar.
2. Borrar `prisma/migrations` (son de SQLite) y crear las de MySQL contra una base de pruebas: `npx prisma migrate dev --name inicial`, y después `npx prisma generate`.
3. Nada que cambiar en el código: `src/server/adaptador.ts` usa SQLite o MySQL según empiece `DATABASE_URL` (`file:` o `mysql://`).
4. En el hosting, poner `DATABASE_URL="mysql://USUARIO:CONTRASEÑA@HOST:3306/BASE"` y ejecutar `npx prisma migrate deploy`.
5. Crear los usuarios reales (la semilla de ejemplo no corre en producción ni contra una base que no sea local).

Para probar MySQL en este PC sin tocar nada instalado: crear una base vacía en un MySQL local, poner su dirección `mysql://root@127.0.0.1:PUERTO/mina_gestor` en el `.env` de una copia del proyecto, seguir los pasos 1 y 2 y correr `npm run db:seed`.

## Pendiente

1. Exportar a Excel y PDF (los botones avisan que viene en la próxima versión).
2. Subir y abrir soportes en PDF (regalías) y leer nóminas en Excel (hoy se lee CSV).
3. Cambio de contraseña por el propio usuario y recuperación por correo.
4. ~~Paginar los datos por período~~ Hecho: al entrar se cargan los últimos 6 meses de producción y despachos (`inicioCargaInicial` en `src/lib/fechas.ts`); el histórico anterior se pide al servidor solo cuando alguien elige "Todo el histórico" (acción `cargarHistorico`). Regalías, nóminas y ajustes se cargan completos porque son pocos registros al mes.

## Fase 2

- **Seguridad minera por mina:** categoría de metano (Decreto 1886 de 2015) y lo que exige cada categoría. La columna `categoriaMetano` ya existe en la base y la semilla la llena (Canales y El Mortiño: categoría III), pero no se muestra ni se edita en la fase 1.
