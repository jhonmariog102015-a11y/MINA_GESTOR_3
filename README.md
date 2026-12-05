# Mina Gestor · Carbotrans

Página web para registrar y consultar la producción, los despachos de acopio, el personal y las regalías de las minas de Carbotrans, organizadas por **título minero → mina**.

> **Estado actual: versión funcional en desarrollo.** Inicio de sesión real, roles verificados en el servidor y todo se guarda en una base de datos. La base local trae **datos de ejemplo** y **usuarios de prueba** (ver `USUARIOS-DE-PRUEBA.md`). Los nombres marcados "por confirmar" deben reemplazarse con la lista oficial de títulos y minas.

## Cómo correrlo en local

La base es MySQL también en desarrollo (MySQL 8 o 9 instalado en el PC). Antes, cree la base vacía, por ejemplo desde MySQL Workbench: `CREATE DATABASE mina_gestor;`.

```bash
npm install                 # instala y genera el cliente de Prisma
cp .env.example .env        # en Windows: copy .env.example .env  (y ponga la clave de su MySQL)
npm run db:migrate          # crea las tablas en la base mina_gestor
npm run db:seed             # carga datos de ejemplo y usuarios de prueba (con SEMILLA_BASE, ver abajo)
npm run dev
```

La semilla solo llena un MySQL de este PC si se le dice el nombre de la base, para que nunca corra por error contra la de producción. En PowerShell: `$env:SEMILLA_BASE="mina_gestor"; npm run db:seed`.

La base SQLite anterior (`prisma/dev.db`) ya no se usa desde el 5 de diciembre de 2026: hay un solo historial de migraciones, el de MySQL, para desarrollo, la prueba en Vercel (TiDB) y Hostinger.

Abrir <http://localhost:3000> y entrar con una de las cuentas de `USUARIOS-DE-PRUEBA.md`.

## Pruebas automáticas

```bash
npm test            # corre una vez todas las pruebas
npm run test:watch  # las vuelve a correr al guardar un archivo
```

Las pruebas (`src/lib/*.test.ts`, con Vitest) revisan las reglas de negocio: toneladas, rendimiento por hombre, metas y proyección, margen, regalías, plazos de la ANM y períodos de fechas. Si se cambia una regla, la prueba que falle muestra qué cifra cambió.
Para borrar lo registrado y volver a los datos de ejemplo: `npm run db:reiniciar` (también con `SEMILLA_BASE`).

## Pantallas

| Ruta | Qué muestra |
| --- | --- |
| `/` | Inicio de sesión con correo y contraseña |
| `/tablero` | Resumen general con filtros por período, título y mina; quincena actual por defecto |
| `/titulos` | Los títulos mineros y sus minas |
| `/titulos/[id]` | Minas de un título |
| `/minas/[id]` | Resumen, producción, despachos, personal, regalías y nómina de una mina (`?pestana=`) |
| `/registro` | Formulario rápido del encargado (producción por turno y despacho en acopio) |
| `/regalias` | Consolidado por título: minas × meses y totales por trimestre |
| `/margen` | Resumen y margen por mina y por mes (ingresos − nómina + ajustes) |
| `/empresa` | Datos de la empresa, logo y títulos (titular u operador) |
| `/usuarios` | Usuarios y roles |
| `/actividad` | Registro de actividad: quién entró y quién cambió qué (administradores) |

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
    datos/        Datos en el navegador: sesión, almacén (llama a las acciones y se actualiza solo) y consultas
    use-parametro.ts  Filtros y pestañas guardados en la dirección de la página
  server/         Solo servidor: base de datos, sesiones, carga de datos por rol y acciones
  proxy.ts        Devuelve al inicio de sesión a quien entra sin cookie de sesión
