# Auditoría de Mina Gestor con skills (diciembre de 2026)

Rama auditada: `mejoras-formularios-regalias` (commit `64e8083`, árbol limpio), comparada con `main`.
Fecha: 4 de diciembre de 2026.
Alcance: solo auditoría. No se modificó código ni se hicieron commits. No se cambió de rama, no se instalaron dependencias y no se corrieron migraciones ni la semilla.

Cómo se trabajó:

- Se leyó el código fuente de `src/`, `prisma/`, `scripts/` y `next.config.ts`. Lo primero fue el README.
- Para las fases 1 a 4 se abrió la página en el servidor de desarrollo local (`npm run dev`, solo en `localhost`). Se revisó en celular (360 y 390 px), tableta (768 px) y PC (1280 px), con cuentas de prueba.
- El detector de impeccable se pasó por el código y por las páginas con sesión iniciada. Para eso se usó Chrome sin ventana con un perfil temporal fuera del proyecto.
- La fase 7 se hizo solo sobre el código, sin ejecutar el proyecto. No hay un entorno aislado que cumpla lo que pide la skill `security-audit`.
- Comprobaciones de solo lectura: `tsc --noEmit` y `eslint` limpios. Las 62 pruebas de Vitest pasan.

Gravedad: **crítica** (puede dañar datos reales o abrir la puerta a cualquiera), **alta** (falla un control o la tarea principal), **media** (molesta o arriesga con condiciones), **baja** (detalle). "Por validar" significa que la conclusión depende de algo que no está en el código, como la configuración de Hostinger.

---

## 1. Resumen ejecutivo: las 10 cosas más importantes, en orden

| # | Qué arreglar | Dónde | Gravedad |
|---|---|---|---|
| 1 | La semilla de ejemplo acepta cualquier MySQL en `localhost`, y en Hostinger la base de producción suele estar justo ahí. Correr `npm run db:seed` en el servidor crearía las cuentas de prueba, con contraseñas publicadas en el repositorio público, y `--reiniciar` borraría los datos. | `prisma/seed.ts:34` | Crítica (por validar) |
| 2 | Despachos y novedades se duplican si la señal se cae después de que el servidor los guardó. No hay clave única por registro enviado. | `src/lib/datos/store.tsx:294-303`, `src/server/acciones.ts:244-250` y `:276` | Alta |
| 3 | Si el servidor rechaza un registro guardado sin señal, se borra de la lista. Solo queda un aviso de 3,8 s que el encargado no ve. | `src/lib/datos/store.tsx:337-345` | Alta |
| 4 | El límite de intentos de inicio de sesión se puede burlar. La IP sale del primer valor de `x-forwarded-for`, que el atacante elige, y el conteo por correo no es atómico. | `src/server/auth.ts:28` y `:36-44` | Alta (lo de la IP, por validar) |
| 5 | Con señal débil (el celular "cree" que hay señal), el envío no tiene tiempo límite y el botón queda en "Guardando…" sin salida. | `src/lib/datos/store.tsx:294-300`, `registro-view.tsx:269-281` | Alta |
| 6 | Controles chicos para un pulgar con guantes: los botones + y − del contador miden 35 × 48 px (medido), porque les falta `shrink-0`, y los botones de turno miden 32 px. | `registro-view.tsx:575` y `:587`, `src/components/ui/fields.tsx:67` | Alta |
| 7 | Contraste de lo que no es texto, ilegible al sol: el turno elegido da 1,09:1, el borde de los campos 1,28:1 y el foco dorado sobre blanco 2,40:1 (se pide 3:1). | `fields.tsx:5-6` y `:66-69`, `button.tsx:23`, `tabs.tsx:62` | Alta |
| 8 | El margen total resta solo la nómina de las minas que la tienen cargada, pero suma los ingresos de todas. Sale inflado y sin advertencia. | `src/features/margen/margen-view.tsx:36-44` | Alta |
| 9 | Al leer el CSV de nómina, un total con punto decimal ("1500000.50") se lee 100 veces más alto. | `src/features/minas/subir-nomina-dialog.tsx:32` | Alta |
| 10 | En el celular, "Novedades de turno" queda fuera de la pantalla. Los errores solo salen en un aviso de 3,8 s, con el mismo ícono que una confirmación. | `registro-view.tsx:72`, `src/components/ui/toast.tsx:32` y `:42-49` | Media |

---

## 2. Fase 1: diseño e interfaz (impeccable `audit` y `critique`)

**Cómo se hizo:** la crítica usó dos evaluaciones separadas, como pide impeccable:

- **Evaluación A**, revisión de diseño en un subagente aparte. Leyó solo el código; no vio el navegador ni el detector.
- **Evaluación B**, el detector más las capturas del navegador, hecha por mí.

No se guardó la copia de la crítica en `.impeccable/critique/` ni la del audit con `audit-storage`, porque el brief prohíbe crear otros archivos. El modo es Operate.

**Puntajes:**

- **Crítica (heurísticas de Nielsen): 25/40, aceptable.**

  | Heurística | Nota |
  |---|---|
  | Visibilidad del estado | 3 |
  | Lenguaje del usuario | 3 |
  | Control y libertad | 2 |
  | Consistencia | 3 |
  | Prevención de errores | 2 |
  | Reconocer antes que recordar | 3 |
  | Flexibilidad y eficiencia | 2 |
  | Diseño minimalista | 3 |
  | Recuperarse de errores | 2 |
  | Ayuda | 2 |

- **Auditoría técnica: 13/20, aceptable.**

  | Dimensión | Nota |
  |---|---|
  | Accesibilidad | 2 |
  | Rendimiento | 3 |
  | Temas y colores | 2 |
  | Adaptación a pantallas | 3 |
  | Integridad | 3 |

**Veredicto de especificidad:** el flujo sí está hecho para Carbotrans:

- usa el vocabulario de la mina (coches, peña, acopio, placa del carro);
- convierte los coches a toneladas en vivo;
- propone el turno que falta;
- guarda los registros sin señal;
- y pide un motivo en cada corrección.

La apariencia es la de un panel corriente (tarjetas blancas, fila de indicadores), lo cual es aceptable en una herramienta de trabajo. El dorado aparece donde debe: riel negro, botón principal y pestaña activa.

**Lo que funciona:**

1. El formulario de producción: equivalencia en toneladas en vivo, turnos ya registrados del día y botón Enviar fijo abajo.
2. La cola de registros sin señal, con textos del oficio.
3. La trazabilidad: revisiones con motivo, filtros en la dirección y la pantalla de error en español.

**Detector (evaluación B):** revisó 28 archivos y 11 páginas con sesión, a 390 y 1280 px. Marcó:

- **Inter**, el fondo crema `#f6f4ef` y la franja lateral (riel activo y `StatCard`). Ver las contradicciones en la sección 9.
- Contraste bajo en los textos de ejemplo de los campos: 2,59:1.
- Detalles de tipografía: palabras sueltas al final de párrafos y líneas de unos 137 caracteres en el tablero de escritorio.

**Navegador:** confirmó tres cosas que la revisión de código no ve:

- los botones del contador miden 35 px en vez de 48;
- la tercera pestaña del registro queda fuera de pantalla;
- con "Todo el histórico", la gráfica queda en blanco mientras carga.

### Hallazgos