prisma/
  schema.prisma   Modelo de la base de datos
  seed.ts         Llena la base de desarrollo
  datos-ejemplo.ts  Generador de datos de ejemplo para la semilla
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
- **Margen = ingresos − nómina + ajustes**, donde ingresos = toneladas despachadas × precio por tonelada de la mina. El precio y los ajustes (costos o ingresos extra) se pueden cambiar. La nómina se muestra como **mano de obra**: nómina mensual ÷ toneladas de carbón producidas en el mes (`manoDeObraPorTonelada` en `src/lib/calculos.ts`).
- **Regalías:** cada mina tiene su **tipo de carbón** (térmico, metalúrgico o antracita, las categorías de consumo interno de la UPME). Las tablas muestran las toneladas declaradas y, al lado, el **precio base de liquidación** de la UPME del trimestre para ese tipo de carbón; ya no se muestran valores en pesos. El administrador ajusta el precio base de cada trimestre y tipo. Los precargados de 2026 salen de las resoluciones UPME 1130 de 2025 (proyecto), 214 de 2026 y 477 de 2026.
- **Requerimientos de la ANM:** por título y por mina, con acto, fecha, norma, plazo y estado. El tablero avisa los vencidos y los que vencen en 15 días. Los del título 867T se tomaron de publicaciones de la ANM (2022–2023) y quedan "por verificar".
- **Estado de la mina:** Activa (produce y despacha), Mantenimiento y Cierre (sin producción; se despacha lo que quedó en patio) y Abandono (ni producción ni despachos; fuera del margen). Las reglas están en `ESTADOS_CON_PRODUCCION` y `ESTADOS_CON_DESPACHO` (`src/lib/calculos.ts`). La migración `titulos_minas_novedades` pasó Proyecto a Activa y Suspendida y Depósito a Mantenimiento.
- **Título minero:** se identifica por su **placa** (en la base sigue siendo la columna `codigo`) y lleva su **modalidad** (contrato de concesión, licencia, etc.). Los títulos creados antes quedan con la modalidad "por registrar" hasta que se edite el título.
- **Marca:** las imágenes del cliente están en `public/marca/`. El emblema (`carbotrans-emblema.png`, también usado como ícono de la pestaña en `src/app/`) se recortó de la portada dorada; conviene reemplazarlo por el logo original en SVG o PNG con fondo transparente cuando el cliente lo entregue.
- **Empresa:** Carbotrans Colombia S.A.S. Es titular de 833, 1921T, 012 y H4 (por confirmar) y opera bocaminas del título 867T de Guachetá (titular: PROMINCARG S.A.S.).
- **Nómina y margen:** el administrador y el superadministrador pueden subir la nómina y ajustar el margen (`puedeGestionarNomina` en `src/lib/permisos.ts`). Los demás roles, salvo los encargados, lo ven en solo lectura. La nómina se lee de un CSV (cédula; nombre; total); con un Excel, por ahora se escriben a mano el total y el número de trabajadores.
- **Registro diario:** un turno por mina y día (no se puede registrar dos veces el mismo); fechas de hasta 60 días atrás y nunca futuras. Los encargados solo registran en su mina; el de acopio, solo despachos. Cada despacho lleva la **placa del carro**.
- **Novedades de turno:** apartado propio del registro diario (pestaña "Novedades de turno"), ligado a la mina, con fecha, turno, tipo (seguridad, gases y ventilación, equipos, personal, terreno, otra) y descripción. Se consultan en la pestaña Novedades de cada mina. También se guardan sin señal.
- **Personal:** cada trabajador puede tener observaciones (restricciones médicas, dotación, permisos…), que se editan desde la lista. Como pueden tener datos de salud, solo las ven el administrador y el superadministrador, y su texto no se copia en el registro de actividad. Ya no se guarda un costo mensual por trabajador.

## Stack

Next.js 16 (App Router, Cache Components, Server Actions), React 19, TypeScript, Tailwind CSS 4, Prisma 7 con MySQL, bcryptjs, zod, Recharts, lucide-react.

## Pasar a producción (Hostinger con MySQL)

El esquema y las migraciones ya son de MySQL: lo que se prueba en este PC es lo mismo que se aplica en el hosting.