| # | Archivo:línea | Qué pasa | Por qué importa | Gravedad | Corrección propuesta |
|---|---|---|---|---|---|
| D1 | `src/lib/datos/store.tsx:294-300` | Con `navigator.onLine` en verdadero pero sin señal real, la petición espera sin límite y el botón queda en "Guardando…". | Es la situación normal en la bocamina; el encargado no sabe si envió. | Alta | A los 8 a 10 s, pasar a "guardado en el celular" y avisar "Señal débil: quedó guardado y se enviará solo". Va junto con D2 para no duplicar. |
| D2 | `store.tsx:294-303`, `src/server/acciones.ts:244-250`, `:276` | Si la conexión se cae después de que el servidor guardó, el registro se guarda como pendiente y se reenvía. Los despachos y novedades quedan dos veces. | Duplica toneladas despachadas y novedades de seguridad. | Alta | Enviar el `id` del pendiente (`pendientes.ts:60`) como clave idempotente, con columna única en `Despacho` y `NovedadTurno`. Ante una clave repetida, el servidor devuelve el registro existente. |
| D3 | `store.tsx:337-345` | Un pendiente rechazado (turno ya registrado, mina cerrada) se borra de la lista y solo queda un aviso de 3,8 s. | El dato del turno se pierde sin rastro, a menudo con el celular en el bolsillo. | Alta | Moverlo a una sección fija "No se pudieron enviar", con el motivo y las acciones Corregir y Descartar. |
| D4 | `store.tsx:319`, `registro-view.tsx:143-150` | "Enviar ahora" sin señal regresa sin decir nada. | El encargado insiste y cree que la página está dañada. | Media | Mostrar junto al botón "Sin señal todavía. Último intento: 14:32". |
| D5 | `registro-view.tsx:89` y `:160` | El texto dice "no cierre sesión". Los pendientes se guardan por usuario y sobreviven a la salida; el riesgo real es recargar o cerrar la página sin señal, porque no abre sin conexión. | Advierte del peligro equivocado. | Media | Cambiar a "Deje esta página abierta hasta que se envíe". |
| D6 | `src/components/ui/fields.tsx:66-69` | En el selector de turno, la opción elegida es blanca sobre `stone-100` (1,09:1), con una sombra leve. | Al sol no se distingue el turno elegido, y el turno define qué se guarda. | Alta | Elegida en `bg-tinta text-white`, o relleno dorado con ✓, con contraste de 3:1 o más. |
| D7 | `src/features/regalias/regalias-view.tsx:75-77` | El selector "Año" tiene una sola opción: es un control muerto. | En enero contabilidad no puede ver el cuarto trimestre del año anterior. | Alta | Llenarlo con los años que hay en los datos, o quitarlo. |
| D8 | `src/server/mapeo.ts:95-106`, `registro-view.tsx:324-326` | Las observaciones de producción se guardan (`schema.prisma:156`), pero el mapeo no las envía al navegador y ninguna pantalla las muestra. | El encargado escribe algo que nadie lee. | Media | Incluir `observaciones` en `aProduccion` y mostrarlas en "Registros por turno". |
| D9 | `registro-view.tsx:328`, `acciones.ts:186` | No se puede registrar un turno con 0 coches; el tablero pinta la mina como "sin registro". | Obliga a inventar datos o deja falsas alarmas para gerencia. | Media | Opción "Turno sin producción", con motivo ligado a una novedad, que cuente como registrado. |
| D10 | `registro-view.tsx:461` | "Enviar despacho" queda deshabilitado sin decir qué falta. | Con guantes y al sol, el encargado no sabe por qué no envía. | Media | Validar al enviar y marcar cada campo, o mostrar "Falta: cenizas, placa". |
| D11 | `registro-view.tsx:384-468` | El despacho no muestra lo ya registrado hoy, como sí lo hace la producción. El de acopio, además, no recibe despachos del servidor (`cargar-datos.ts:62-75`). | Los duplicados manuales no se notan. | Media | Reutilizar el resumen del día para los despachos, incluidos los pendientes, y enviar al encargado los del día. |
| D12 | `registro-view.tsx:476` | El tipo de novedad arranca en "Seguridad o accidente". | Quien no lo cambia infla las estadísticas de seguridad. | Media | Sin valor por defecto ("Elija el tipo") y obligatorio. |
| D13 | `src/features/tablero/tablero-view.tsx:68-121` | Las alertas que piden acción (registro pendiente, requerimientos de la ANM vencidos) quedan debajo de los indicadores y de la meta; en el celular, bajo el pliegue. | Gerencia ve primero cifras y después lo urgente. | Media | Poner las alertas justo después de los filtros. |
| D14 | `tablero-view.tsx:97-117` | La tarjeta de meta ignora el filtro de período y lo explica en letra de 12 px. | Confunde al comparar períodos. | Baja | Sacarla como sección "Este mes", fuera de los filtros. |
| D15 | `tablero-view.tsx:241-243`, tarjetas a comienzo de quincena | Muestra "0,0 t" y "—" sin decir que aún no hay registros. "No hay registros en este período." no propone nada. | El primer día de quincena el tablero parece una falla. | Baja | Texto "Aún no hay registros en esta quincena" y un botón "Ver quincena anterior". |
| D16 | `src/features/minas/mina-view.tsx:92-105` | Hay 7 pestañas; en el celular 4 quedan fuera de vista. | Las de finanzas casi no se descubren. | Media | Agruparlas (Operación, Personal, Finanzas) o mostrar un menú. |
| D17 | `src/features/minas/tab-nomina-margen.tsx:222` | Un ajuste financiero se borra con un toque, sin confirmar ni poder deshacer. | Se pierde un ajuste del margen por un toque. | Media | Pedir confirmación, o un aviso con Deshacer. |
| D18 | `src/features/usuarios/usuarios-view.tsx:87` | Una casilla de 16 px desactiva al usuario al instante y le cierra las sesiones. | Desactivación accidental de un encargado en turno. | Media | Confirmar y usar un interruptor más grande. |
| D19 | `usuarios-view.tsx:173` | La mina asignada arranca en "Acopio (todas las minas)". | Si se olvida cambiarla, se crea un usuario de acopio con acceso a despachos de todas las minas. | Media | Sin valor por defecto: obligar a elegir. |
| D20 | `src/features/minas/tab-produccion.tsx` con `periodo=todo` | Mientras llega el histórico, la gráfica queda en blanco (visto en el navegador). Solo un texto de 12 px en el selector dice "Cargando el histórico…". | Parece que no hay datos. | Baja | Mostrar un estado de carga en el área de la gráfica y de la tabla. |
| D21 | `src/components/charts.tsx:21-27` | Los colores de las gráficas están escritos a mano. El dorado `#a8822f` no coincide con `--color-marca`. | El tema se desvía con el tiempo. | Baja | Leer los colores de los tokens de `globals.css`. |
| D22 | `margen-view.tsx:97` | Dice "Toque una mina para ver su nómina", pero el enlace abre la pestaña Resumen. | Promete algo que no pasa. | Baja | Enlazar a `?pestana=nomina` con el mes elegido. |

---

## 3. Fase 2: celular (antislop-layoutmobile)

Se probó en 360, 390 y 768 px. **Pasa:**

- ninguna página se desborda hacia los lados;
- la barra inferior reserva su espacio (`--alto-barra`) y respeta la zona segura del celular;
- las cuadrículas se apilan;
- la navegación pasa a barra inferior con "Más".

| # | Archivo:línea | Qué pasa | Por qué importa | Gravedad | Corrección propuesta |
|---|---|---|---|---|---|
| M1 | `registro-view.tsx:575` y `:587` | Los botones + y − miden 35 × 48 px (medido): `w-12` se encoge porque el campo usa `w-full` y al botón le falta `shrink-0`. | Es el control más usado, con guantes. | Alta | Agregar `shrink-0` (o `min-w-12`) a los dos botones; mejor 56 px en registro. |
| M2 | `fields.tsx:67` | Los botones de turno miden 32 px de alto. | Por debajo de 44 px se tocan mal con guantes. | Alta | Altura de 44 a 48 px en registro (por ejemplo, un tamaño "lg" para `Segmented`). |
| M3 | `app-shell.tsx:88` y `:178` | La llave y Salir miden 36 × 36 y 32 × 36 px y están pegados. | Riesgo de cerrar sesión por error, que para el encargado con pendientes es peor (ver D5). | Media | 44 px, más separación, y confirmar la salida si hay pendientes. |
| M4 | `src/components/filtros.tsx:83-87` | El plegable de filtros del tablero mide 20 px de alto. | Difícil de tocar. | Media | Darle `min-h-11` y relleno. |
| M5 | `src/components/export-buttons.tsx` (`tamano="sm"`), `tab-personal.tsx:133` | Excel y PDF miden 32 px; el selector de estado del trabajador, 36 px. | Objetivos pequeños en el celular. | Baja | `md` en pantallas táctiles; selector de 44 px. |
| M6 | `registro-view.tsx:68-74`, `src/components/ui/tabs.tsx` | Las tres pestañas ocupan unos 490 px; en 360 a 390 px "Novedades de turno" queda tapada por la flecha (visto en el navegador). | Lo de seguridad y gases queda escondido para quien lo reporta. | Media | Etiquetas cortas ("Producción", "Despacho", "Novedad") o un selector de ancho completo en tres partes. |
| M7 | `src/components/ui/table.tsx:14` | Cada tabla tiene su propio scroll vertical de 560 px dentro de la página. | En el celular se siente como un scroll dentro de otro, y la tabla atrapa el dedo. | Media | Quitar `max-h` por debajo de `lg` (dejar solo el scroll lateral) o usar tarjetas en el celular. |
| M8 | `toast.tsx:42` | El aviso queda a 80 px del borde y puede tapar la barra Enviar fija de los administradores durante 3,8 s. | Bloquea el toque del botón principal. | Baja | Ubicarlo con `calc(var(--alto-barra) + …)` o mostrarlo arriba. |
| M9 | `registro-view.tsx:173-179` (BarraEnviar) | No hay `scroll-padding-bottom`: el último campo enfocado puede quedar detrás de la barra fija y del teclado (visto con "Destino"). | El campo que se escribe queda tapado. | Baja | `scroll-padding-bottom` igual a la altura de la barra en el formulario. |
| M10 | `app-shell.tsx:117` | Las etiquetas de la barra inferior usan 11 px. | Difíciles de leer al sol. | Baja | 12 a 13 px. |

---

## 4. Fase 3: accesibilidad y contraste (antislop-human)

Los contrastes se midieron con el verificador de la skill (`contrast-check.py`):

| Pareja | Contraste | Veredicto |
|---|---|---|
| Dorado `#c9a24a` sobre blanco | 2,40:1 | Falla para texto y para bordes, foco y subrayado (se pide 3:1) |
| Dorado sobre fondo crema `#f6f4ef` | 2,18:1 | Falla |
| Dorado sobre negro `#15120f` | 7,78:1 | Pasa |
| Texto negro sobre botón dorado | 7,78:1 | Pasa |
| `marca-fuerte` `#7d5e12` sobre blanco | 6,03:1 | Pasa: es el dorado para texto, foco y subrayados |
| `tinta-suave` `#57514a` sobre blanco | 7,83:1 | Pasa (el texto secundario está bien) |
| Borde de campo `#e7e3da` sobre blanco | 1,28:1 | Falla (contorno del campo) |
| Turno elegido, blanco sobre `stone-100` | 1,09:1 | Falla |
| Texto de ejemplo `#a6a09b` | 2,59:1 | Falla (es solo ejemplo, porque hay etiqueta) |
| Línea de peña `#a8a29e` en gráficas | 2,52:1 | Falla (objeto gráfico) |

| # | Archivo:línea | Qué pasa | Por qué importa | Gravedad | Corrección propuesta |
|---|---|---|---|---|---|
| A1 | `fields.tsx:5` | El borde de los campos está a 1,28:1. | Al sol no se ve dónde está el campo (WCAG 1.4.11). | Alta | Borde de al menos 3:1 en los campos, por ejemplo `stone-400` o `#8a8379`. |
| A2 | `fields.tsx:6` | Al enfocarse, el campo cambia el contorno por `outline-marca/20` (dorado al 20 %) y borde dorado (2,4:1). | El foco del teclado es casi invisible. | Alta | `focus-visible:outline-2 outline-marca-fuerte` con separación. |
| A3 | `button.tsx:23`, `tabs.tsx:62` | El foco de los botones y el subrayado de la pestaña activa usan el dorado claro (2,4:1 y 2,18:1). | Indicadores por debajo de 3:1. | Media | Usar `marca-fuerte` en esos dos lugares. El dorado claro queda para rellenos con texto negro. |
| A4 | `fields.tsx:60-72`, `tabs.tsx:51-64`, `dialog.tsx:45-50`, `menu-mas.tsx:55-61`, `tab-personal.tsx:246-258`, `app-shell.tsx:82-94` | Los botones propios no tienen estilo de foco; dependen del contorno fino del navegador. `Segmented` no se maneja con flechas como un grupo de opciones. | Foco inconsistente para teclado. | Media | Una clase de foco compartida y navegación con flechas en `Segmented`. |
| A5 | `fields.tsx:66-69` | Ver D6: el turno elegido está a 1,09:1. | Ver D6. | Alta | Ver D6. |
| A6 | `toast.tsx:32`, `:41` y `:49` | Los errores salen en un aviso que dura 3,8 s, con `aria-live="polite"` y el mismo ícono Info que una confirmación. | El lector de pantalla no los prioriza y al sol se pierden. | Media | Una variante de error con `role="alert"`, otro ícono, al menos 6 s y botón cerrar. Los errores del formulario, en una tarjeta fija junto al botón. |
| A7 | `registro-view.tsx:76-96` | "Guardado en el celular" y "Registro guardado" aparecen sin `role="status"`. | El lector de pantalla no anuncia el resultado del momento clave. | Baja | `role="status"` en la tarjeta de resultado. |
| A8 | `regalias-view.tsx:128`, `tablero-view.tsx:184` y `:229` | Mes pendiente (fondo ámbar) y meta atrasada o a tiempo (ámbar o verde) se distinguen solo por el color. | Excluye a quien no distingue colores. | Media | Agregar una marca de texto ("pend.", "atrasada") o un ícono, y la leyenda. |
| A9 | `charts.tsx:25` | La línea de peña está a 2,52:1. | Al sol la serie desaparece. | Baja | Un gris más oscuro (`#78716c`) o línea punteada. |
| A10 | `registro-view.tsx:87`, `:160` y `:305`, `fields.tsx:24` | Instrucciones importantes en letra de 12 px (sin señal, turno ya registrado, ayudas). | Legibilidad al sol. | Media | Mínimo 14 px para todo lo que pide una acción. |
| A11 | Botones en general (Tailwind 4) | Los botones muestran el cursor de flecha (medido: `cursor: default`), salvo `select`. | En el PC no parecen tocables (R-39 de antislop). | Baja | `button:not(:disabled), [role=tab] { cursor: pointer }` en `globals.css`. |
| A12 | `registro-view.tsx:575` y `:587` | Los dos contadores tienen los mismos nombres accesibles ("Restar uno", "Sumar uno"). | El lector de pantalla no sabe cuál es cuál. | Baja | "Restar un coche de carbón", "Sumar un coche de peña", etc. |
| A13 | `src/app/globals.css` (reduced-motion) | El corte global de animaciones congela también el ícono de carga. | Aceptable: el texto acompaña la carga. | Baja | Dejarlo; si se quiere, excluir el ícono que gira. |

---

## 5. Fase 4: interfaz genérica y rendimiento (antislop-ui)

**Sin señales típicas de IA:**

- no hay degradados, brillos ni vidrio esmerilado;
- no hay insignias decorativas ni cifras o testimonios inventados;
- el dorado se usa con medida, sin emoji y sin enlaces muertos.

Los íconos Lucide y la fuente Inter se justifican en modo Operate (ver sección 9).

**Rendimiento:**

- No se midió el sitio compilado: no hay cifras de Lighthouse ni de Core Web Vitals.
- En desarrollo, el HTML del tablero pesa 955 KB sin comprimir y 64 KB comprimido, porque lleva todos los datos de 6 meses.

| # | Archivo:línea | Qué pasa | Por qué importa | Gravedad | Corrección propuesta |
|---|---|---|---|---|---|
| U1 | `tablero-view.tsx` (estructura) | El tablero sigue la plantilla de panel por defecto (4 tarjetas, meta, gráfica, tabla) y lo urgente queda abajo. | La pantalla no se ordena por la decisión que toma gerencia. | Media | Ver D13: alertas primero, cifras después. |
| U2 | `src/components/ui/card.tsx:52` | La franja de color a la izquierda de cada `StatCard` significa una serie (carbón, despacho, marca), pero no tiene leyenda. | Si no se explica, es decoración. | Baja | Quitarla, o usar el mismo color que la serie en la gráfica con su leyenda. |
| U3 | `src/server/cargar-datos.ts:78-118`, `store.tsx:235-254` | Cada carga y cada actualización automática (cada 5 min) trae todos los datos del rol: producción y despachos de 6 meses, trabajadores e historial. | Con señal mala, más datos es más espera; para gerencia el PC lo aguanta. | Baja | Traer solo los cambios desde `actualizadoEn` (filtrando por fecha de modificación). |
| U4 | `acciones.ts:521-524`, `logo-empresa.tsx` | El logo se guarda como texto en la base (hasta 700 KB) y viaja en cada carga de datos y en cada actualización. | Peso repetido en cada visita. | Media | Guardarlo como archivo servido aparte, con caché. |
| U5 | `public/marca/carbotrans-emblema.png` (104 KB) | Se usa como ícono de 36 a 44 px; ya existe `carbotrans-emblema-192.png` (24 KB). | 80 KB de más en cada página. | Baja | Usar la versión de 192 px (o un SVG cuando el cliente lo entregue). |
| U6 | `logo-empresa.tsx:14-18`, `portada-marca.tsx:14-27` | Las imágenes no tienen `width` y `height` declarados. La portada, que es la imagen principal del inicio de sesión en el celular, no lleva `fetchpriority="high"`. | Pequeño riesgo de saltos de diseño y de carga lenta de la portada. | Baja | Declarar dimensiones y `fetchpriority="high"` en la portada. |
| U7 | `charts.tsx` en `tablero-view.tsx`, `tab-*.tsx` | Recharts se carga en las vistas que tienen gráficas. El registro del encargado no las usa, lo cual está bien. | Sin efecto en el encargado. | Informativo | Nada que hacer. |

---

## 6. Fase 5: textos y comentarios (antislop-copywriting y antislop-code)

**Textos de la interfaz.** Fue una revisión ligera, porque la app está en español:

- el registro es "usted" de forma constante;
- no hay palabras de moda ni promesas vacías;
- los mensajes de error son claros y en español.

| # | Archivo:línea | Qué pasa | Por qué importa | Gravedad | Corrección propuesta |
|---|---|---|---|---|---|
| T1 | `src/lib/permisos.ts:7` | El rol se llama "Encargado de registro"; en la mina y en el README se dice encargado de mina y encargado de acopio. | El usuario no se reconoce en el nombre. | Baja | Mostrar "Encargado de mina" o "Encargado de acopio" según tenga mina asignada o no. |
| T2 | `registro-view.tsx:89` y `:160` | "no cierre sesión" (ver D5). | Advierte del riesgo equivocado. | Media | "Deje esta página abierta hasta que se envíe." |
| T3 | `registro-view.tsx:306`, `acciones.ts:212` | "pida que lo corrijan" no dice a quién. | El encargado no sabe a quién acudir. | Baja | "Pídale al administrador que lo corrija." |
| T4 | `src/lib/datos/pendientes.ts:69` | "1 viajes" en la lista de pendientes. | Error visible. | Baja | Singular y plural, como en `registro-view.tsx:421`. |
| T5 | `src/features/minas/tab-regalias.tsx:55` | "Ver soporte" en realidad descarga el archivo. | La etiqueta no dice lo que pasa. | Baja | "Descargar soporte (PDF)". |
| T6 | `subir-nomina-dialog.tsx:113` | La descripción promete leer el Excel; solo se lee CSV (`:77` lo aclara después, en un aviso). | Promesa falsa al empezar. | Baja | "Archivo CSV (cédula; nombre; total). Con Excel, escriba el total a mano." |
| T7 | `tablero-view.tsx:92`, `tab-produccion.tsx:79`, `tab-resumen.tsx:178` | Términos internos: "persona efectiva" y "Rev.". Además, "Periodo" y "Período" aparecen mezclados. | Lenguaje de sistema e inconsistencia. | Baja | "persona bajo tierra", "Revisión", y siempre "Período". |
| T8 | `acciones.ts:103` | Si zod no trae un mensaje propio, sale "Revise los datos del formulario." o el mensaje en inglés de zod (por ejemplo, en `anio`, `mes` y `trimestre`). | No dice qué campo falla. | Baja | Mensajes propios en todos los esquemas. |
| T9 | Varias tablas (`formato.ts:12-19`) | La raya larga "—" marca la celda sin dato. | La regla R-02 de antislop prohíbe la raya larga en todo texto (ver sección 9). | Baja | Mantenerla en tablas numéricas y agregar el texto oculto "sin dato" para el lector de pantalla. |

**Comentarios del código (antislop-code).** Son buenos: hay 478 líneas de comentario en español que explican el porqué (decisiones, casos límite, seguridad). No hay comentarios que repitan el código, numeren pasos, prometan tareas vagas ni usen emoji.

| # | Archivo:línea | Qué pasa | Por qué importa | Gravedad | Corrección propuesta |
|---|---|---|---|---|---|
| C1 | 33 encabezados, por ejemplo `acciones.ts:66`, `calculos.ts:38`, `store.tsx:229` | Separadores decorados con rayas (`// ── Margen ──────`). | Es el patrón "Decorative Separators" de la skill. Ayudan a navegar los archivos largos. | Baja | Dejar una sola línea simple (`// Margen`); en `acciones.ts`, mejor dividir el archivo (ver Q6). |
| C2 | `src/lib/calculos.ts:272-277` | El encabezado "Regalías en pesos" y la función `valorRegalia` siguen ahí, aunque el README dice que ya no se muestran valores en pesos; solo la usan las pruebas. | Comentario y código desactualizados. | Baja | Quitar la función y su prueba, o anotar para qué se conserva. |
| C3 | `permisos.ts:35` | "con que se calculan las regalías en pesos" ya no es cierto. | Comentario desactualizado. | Baja | Actualizarlo. |

---

## 7. Fase 6: calidad y errores del código (thermos)

**Primera pasada (manual):** en la primera sesión thermos no se pudo ejecutar, porque la skill solo se activa cuando el usuario escribe `/thermos`. Se hizo una revisión manual de la rama contra `main` (33 archivos, +1196 / −349) y de `src/server/acciones.ts` completo. De ahí salen Q1 a Q10.

**Segunda pasada (thermos):** Jhon escribió `/thermos` el 4 de diciembre de 2026. Se lanzaron sus dos revisores en paralelo sobre el mismo diff del commit `64e8083`:

- **Revisor de errores y riesgos** (`thermo-nuclear-review-subagent`): errores, cambios que rompen, seguridad, migraciones y la cola sin señal.
- **Revisor de calidad** (`thermo-nuclear-code-quality-review-subagent`): estructura, duplicación, tamaño de archivos y abstracciones.

Ninguno de los dos pudo cargar su guía oficial (`SKILL.md`), porque está marcada con `disable-model-invocation: true` y solo se activa si el usuario la pide por su nombre. Los dos trabajaron con los criterios de respaldo de su propia definición de agente, que siguen la misma intención. Los hallazgos son concretos y los más importantes se comprobaron después en el código (marcados con ✓ en las tablas). Ninguno de los dos modificó archivos.

**Tercera pasada (guía oficial de errores y riesgos):** el 4 de diciembre, Jhon escribió `/thermo-nuclear-review`, con lo que se cargó la guía oficial. Con ella se repitió la revisión de errores y riesgos sobre todo el diff, sin subagentes, y se siguió cada hallazgo hasta el final en el código. Esa pasada corrigió dos gravedades (Q11 y Q13). Ver la sección 7.4.