1. Si va a pasar datos de una base creada antes del 1 de diciembre de 2026, respalde primero los salarios de los trabajadores (esa columna ya no existe): `npm run db:respaldar-salarios` con el `DATABASE_URL` de esa base. Deja un CSV en `respaldos/`, que no se sube al repositorio. Una base nueva no lo necesita.
2. Cada cambio del esquema se hace con `npm run db:migrate` contra el MySQL de este PC; la migración que crea queda en `prisma/migrations` y se sube con el cambio.
3. Nada que cambiar en el código: `src/server/adaptador.ts` se conecta con la dirección `mysql://` de `DATABASE_URL`.
4. En el hosting, poner `DATABASE_URL="mysql://USUARIO:CONTRASEÑA@HOST:3306/BASE"` y ejecutar `npx prisma migrate deploy`. Si delante de la aplicación hay más de un proxy (por ejemplo, Cloudflare y el del hosting), poner `PROXIES_DE_CONFIANZA` con cuántos son: el límite de intentos de inicio de sesión lee la IP del cliente desde el final de `x-forwarded-for` (ver `src/server/ip-cliente.ts`).
5. Crear los usuarios reales. La semilla de ejemplo no corre en producción ni contra una base que no sea local; tampoco sobre una base que ya tenga un usuario real (correo fuera de `@carbotrans.test`), y con un MySQL en `localhost` exige `SEMILLA_BASE=<nombre de la base>` (en PowerShell: `$env:SEMILLA_BASE="mina_gestor"; npm run db:seed`).

Para ensayar el paso a producción en este PC: crear otra base vacía en el MySQL local, poner su dirección en el `.env`, correr `npx prisma migrate deploy` (lo mismo que en el hosting) y después la semilla con `SEMILLA_BASE`.

## Funciones agregadas

- **Contraseñas:** cada usuario cambia la suya con el ícono de la llave (arriba a la derecha); el administrador restablece la de otro desde Usuarios. Ambas cierran las sesiones abiertas del usuario.
- **Registro del encargado:** propone el turno que falta y muestra lo ya registrado ese día.
- **Registro sin señal:** si no hay conexión al enviar, el registro se guarda en el celular (`src/lib/datos/pendientes.ts`) y se envía solo cuando vuelve la señal. Funciona si la página ya estaba abierta; abrir la página sin señal todavía no es posible.
- **Tablero:** avisa qué minas no han registrado producción hoy y el último día hábil.
- **Exportar:** Excel (cada tabla visible es una hoja, con los filtros de la pantalla) y PDF (impresión del navegador, sin menú ni botones).
- **Actividad** (`/actividad`, administradores): inicios de sesión, intentos fallidos y cada cambio, con quién y cuándo.
- **Soportes de regalías:** PDF de hasta 5 MB por mes, guardados en la base (tabla `SoporteRegalia`); se descargan desde la pestaña Regalías de la mina.
- **Datos al día:** lo que registran otros aparece sin recargar: los datos se actualizan cada 5 minutos con la página a la vista y al volver a la pestaña; arriba se ve "Actualizado hace…" y se puede tocar para actualizar ya.
- **Filtros en la dirección:** el período, el título, la mina, el mes y la pestaña de la mina quedan en la dirección (`?periodo=mes-anterior&pestana=produccion`): se conservan al recargar o volver atrás y se pueden compartir con un enlace.
- **Celular:** los filtros se pliegan en una línea; el comparativo de minas se ve como tarjetas; "Más" en la barra inferior lleva a Empresa, Usuarios, Actividad, la contraseña y la salida. Los encargados no tienen barra inferior y el botón Enviar queda fijo abajo.
- **Carga por período:** al entrar se cargan los últimos 6 meses de producción y despachos; el histórico anterior se pide al servidor solo al elegir "Todo el histórico".

## Pendiente

1. Leer nóminas en Excel (hoy se lee CSV; con un Excel se escriben a mano el total y el número de trabajadores).
2. Recuperar la contraseña por correo: necesita un servicio de envío (por ejemplo, el correo del hosting). Mientras tanto, el administrador la restablece desde Usuarios.
3. Abrir la página sin señal (hoy solo se guardan sin señal los registros hechos con la página ya abierta).