**Cuarta pasada (guía oficial de calidad):** el 5 de diciembre, Jhon escribió `/thermo-nuclear-code-quality-review`. Con esa guía se rehízo la revisión de calidad, que reemplaza la versión anterior de la sección 7.3.

**Veredicto de thermos** (solo sobre lo que cambió en la rama; los problemas de seguridad que ya existían están en la sección 8): sin errores que rompan la aplicación, sin problemas de seguridad nuevos y sin cambios que impidan a otro desarrollador correr el proyecto. Queda un hallazgo medio (Q12) y varios bajos. Las migraciones copian bien todas las columnas, la cola sin señal acepta los despachos guardados con el formato anterior (sin `placa`), los permisos de las novedades están bien y el tipo de carbón es coherente en todas las capas. En calidad, la guía oficial no aprueba el cambio tal como está: las reglas del estado de mina quedaron repartidas por las pantallas (Q18 + Q19) y hay lógica en la capa equivocada (Q23). Ver la sección 7.3.

**Estado de la rama:** `tsc --noEmit` y `eslint` sin errores; Vitest con 62 de 62 pruebas aprobadas. El revisor de errores también comprobó con `prisma migrate status` y `prisma migrate diff` que el esquema coincide con las migraciones, y que en `prisma/dev.db` ya no quedan minas con estados viejos.

### 7.1 Primera pasada: revisión manual

| # | Archivo:línea | Qué pasa | Por qué importa | Gravedad | Corrección propuesta |
|---|---|---|---|---|---|
| Q1 | `acciones.ts:244-250`, `:276`, `store.tsx:294-303` | Ver D2: despachos y novedades no tienen clave idempotente. La producción se salva porque el turno es único (`sinRepetidos`). | Datos duplicados en la operación. | Alta | Ver D2. |
| Q2 | `margen-view.tsx:36-44` | `total.nomina` suma solo las minas con nómina, pero `ingresos` suma todas. El margen y su porcentaje salen inflados sin aviso. | Contabilidad toma decisiones con un margen falso. | Alta | Calcular solo sobre las minas con nómina, o marcar "Parcial: faltan N nóminas". |
| Q3 | `subir-nomina-dialog.tsx:32` | `replace(/[$\s.]/g, "")` borra todos los puntos antes de cambiar la coma: "1500000.50" pasa a 150000050. | La nómina queda 100 veces más alta. | Alta | Detectar el separador decimal por la posición del último punto o coma; avisar las cifras fuera de lo normal; agregar una prueba en `exportar.test.ts` o en una prueba nueva. |
| Q4 | `acciones.ts:104` | Todo `P2025` (registro no encontrado) se traduce como "Otra persona cambió este registro". Por ejemplo, `cambiarPrecioTonelada` con una mina inexistente. | Mensaje falso que confunde. | Baja | Usar ese mensaje solo en las actualizaciones con `revision`; en los demás casos, "El registro ya no existe". |
| Q5 | `acciones.ts:274-276` frente a `registro-view.tsx:46` | El servidor acepta novedades en minas abandonadas; la pantalla no. | Las reglas de negocio quedan solo en la interfaz. | Baja | Revisar `mina.estado !== "ABANDONO"` en `registrarNovedad`. |
| Q6 | `src/server/acciones.ts` (735 líneas) | Un solo archivo con todas las acciones; cada una repite el patrón `conPermiso` y zod, lo cual es coherente. | Cuesta revisarlo y es fácil olvidar un permiso al agregar una acción. | Baja | Dividirlo por área (`acciones/registro.ts`, `acciones/finanzas.ts`, `acciones/usuarios.ts`) y agregar una prueba que recorra las acciones exportadas y verifique que todas pasan por `conPermiso`. |
| Q7 | `cargar-datos.ts:70` | El encargado de mina recibe 7 días de novedades, pero puede registrar hasta 60 días atrás. La lista "Novedades ya registradas" sale vacía en fechas viejas. | Novedades repetidas sin darse cuenta. | Baja | Cargar las novedades de los mismos 60 días que la producción. |
| Q8 | `prisma/migrations/20261201022847_titulos_minas_novedades/migration.sql` | Borra la columna `salario` de `Trabajador`. | Está previsto según el README, pero la información se pierde en cualquier base con datos. | Media (por validar) | Respaldar esa columna antes de migrar una base con datos reales. |
| Q9 | README, sección "Pasar a producción", y `scripts/preparar-mysql.mjs:12` | El plan es borrar las migraciones de SQLite y crear unas nuevas para MySQL. Desde ahí, el desarrollo (SQLite) y la producción (MySQL) tienen historiales distintos. | Cada cambio de esquema habrá que hacerlo dos veces y pueden divergir. | Media | Desarrollar también contra MySQL local (ya probado el 30 de noviembre) y usar un solo historial de migraciones. |
| Q10 | `acciones.ts:398-433` | `subirNomina` busca y después crea, sin transacción: dos cargas a la vez del mismo mes chocan con la restricción única y devuelven un error genérico. | Raro, pero el mensaje no ayuda. | Baja | `upsert`, o atrapar `P2002` con un mensaje claro. |

### 7.2 Segunda pasada: thermos, errores y riesgos

Thermos confirmó por su cuenta cuatro hallazgos de la primera pasada:

- **Q1:** las novedades sin señal pueden quedar dos veces; `NovedadTurno` no tiene clave única.
- **Q5:** el servidor acepta novedades en minas abandonadas. Lo marcaron los dos revisores. ✓
- **Q7:** 7 días de novedades cargados frente a 60 días permitidos. El revisor añade que la lista "ya registradas" tampoco muestra las novedades que siguen en la cola sin señal.
- **Q8:** la migración borra `salario` para siempre; respaldar antes de migrar una base real.

Hallazgos nuevos:

| # | Archivo:línea | Qué pasa | Por qué importa | Gravedad | Corrección propuesta |
|---|---|---|---|---|---|
| Q11 | `prisma/migrations/20261201022847_titulos_minas_novedades/migration.sql:56-57`, `scripts/preparar-mysql.mjs:12`, `src/server/mapeo.ts:76` ✓ | La conversión de los estados viejos de mina (`PROYECTO`, `SUSPENDIDA`, `DEPOSITO`) solo está escrita a mano en la migración de SQLite. El paso documentado para MySQL borra `prisma/migrations` y genera migraciones nuevas, que solo traen cambios de esquema. Además, `aMina` pasa el estado tal cual (`m.estado as EstadoMina`), sin revisarlo. Lo mismo pasa con `tipoCarbon` (`mapeo.ts:80`) y el tipo de novedad (`mapeo.ts:126`). | En una base MySQL con datos anteriores a este commit, una mina con estado viejo: sale sin etiqueta ni color; rechaza producción (antes `PROYECTO` sí producía) y despachos; y el formulario de edición no la deja guardar, porque zod rechaza el estado viejo. El administrador no puede editarla hasta cambiarle el estado a mano. Lo encontraron los dos revisores. | Baja (antes Alta; corregida en la sección 7.4) | Poner los `UPDATE` de conversión en un script o en los pasos de MySQL del README. Validar los valores en `mapeo.ts` con `z.enum` y traducir los estados viejos a los nuevos en vez de pasarlos tal cual. Relacionado con Q9. |
| Q12 | `src/features/minas/tab-novedades.tsx:68`, `registro-view.tsx:473` ✓ | El botón "Registrar novedad" de la ficha de una mina enlaza a `/registro?tipo=novedad` sin decir qué mina. El formulario arranca en la primera mina de la lista. No existe acción para corregir ni borrar una novedad. | Un administrador en La Vega → Novedades puede guardar un incidente de gases bajo Monserrate, y la aplicación no permite arreglarlo. A los encargados no les pasa porque tienen una sola mina. | Media | Pasar `&mina=<id>` en el enlace y usarlo para elegir la mina. Agregar una corrección o borrado de novedades para administración, con motivo, como en las demás correcciones. |
| Q13 | `acciones.ts:633`, `cargar-datos.ts` | Las observaciones de trabajador invitan a escribir "restricciones médicas". La acción `editarObservacionesTrabajador` copia el texto completo en `Actividad`, donde queda aunque la observación se borre después. Todos los roles que no son encargados, incluidas Gerencia y Contabilidad, reciben las observaciones. | Son datos de salud, sensibles según la Ley 1581 de 2012. | Baja (antes Media; corregida en la sección 7.4). Sigue pendiente la decisión de producto. | Decidir quién puede verlas. Como mínimo, no copiar el texto en `Actividad` (anotar solo "editó observaciones de X") y enviarlas solo a los roles que las necesitan. |
| Q14 | `acciones.ts:302` | La placa del despacho es obligatoria en el formulario, pero `corregirDespacho` solo acepta viajes, toneladas y cenizas. | Una placa mal escrita no se puede corregir. | Baja | Agregar `placa` a la corrección de despachos. |
| Q15 | `acciones.ts:559` y `:570` ✓ | Crear o editar un título siempre pone `nombre` en "Título <código>". La semilla usa nombres como "Contrato de concesión 867T", que se pierden al editar. | Hoy `nombre` no se muestra en ninguna pantalla, así que no se ve el efecto, pero el dato guardado se pierde. | Baja | Quitar la columna `nombre` si ya no se usa, o no sobrescribirla al editar. |
| Q16 | `regalias-view.tsx:170` ✓ | El panel de precios base guarda el tipo de carbón en `useState(tipoInicial)` y no lo actualiza al cambiar de título. | Al pasar de un título térmico a uno metalúrgico, el panel sigue mostrando los precios del tipo anterior. | Baja | Reiniciar el estado al cambiar `tipoInicial` (por ejemplo, con `key={tipoInicial}` en el componente). |
| Q17 | Despliegue | Las bases existentes no reciben precios base para `METALURGICO` ni `ANTRACITA`; la semilla no corre en producción. | Una mina que pase a esos tipos muestra "Pendiente" hasta que un administrador cargue cada trimestre. La app lo maneja bien, pero hay que avisarlo. | Baja | Nota en los pasos de despliegue del README. |

### 7.3 Calidad del código: guía oficial `thermo-nuclear-code-quality-review`

**Cómo se hizo:** el 5 de diciembre, Jhon escribió `/thermo-nuclear-code-quality-review`, con lo que se cargó la guía oficial. Con ella se revisó todo el diff del commit `64e8083`, sin subagentes, y se comprobó cada punto en el código. Esta sección reemplaza la versión anterior de la 7.3, que hizo el revisor de calidad sin la guía. Los números Q18 a Q26 se conservan porque el plan los cita. Ahora se ordenan y califican según la guía, y se agregan Q27 a Q29. No se modificó ningún archivo del proyecto.

**Veredicto: no se aprueba así.** La aplicación funciona y ningún archivo pasa de 1.000 líneas. Pero el cambio cae en dos de los bloqueos que define la guía:

- **Reglas de negocio repartidas por las pantallas:** las reglas del estado de la mina están en varias listas sueltas y además en comparaciones escritas directamente en tres pantallas (Q18, Q19).
- **Lógica en la capa equivocada, duplicando helpers que ya existen:** etiquetas y reglas en `calculos.ts`, y la mano de obra calculada dentro de un componente cuando `margenDeMina` ya hace esa búsqueda (Q23).

Hay un cambio de estructura que elimina la mayor parte de esto (Q18 y Q19 juntos).

**Tamaño de los archivos** (antes → después del commit):

| Archivo | Líneas |
|---|---|
| `acciones.ts` | 668 → 735 |
| `registro-view.tsx` | 471 → 593 (+26 %) |
| `store.tsx` | 369 → 393 |
| `calculos.ts` | 279 → 315 |
| `tab-personal.tsx` | 260 → 339 |
| `formularios.tsx` | 151 → 195 |

Ninguno pasa de 1.000 líneas, pero `registro-view.tsx` y `acciones.ts` crecen en la dirección equivocada (Q21, Q22).

Gravedad en esta sección: **media** = bloqueo según la guía o error ya causado por la estructura; **baja** = mantenimiento.

| # | Archivo:línea | Qué pasa | Por qué importa | Gravedad | Corrección propuesta |
|---|---|---|---|---|---|
| Q18 + Q19 | `types.ts:10`, `calculos.ts:40-53`, `estado-mina.tsx` (`TONO`), `mina-view.tsx:27-43` (`AVISO_ESTADO`), `margen-view.tsx:33`, `registro-view.tsx:46`, `formularios.tsx:147` ✓ | El significado de cada estado de mina se arma con 7 piezas: tipo, orden, etiquetas, `ESTADOS_CON_PRODUCCION`, `ESTADOS_CON_DESPACHO`, colores y avisos. Aun así, tres reglas no están en ninguna de ellas, sino escritas en las pantallas: `!== "ABANDONO"` para el margen, `!== "ABANDONO"` para las novedades y `=== "ACTIVA"` para el aviso "Sin producción". Lo mismo, en menor escala, con el tipo de novedad (orden y etiquetas en `calculos.ts`, colores en `tab-novedades.tsx`) y el tipo de carbón (en `regalias.ts`). | Es la "lógica de negocio repartida por código ajeno" que la guía trata como bloqueo. Ya produjo un error: la pantalla bloquea novedades en minas abandonadas y el servidor no (Q5). | Media (bloqueo de la guía) | **Cambio de estructura principal:** un módulo `src/lib/estado-mina.ts` con un solo registro `ESTADOS_MINA` (etiqueta, tono, `produce`, `despacha`, `novedades`, `enMargen`, aviso) escrito `as const satisfies Record<…>`. De ahí se derivan el tipo `EstadoMina` y una función `permite(estado, "despacha")` que usan el servidor y las pantallas. Desaparecen las 7 piezas y las 3 comparaciones sueltas. Hacer lo mismo con el tipo de novedad (con su tono) y el tipo de carbón (con una etiqueta corta; ver Q24). |
| Q23 | `tab-nomina-margen.tsx:146-148`, `consultas.ts:76-86`, `regalias-view.tsx` (`PreciosBase`), `pendientes.ts` ✓ | Lógica en la capa equivocada: `ParametrosMargen` vuelve a buscar la nómina del mes y la producción, cuando `margenDeMina` ya busca esa nómina. `PreciosBase` repite a mano la búsqueda de `precioBaseDe`, una función creada en este mismo cambio. Las etiquetas y reglas viven en `calculos.ts`, que es el módulo de cálculos, por lo que `pendientes.ts` (la cola sin señal) importa los cálculos solo para leer una etiqueta. | Duplica funciones que ya existen y reparte el mismo cálculo en dos capas; las cifras pueden salir distintas en dos pantallas. | Media (bloqueo de la guía) | Agregar `toneladasCarbon` y `manoDeObraPorTonelada` a `Margen` dentro de `margenDeMina`, de modo que la pantalla solo muestre. Usar `precioBaseDe` en `PreciosBase`. Sacar etiquetas y reglas de `calculos.ts` al módulo de catálogos (Q18 + Q19). Agregar `novedadesDe(datos, minaId, rango)` a `consultas.ts` para las dos pantallas que filtran y ordenan novedades. |
| Q27 | `acciones.ts:138-139`, `:261` y `etiquetaEstado`; `mapeo.ts:76`, `:80` y `:126` ✓ | Conversiones de tipo y respaldo silencioso: las listas se convierten para pasarlas a zod, y la de novedades (`as [string, ...string[]]`) pierde el tipo. `etiquetaEstado = (e: string) => ETIQUETA_ESTADO_MINA[e as EstadoMina] ?? e` tapa con un respaldo un valor que no debería llegar. Existe porque `mapeo.ts` hace `as EstadoMina`, `as TipoCarbon` y `as TipoNovedad` sin validar. | La guía pide definir el límite en vez de taparlo con respaldos. Es la causa de fondo de Q11. | Media | Listas `as const` como fuente del tipo (Q18 + Q19); `z.enum(LISTA)` directo en `acciones.ts`; validar una sola vez en `mapeo.ts`. Así desaparecen las conversiones y `etiquetaEstado`. |
| Q22 | `acciones.ts:181-184` y `:269-272`; `:187`, `:239` y `:274` ✓ | `registrarProduccion` y `registrarNovedad` copian el control de alcance del encargado. Las tres acciones de registro repiten "buscar la mina, que exista, revisar su estado", y la tercera olvidó revisar el estado (Q5). | Controles copiados que ya se separaron entre sí. | Media | Una sola función, por ejemplo `minaParaRegistrar(u, minaId, "novedades")`, que revise alcance, existencia y regla con `permite()`. Cada acción queda en validar, llamar a esa función y guardar. Después, dividir `acciones.ts` por área (Q6). |
| Q20 | `store.tsx:48-72` ✓ | `enviarRegistro` y `agregarRegistro` son dos `switch` sobre el mismo tipo de registro. El segundo pierde el tipo y necesita `dato as ProduccionTurno/Despacho/NovedadTurno`. | Conversiones evitables, y dos lugares que hay que tocar juntos por cada tipo nuevo. | Baja | Una sola función que envía y devuelve el cambio a aplicar, con el tipo correcto en cada caso. Por ejemplo: `case "novedad": return aplicar(await servidor.registrarNovedad(p.entrada), (n, d) => ({ ...d, novedades: [...d.novedades, n] }))`. Desaparecen el segundo `switch` y las tres conversiones. |
| Q21 | `registro-view.tsx` (`FormNovedad`, `:470-555`) ✓ | El archivo creció un 26 %. `FormNovedad` copia de `FormProduccion` el estado de mina, fecha y turno, el envío (`setGuardando` → `registrarOGuardar` → `onEnviado`) y el bloque "Turno". | Va camino a las 1.000 líneas con tres formularios en un archivo. | Baja | Dividir antes de seguir creciendo: `registro/form-produccion.tsx`, `form-despacho.tsx` y `form-novedad.tsx`, más un hook `useEnvioRegistro` y un componente `<CabeceraTurno>`. |
| Q28 | `calculos.ts:275` (`valorRegalia`), `regalias.ts:7` (`TASA_REGALIA_CARBON`), `calculos.test.ts`; columna `Titulo.nombre` (`acciones.ts:559` y `:570`, `mapeo.ts:65`) ✓ | Código para borrar: `valorRegalia` y `TASA_REGALIA_CARBON` quedaron sin uso en la aplicación y solo los mantienen las pruebas. `Titulo.nombre` es un dato derivado (`Título ${codigo}`) que ninguna pantalla muestra, y este cambio agrega un segundo lugar donde se escribe. | La guía prefiere borrar a mantener. Incluye C2 y Q15. | Baja | Borrar `valorRegalia`, la tasa y sus pruebas. Quitar la columna `nombre` de `Titulo` con una migración. |
| Q24 | `regalias-view.tsx` (`x === "METALURGICO" ? "Metalúrgico" : …`), `tab-regalias.tsx` (`.toLowerCase()`) | Caso especial para acortar una etiqueta, y frases que dependen de cómo estén escritas las etiquetas. | Caso especial en vez de dato. | Baja | Etiqueta corta en el catálogo del tipo de carbón. |
| Q29 | `subir-nomina-dialog.tsx` (`total`, `personas` y lo que se muestra), `tab-personal.tsx:146-160` | El diálogo de nómina pregunta tres veces `filasArchivo ? … : …`. La tabla de personal dibuja `BotonObservaciones` dos veces por fila (celular y PC) y usa `colSpan={6}` escrito a mano. | Condiciones repetidas sobre el mismo modo. | Baja | En la nómina, un estado con dos formas (`{ modo: "csv", filas }` o `{ modo: "manual", total, personas }`). En personal, una sola celda de observaciones que se adapte al ancho. |
| Q25 | `calculos.test.ts` | Solo `manoDeObraPorTonelada` recibió pruebas nuevas. Faltan para `precioBaseDe`, las reglas por estado, `describirPendiente` con novedades y la unión con el histórico de novedades. | Lo nuevo no está protegido contra regresiones. | Baja | Con el modelo de Q18 + Q19, las reglas por estado se prueban en una sola tabla. |
| Q26 | `prisma/datos-ejemplo.ts:89`, `:232`, `:273` y `:501`; `formularios.tsx` (`MODALIDADES`); `acciones.ts:626` | Detalles: comentario "solo térmico" desactualizado; el bloque `NOVEDADES` quedó bajo el comentario "Regalías"; un contador global `placasUsadas`; `MODALIDADES` es una lista del negocio dentro de un archivo de pantalla, y la modalidad de la semilla no coincide con ninguna; `observacionesTrabajador` se declara después de usarse; la placa pide 3 letras en el navegador y ninguna en el servidor. | Desorden menor. | Baja | Corregirlos al pasar por esos archivos. |

**Lo que está bien:**

- Los campos nuevos llegan completos a todas las capas: esquema, migración, `mapeo`, tipos, entradas, `store` y pantallas.
- `describirPendiente` pasó de una condición en línea a un `switch` completo.
- `esquemaTitulo` se comparte entre crear y editar.
- `TituloDialog` une crear y editar sin agregar modos raros.

**Orden recomendado:**

1. El modelo de estado de mina y los catálogos (Q18 + Q19) junto con la validación en `mapeo.ts` (Q27). Eliminan la mayor parte de lo demás y cierran Q5.
2. Los controles del servidor (Q22) y la mano de obra dentro de `margenDeMina` (Q23).
3. Dividir `registro-view.tsx` (Q21) y unir los `switch` de `store.tsx` (Q20).
4. Borrar el código sin uso (Q28) y lo menor (Q24, Q25, Q26, Q29).

### 7.4 Tercera pasada: guía oficial `thermo-nuclear-review`

**Cómo se hizo:**

- Se leyó completo el diff de la rama contra `main`: esquema, migraciones, scripts, servidor, `src/lib` y todas las pantallas cambiadas.
- Cada hallazgo se comprobó en el código antes de anotarlo, como pide la guía ("nunca presentar hallazgos con la investigación sin terminar").
- No se modificó ningún archivo del proyecto.
- La guía pide revisar los comentarios del PR (BugBot u otros revisores) si hay hallazgos medios o altos. No se pudo: la rama no está en GitHub (solo existen `main` y otra rama de Claude en los remotos) y `gh` no está instalado.

**Veredicto:** no hay errores graves. No se encontraron:

- problemas de seguridad;
- funciones existentes que se rompan;
- cambios que impidan a otro desarrollador correr el proyecto;
- funciones que se escapen de un permiso.

Queda un hallazgo medio (Q12) y varios bajos.

**Gravedades corregidas.** La guía pide no inflar la gravedad. Al seguir los casos hasta el final, dos hallazgos de la segunda pasada bajan:

| # | Antes | Ahora | Por qué |
|---|---|---|---|
| Q11 | Alta | Baja | El paso a producción del README crea la base MySQL desde cero: borra las migraciones de SQLite, genera una migración "inicial" y aplica `prisma migrate deploy` sobre una base vacía. No hay hoy ninguna base MySQL con datos reales que se quede sin convertir. La única base MySQL con datos es la de prueba local, y al regenerar sus migraciones Prisma pide reiniciarla de todas formas. Queda como riesgo para el futuro: cuando exista producción, las conversiones de datos escritas a mano en migraciones de SQLite no pasarán solas a MySQL (ver Q9), y `mapeo.ts` no protege contra valores desconocidos. |
| Q13 | Media | Baja | El registro de actividad solo lo ven los administradores (`puedeVerActividad = puedeGestionarUsuarios`), que igual pueden ver y editar las observaciones. Que Gerencia y Contabilidad vean las observaciones en la lista de personal es lo que describe el README. Lo que queda es menor: el texto copiado en Actividad no se borra cuando se borra la observación. La decisión sobre datos de salud sigue siendo de Jhon. |

**Confirmados con la guía oficial:**

- **Q12 (media):** el enlace no lleva la mina, `registro-view.tsx` no lee ningún parámetro de mina, el formulario arranca en `minas[0]` y en el código de la aplicación no existe ninguna actualización ni borrado de `novedadTurno`.
- **Bajos:**
  - Q5: el servidor acepta novedades en minas abandonadas.
  - Q1 aplicado a novedades: pueden quedar duplicadas si la señal se cae después de guardar.
  - Q7: 7 días de novedades cargados frente a 60 permitidos.
  - Q14: `corregirDespacho` no acepta la placa.
  - Q15: el nombre del título se sobrescribe al editar; `titulo.nombre` no aparece en ninguna pantalla.
  - Q16: el panel de precios base no se reinicia al cambiar de título.

**Q8 (borrado de `salario`)** y la eliminación del botón "Usar salarios de referencia" no se cuentan como hallazgos de esta pasada. La guía pide no reportar lo que la rama rompe a propósito cuando el cambio está acotado, y el README lo documenta ("Ya no se guarda un costo mensual por trabajador"). El respaldo antes de migrar una base real sigue siendo buena práctica.

**Revisado y sin problema:**

- **Permisos:**
  - `editarTitulo` y `editarObservacionesTrabajador` exigen administrador (`puedeEditar`).
  - `registrarNovedad` exige `puedeRegistrar` y limita al encargado a su mina.
  - El encargado de acopio no puede registrar novedades.
  - Gerencia y Contabilidad no pueden registrar nada.
  - La carga inicial del encargado trae solo las novedades de su mina.
  - El histórico exige `puedeConsultar`.
- **Exportar a Excel:** no permite inyectar fórmulas con una descripción de novedad, porque `write-excel-file` guarda las celdas como texto, no como fórmulas.
- **Precios base:** el `upsert` usa la clave única nueva (`anio_trimestre_tipoCarbon`), y ahora también se valida el año.
- **Migraciones:**
  - las tablas reconstruidas copian todas las columnas;
  - `Mina_tituloId_idx` se vuelve a crear;
  - `tipoCarbon` toma `TERMICO` por defecto, que coincide con los precios que ya existían.
- **Cola sin señal:** acepta los despachos guardados antes del cambio, que llegan sin placa.
- **Semilla:** borra `NovedadTurno` antes que `Mina`, y las minas de las novedades de ejemplo existen.
- **MySQL:** `preparar-mysql.mjs` da tipo `TEXT` a `observaciones` y a `descripcion`. Los demás textos nuevos caben en 191 caracteres: placa 60, modalidad 120.
- **Pestaña del registro en la dirección (`?tipo=`):** solo acepta los tipos permitidos para el usuario. El encargado de acopio que abra `?tipo=novedad` vuelve a despachos.
- **Mano de obra por tonelada:** el mes elegido siempre cae dentro de los 6 meses que se cargan al entrar, que empiezan el día 1, así que no hay meses cortados a la mitad.

---

## 8. Fase 7: seguridad (security-audit, auditoría completa)

**Cómo se hizo:**

- Fue revisión de código fuente únicamente: no existe un entorno aislado (sin red, con variables y escritura restringidas), así que no se ejecutó el proyecto para esta fase. Lo que depende de Hostinger va marcado **por validar**.
- No se crearon los archivos del modo completo de la skill (`findings.json`, `coverage-ledger.json`, etc., fuera del repositorio) ni se lanzaron sus oleadas de agentes, porque el brief permite crear un solo archivo. Por eso la cobertura es de una pasada y no agota el proyecto.
- La skill pide no dar gravedad a lo que está "por validar". Aquí se da una gravedad propuesta, porque el brief la exige en cada hallazgo.

**Lo que está bien:**

- **Sesiones:** token aleatorio de 32 bytes, guardado como hash SHA-256 en la base; cookie `httpOnly`, `secure` en producción y `sameSite=lax`. Se borran al salir, al desactivar al usuario y al cambiar la contraseña.
- **Cada acción del servidor revisa la sesión y el rol** y valida con zod. El encargado de mina solo registra en su mina.
- **Inicio de sesión:** las contraseñas usan bcrypt. Se compara contra un hash falso si el correo no existe, y el mensaje de error es el mismo en todos los casos.
- **PDF de soportes:** se valida por su contenido (`%PDF-`) y su tamaño, se descarga como adjunto con `nosniff` y `no-store`, y solo lo ve quien puede consultar.
- **Cabeceras:** CSP, `frame-ancestors 'none'`, HSTS en producción, `nosniff` y `Referrer-Policy`.
- **Código y repositorio:**
  - no hay `dangerouslySetInnerHTML` ni `eval`;
  - `.env` y `prisma/dev.db` están ignorados por git y nunca se subieron;
  - las acciones del servidor tienen la protección de origen que trae Next.js.

| # | Archivo:línea | Qué pasa | Por qué importa | Gravedad | Corrección propuesta |
|---|---|---|---|---|---|
| S1 | `prisma/seed.ts:29-37`, `package.json` (`db:seed`, `db:reiniciar`) | La semilla se bloquea solo si `NODE_ENV=production` (que la terminal no define) o si la base no está en `localhost`. En Hostinger la base de MySQL suele estar en `localhost`. | Si alguien corre `npm run db:seed` en el servidor: se crearían en producción las 8 cuentas de prueba, cuyas contraseñas (incluida la del superadministrador) están publicadas en el repositorio público. Con `--reiniciar`, se borrarían los datos reales. | Crítica (por validar: depende de dónde esté la base en Hostinger) | Exigir una variable explícita (por ejemplo `PERMITIR_SEMILLA=1`) y comprobar que el nombre de la base sea uno de prueba conocido. Mejor aún, que la semilla se niegue si en la base existe un usuario que no sea de `@carbotrans.test`. Además, sacar las contraseñas de `USUARIOS-DE-PRUEBA.md` del repositorio público o cambiarlas. |
| S2 | `src/server/auth.ts:26-29` | La IP del cliente se toma del primer valor de `x-forwarded-for`, que manda el propio cliente. Detrás de un proxy que agrega su valor al final, el atacante pone una IP distinta en cada intento. | El bloqueo por IP (20 intentos) queda anulado, y se puede bloquear la IP de otra persona. | Alta (por validar: cómo pasa la IP el proxy de Hostinger) | Tomar el valor que pone el proxy de confianza (el último, o el número de saltos conocido) o la cabecera propia del hosting; documentarlo en el README. |
| S3 | `auth.ts:36-44` y `:57-66` | `registrarFallo` lee y luego escribe, sin operación atómica. Varias peticiones a la vez con el mismo correo leen el mismo número y suman uno. | Con muchos intentos simultáneos, el límite de 5 por correo no frena la adivinación de contraseñas. | Alta (lógica confirmada en el código, sin ejecutar) | Incremento atómico (`update` con `fallos: { increment: 1 }` dentro de una transacción) y bloqueo según el valor devuelto; contar antes de comparar con bcrypt. |
| S4 | `auth.ts:57-66` | Cualquiera que conozca un correo puede bloquearlo 10 minutos con 5 intentos, una y otra vez. Los correos son predecibles (`lavega@…`). | Un encargado que cerró sesión no podría volver a entrar. Las sesiones duran 14 días, lo que reduce el efecto. | Media | Combinar correo e IP para bloquear, o pedir un retraso creciente en vez de un bloqueo total. |
| S5 | `next.config.ts:9` | `script-src 'self' 'unsafe-inline'` también en producción. | Si algún día aparece una inyección de HTML, la CSP no la frena. Hoy no se encontró ninguna. | Media | CSP con nonce generado en `src/proxy.ts` (Next 16 lo soporta; ver `node_modules/next/dist/docs/` sobre CSP antes de cambiarlo) y quitar `'unsafe-inline'` de `script-src`. |
| S6 | `src/server/mapeo.ts:78`, `cargar-datos.ts:62-75` | `aMina` incluye `precioTonelada` y se envía también a los encargados. El README dice que lo financiero no sale del servidor para ellos. | Cada encargado ve el precio de venta por tonelada de su mina; el de acopio, el de todas. Es una fuga menor de datos comerciales. | Baja | Un mapeo de mina sin `precioTonelada` para los roles sin `puedeVerFinanzas`. |
| S7 | `src/server/adaptador.ts:15-16` | `allowPublicKeyRetrieval=true` siempre, sin TLS. | Si la conexión a MySQL pasa por una red no confiable, alguien en medio puede obtener la contraseña de la base. Si la base está en el mismo servidor, no aplica. | Media (por validar) | Usar TLS (`ssl=true`) cuando el host no sea `localhost`, y no forzar `allowPublicKeyRetrieval` en ese caso. |
| S8 | `auth.ts:36-44`, `acciones-sesion.ts:20` | Cada intento fallido crea filas en `IntentoIngreso` (una por cada IP inventada) y en `Actividad`, sin límite ni limpieza. | Cualquiera, sin cuenta, puede hacer crecer la base sin fin. | Baja | Limpiar periódicamente los intentos vencidos, limitar en el proxy de Hostinger y no anotar cada fallo con correo libre. |
| S9 | `next.config.ts:36-39` | `bodySizeLimit: "6mb"` aplica a todas las acciones del servidor, y el cuerpo se lee antes de revisar la sesión. | Peticiones grandes sin cuenta consumen memoria del servidor. | Baja | Mantener los 6 MB solo para el soporte (con una ruta propia para la subida) y dejar el resto en el valor por defecto. |
| S10 | `acciones.ts:700-717` | Un administrador puede restablecer la contraseña de otro administrador y entrar como él. Solo queda registrado en la actividad. | Es el diseño descrito en el README, pero permite suplantar entre administradores. | Baja (por diseño) | Exigir superadministrador para cambiar a otro administrador, o avisar al afectado. |
| S11 | `auth.ts:80-86` | La cookie no usa el prefijo `__Host-`. | Endurecimiento: impide que un subdominio la sobrescriba. | Baja | Llamarla `__Host-mg_sesion` en producción (con `secure`, `path=/` y sin `domain`). |
| S12 | `package.json` (dependencias) | `npm audit` encontró 5 avisos en paquetes de herramientas (Prisma CLI y ESLint), ninguno en lo que corre la página. Detalle en la sección 8.1. | Next, React, Prisma Client, bcryptjs, zod y el conector de MySQL no tienen avisos. | Baja | Ver la sección 8.1. |
| S13 | `src/proxy.ts:8-13` | El proxy solo revisa que exista la cookie; la validación real está en el layout y en cada acción. | Correcto y documentado. Las rutas nuevas deben repetir `obtenerUsuarioActual()`, como hace `soportes/.../route.ts:11`. | Informativo | Agregar una prueba o una regla de lint que exija esa llamada en cada `route.ts`. |

**Carga del CSV de nómina:** se lee en el navegador y al servidor solo llegan el total y el número de trabajadores, validados con zod (`acciones.ts:398-409`), así que no hay riesgo de inyección del lado del servidor. La plantilla que se descarga lleva nombres de trabajadores escritos por administradores; un nombre que empiece por `=` se leería como fórmula en Excel. El riesgo es bajo, porque solo los escriben usuarios de confianza.

**Manejo de `.env`:**

- Solo tiene `DATABASE_URL`, y está ignorado por git (`.env*` con la excepción `!.env.example`).
- Ningún secreto se usa en el código del navegador.
- Al ser público el repositorio `MINA_GESTOR_3`, conviene revisar en GitHub que el escaneo de secretos esté activo.

### 8.1 `npm audit` (5 de diciembre de 2026)

Se corrió `npm audit` solo para leer, sin `npm audit fix`; no se cambió `package.json` ni `package-lock.json`. Revisó 722 paquetes.

**Resultado de npm:** 5 avisos (1 crítico, 3 altos, 1 bajo). Con `--omit=dev` quedan 4, porque `@prisma/client` trae el CLI `prisma` como dependencia par.

**Exposición real: baja en todos los casos.** Ninguno de estos paquetes se ejecuta al atender una petición de la página. Solo corren al usar herramientas (`prisma generate`, `prisma migrate`, `eslint`), con datos del propio desarrollador. Next 16.4.6, React 19.3, `@prisma/client`, los adaptadores de SQLite y MariaDB, bcryptjs, zod y recharts no tienen avisos.

| # | Paquete (versión) | Aviso de npm | Por dónde entra | Por qué importa | Gravedad real | Corrección propuesta |
|---|---|---|---|---|---|---|
| N1 | `cross-spawn` 7.0.6 | Crítico y alto: inyección de comandos en Windows al lanzar archivos `.bat` (GHSA-ghv9-86vm-4v8m, GHSA-m6qr-m48x-3xhh, GHSA-w3gc-668g-rf8f). Corregido en 7.1.1. | `eslint` y `prisma` → `@prisma/dev` → `foreground-child` | Solo si una herramienta lanza un comando con argumentos que controla un atacante, en Windows. La página no lo usa. | Baja | `npm audit fix` (sin `--force`) lo sube a 7.1.2 dentro del mismo rango; es un cambio menor. Después, correr `npm test` y `npm run lint`. |
| N2 | `effect` 3.20.0 | Alto: expresión regular lenta (ReDoS) en `Schema.TemplateLiteral` (GHSA-7589-6fvf-x4pw). Corregido en 3.22.1 o superior. | `prisma` → `@prisma/config` (todas las versiones de Prisma 7 fijan exactamente 3.20.0) | Solo al leer la configuración de Prisma en la terminal. No llega datos de usuarios. | Baja | **No** aplicar la sugerencia de npm (bajar a Prisma 6.12, que rompe el proyecto). Esperar una versión de Prisma 7 que actualice `effect`, o fijarlo con `"overrides": { "effect": "3.22.6" }` en `package.json` y probar `prisma generate` y `prisma migrate`. |
| N3 | `prisma` 7.10.1 y `@prisma/config` 7.10.1 | Altos, solo porque dependen de N2. | Directos | Lo mismo que N2. | Baja | Lo mismo que N2. |
| N4 | `minimatch` 11.0.9 | Bajo: la clave `__proto__` altera la caché de patrones (GHSA-3924-r96c-gp9w). | `eslint-config-next` → `typescript-eslint` (solo desarrollo) | Solo en el lint. | Baja | `npm audit fix` (sin `--force`). |

**En el servidor de Hostinger:** instalar con `npm ci --omit=dev` y generar el cliente de Prisma en la etapa de compilación. Así el CLI de Prisma (N1 a N3) llega a producción solo si hace falta para `prisma migrate deploy`.

---

## 9. Contradicciones entre skills y recomendación

| Tema | Qué dice cada una | Recomendación |
|---|---|---|
| Fuente Inter | El detector de impeccable la marca como "fuente gastada" y antislop pide escribir una razón para usarla. El modo Operate de impeccable permite fuentes conocidas. | **Mantener Inter.** Razón: es muy legible en tamaños chicos, tiene cifras tabulares para las tablas y es una herramienta de trabajo. Montserrat queda para títulos y marca. |
| Fondo crema `#f6f4ef` | El detector lo marca como "paleta crema de IA". | **Mantenerlo:** sale de la marca (dorado sobre carbón) y da menos brillo al sol que el blanco puro. Lo importante es subir el contraste de bordes y foco (A1 a A3). |
| Franja lateral (`side-tab`) | El detector y antislop marcan la franja de color a la izquierda. Antislop la permite si marca un estado. | **Riel lateral:** mantenerla, porque marca la página actual. **`StatCard`:** quitarla o darle leyenda (U2). |
| Raya larga "—" | Antislop (R-02) prohíbe el carácter en todo texto. En tablas es la convención de "sin dato" (y `exportar.ts` la reconoce al pasar a Excel). | **Mantenerla solo como celda vacía en tablas** y agregar el texto oculto "sin dato". No usarla en frases. |
| Tamaño de los toques | Antislop pide 44 px en todo; impeccable y WCAG 2.2 piden 24 px como mínimo. | **48 px en el registro** (guantes); 44 px en el celular en general; 36 a 40 px solo en pantallas de escritorio. |
| Menos animación del sistema | Impeccable marca el corte global a 0,01 ms porque quita la retroalimentación; antislop exige parar el movimiento. | **Dejar el corte global:** la app casi no anima y cada carga tiene texto. |
| Modo oscuro | Antislop (R-21) pide un interruptor si no hay razón para un tema fijo. | **No agregarlo ahora:** el uso al sol pide tema claro con buen contraste, y el brief pide no hacer cambios llamativos. |
| Íconos Lucide | Antislop los marca como "aspecto de librería". | **Mantenerlos:** son claros y conocidos. En modo Operate, lo familiar es una virtud. |
| Plantilla de panel | Antislop-ui marca el panel por defecto (tarjetas, gráfica, tabla); impeccable Operate dice que los patrones conocidos se ganan su lugar. | **Mantener la estructura y reordenar** según la decisión de gerencia (D13). |
| Archivos propios de cada skill | Antislop en modo "después" crea `anti-slop/audit-001-….md`. Impeccable guarda en `.impeccable/`. Security-audit crea su carpeta de resultados. | **Se siguió el brief:** un solo informe. Antislop no preguntó el modo porque el brief ya fija el comportamiento (auditar sin cambiar nada). |

---

## 10. Lo que no se pudo revisar y por qué

- **Thermos:**
  - En la primera pasada no se pudo lanzar y se hizo una revisión manual.
  - Jhon lo lanzó después con `/thermos` (secciones 7.2 y 7.3), pero sus dos revisores trabajaron sin la guía oficial.
  - La guía oficial de errores y riesgos sí se aplicó después, con `/thermo-nuclear-review` (sección 7.4).
  - La guía oficial de calidad se aplicó el 5 de diciembre, con `/thermo-nuclear-code-quality-review` (sección 7.3).
  - No se revisaron comentarios de PR, porque la rama no está en GitHub y `gh` no está instalado.
- **`npm audit`:** no se corrió en la primera pasada porque necesita internet; Jhon lo pidió después y se agregó el 5 de diciembre (sección 8.1).
- **Configuración de Hostinger:** cómo llega la IP, dónde vive MySQL, TLS y HTTPS. Por validar (S1, S2, S7).
- **Rendimiento del sitio compilado:** no se corrió `next build` ni Lighthouse, así que no hay cifras de LCP, INP ni CLS. Las del servidor de desarrollo no representan producción.
- **Celular real al sol y sin señal:** se usó un celular simulado en el navegador. El envío sin señal no se probó cortando la red, solo leyendo el código. Tampoco se probó con guantes ni con teclado en pantalla.
- **Pantallas de administración** (Empresa, Usuarios, Actividad, subir nómina, corregir, contraseñas): revisadas por código, sin pulsar cada botón.
- **Paso a MySQL:** no se ejecutó (la regla prohíbe migraciones).
- **Cuenta `ingenieria@carbotrans.test`:** la contraseña de `USUARIOS-DE-PRUEBA.md` no funcionó en la base local; quedaron 2 intentos fallidos, sin llegar al bloqueo. Se siguió con la cuenta de gerencia. Probablemente se cambió en una prueba anterior; conviene resembrar la base local cuando Jhon quiera.

---

## 11. Plan de arreglo por etapas

### Etapa 1: antes de publicar en Hostinger (seguridad y datos)

1. **Semilla:** bloquearla contra cualquier base que no sea de prueba y sacar las contraseñas de prueba del repositorio público (S1).
2. **Registros sin señal:**
   - clave idempotente en despachos y novedades (D2, Q1);
   - registros rechazados que no se borran (D3);
   - tiempo límite que pasa el registro a "guardado en el celular" (D1).
3. **Inicio de sesión:** IP tomada del proxy de confianza, conteo atómico y bloqueo más inteligente (S2, S3, S4).
4. **Cifras de dinero:** margen total correcto o marcado como parcial (Q2) y lectura del decimal en la nómina (Q3).
5. **Seguridad del despliegue:**
   - CSP con nonce (S5);
   - quitar el precio por tonelada a los encargados (S6);
   - TLS hacia MySQL si no está en el mismo servidor (S7);
   - `npm audit fix` sin `--force`, para `cross-spawn` y `minimatch`; `effect` con `overrides` o esperar a Prisma (S12, sección 8.1).
6. **Datos del cambio de esquema:**
   - respaldar `salario` si hay datos reales (Q8);
   - decidir un solo historial de migraciones con MySQL (Q9);
   - validar los catálogos en `mapeo.ts` y definir cómo se llevarán a MySQL las conversiones de datos que hoy solo están en migraciones de SQLite (Q11, baja; conviene dejarlo resuelto antes de tener producción).
7. **Datos de salud:** decidir quién ve las observaciones de trabajadores y dejar de copiarlas en `Actividad` (Q13, baja). Se deja en esta etapa porque, una vez se carguen datos reales, el texto copiado en Actividad ya no se borra.

### Etapa 2: siguiente entrega (celular, sol y accesibilidad)

1. **Tamaños de toque:** contador con `shrink-0`, turnos de 48 px, llave y Salir de 44 px, plegable de filtros (M1 a M5).
2. **Contraste:** turno elegido, borde de campos, foco y subrayado en `marca-fuerte` (D6, A1 a A4).
3. **Pestañas y avisos:**
   - pestañas del registro con etiquetas cortas (M6);
   - avisos de error fijos con `role="alert"` (A6);
   - estado anunciado (A7);
   - letra mínima de 14 px en instrucciones (A10).
4. **Registro:**
   - despacho que muestra lo del día (D11);
   - novedad sin tipo por defecto (D12);
   - "Turno sin producción" (D9);
   - qué falta para enviar (D10);
   - textos de sin señal (D5, T2);
   - "Registrar novedad" que abre la mina correcta, y corrección de novedades (Q12);
   - servidor que rechaza novedades en minas abandonadas (Q5).
5. **Información visible solo por color:** distinguirla con texto o ícono (A8).

### Etapa 3: puede esperar

1. **Tablero:** alertas primero (D13, U1), meta fuera de los filtros (D14), estados vacíos útiles (D15), pestañas de la mina agrupadas (D16).
2. **Contabilidad:**
   - selector de año real (D7);
   - observaciones visibles (D8);
   - enlace de nómina (D22);
   - confirmaciones al borrar ajustes y desactivar usuarios (D17, D18, D19).
3. **Rendimiento:** logo fuera de la base (U4), escudo de 192 px (U5), dimensiones de imágenes (U6) y actualización solo de cambios (U3).
4. **Textos y comentarios:** T1 a T9 y C1 a C3; dividir `acciones.ts` (Q6, Q22) y los ajustes menores (Q4, Q7, Q10, Q14 a Q17).
5. **Estructura del código (thermos, guía oficial de calidad; orden de la sección 7.3):**
   1. Modelo único de estado de mina y catálogos (Q18 + Q19) con validación en `mapeo.ts` (Q27). Cierra Q5 y deja Q11 sin causa.
   2. Controles del servidor en una sola función (Q22) y mano de obra dentro de `margenDeMina` (Q23).
   3. Dividir `registro-view.tsx` (Q21) y unir los `switch` de `store.tsx` (Q20).
   4. Borrar el código sin uso (Q28) y lo menor (Q24, Q25, Q26, Q29).

   Si el modelo de estado (punto 1) se hace junto con el arreglo de Q5 en la etapa 2, ese arreglo sale gratis.
6. **Después de los arreglos:**
   - correr `/thermos` y `/impeccable critique` otra vez para comparar;
   - si Jhon lo aprueba, crear `PRODUCT.md` y `DESIGN.md` con `/impeccable init`. Así quedan escritas las razones de Inter, el crema y el dorado.

---

## 12. Archivos creados o modificados durante la auditoría

En el proyecto:

- `docs/devel/reports/auditoria-skills-2026-12.md`: este informe, el único archivo creado a propósito.
- `prisma/dev.db` (ignorado por git): el servidor de desarrollo escribió sesiones de inicio y cierre, 2 intentos fallidos para `ingenieria@carbotrans.test` y filas en `Actividad` por las entradas de prueba con las cuentas de encargado y gerencia. No se registró producción, despachos ni novedades.
- `.next/` (ignorado por git): la caché del servidor de desarrollo se actualizó al abrir las páginas.

Fuera del proyecto, en la carpeta temporal de la sesión:

- el script `cdp-scan.mjs`;
- los resultados del detector (`detect-*.json`);
- el registro del servidor (`dev.log`);
- dos perfiles temporales de Chrome sin ventana;
- `branch.diff`, el diff de la rama contra `main` que se entregó a los revisores de thermos;
- `ui1.diff` y `ui2.diff`, partes del mismo diff usadas en la tercera pasada;
- `seccion-7-3.md`, el borrador de la sección 7.3 que se insertó en este informe.

Los revisores de thermos solo leyeron archivos y corrieron comprobaciones de lectura (`tsc`, `eslint`, `vitest`, `prisma migrate status`, `prisma migrate diff` y una consulta de lectura a `prisma/dev.db`). No modificaron nada.

Ninguna herramienta creó archivos en `.impeccable/`, `anti-slop/` ni en la carpeta de resultados de `security-audit`.

---

## 13. Estado de los arreglos (5 de diciembre de 2026)

Los arreglos van en tres ramas apiladas, una por etapa. Se unen en orden: etapa 1, después la 2 y al final la 3.

| Rama | Qué corrige |
|---|---|
| `claude/project-thread-vzp8aj` (etapa 1) | S1, D1 a D5, T4, S2, S3, S4, S8, Q2, Q3, S6, S12 (N1 y N4). Incluye la migración `20261205070000_clave_envio`. |
| `claude/project-thread-vzp8aj-etapa-2` | Q5, Q11, Q18, Q19, Q22, Q25, Q27, Q12, Q13, A1 a A4, A6 a A8, A10 a A12, D6, D9 a D12, M1 a M10, Q7. |
| `claude/project-thread-vzp8aj-etapa-3` | D7, D8, D13 a D15, D17 a D19, D22, U1, U5, U6, T1, T3, T5 a T8, C1 a C3, Q4, Q10, Q14 a Q16, Q20, Q21, Q23, Q24, Q28 (en parte). |

**Decisión de Jhon sobre Q13 (5 de diciembre):** las observaciones de los trabajadores solo las ven el administrador y el superadministrador. El texto ya no se copia en el registro de actividad.

**Etapas 4 y 5 (5 de diciembre, por la tarde):**

| Rama | Qué corrige |
|---|---|
| `claude/project-thread-vzp8aj-etapa-4` | Q6 (acciones divididas por área, con una prueba que exige `conPermiso` en cada una), Q8 (script `npm run db:respaldar-salarios`), Q9 y Q11 (MySQL como único motor: una migración inicial de MySQL reemplaza las de SQLite; el desarrollo también usa MySQL). |
| `claude/project-thread-vzp8aj-etapa-5` | S5: CSP con nonce por petición en `src/proxy.ts`, sin `'unsafe-inline'` en `script-src`. Se apaga Cache Components y todas las páginas se arman en la petición. Probado con `next build` y `next start`: los 14 scripts del inicio llevan el nonce y la navegación y las acciones funcionan sin avisos de la CSP. |

**Pendiente, con el motivo:**

- **Etapa 4, sin probar contra MySQL:** el servidor MySQL de este PC estaba apagado. La migración inicial la genera Prisma desde el esquema (`migrate diff --from-empty`); falta correr `npm run db:migrate` en un MySQL de pruebas.
- **Etapa 5, costo:** sin Cache Components no hay armazón estático y las precargas de enlaces piden la página completa. Conviene medirlo en Vercel antes de unirla.
- **PR 1 (Vercel):** al unirlo, `scripts/vercel-build.mjs` debería usar `prisma migrate deploy` en vez de `prisma db push`, y el comentario de `src/server/adaptador.ts` sobre `file:` queda por actualizar.
- **S7 (TLS hacia MySQL):** lo resuelve el PR 1 (`src/server/direccion-mysql.ts`).
- **S9, S10, S11, S13:** endurecimientos bajos. No se tocaron.
- **N2 y N3 (`effect` en Prisma):** a la espera de una versión de Prisma 7 que lo actualice.
- **Q17:** nota de despliegue sobre los precios base de METALURGICO y ANTRACITA.
- **Q26, Q29, Q28 (columna `Titulo.nombre`), D16 (agrupar pestañas de la mina), U3 (traer solo los cambios), U4 (logo fuera de la base), T9 (texto oculto "sin dato"), A13:** bajos o de diseño.
