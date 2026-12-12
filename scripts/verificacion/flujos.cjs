/* eslint-disable @typescript-eslint/no-require-imports -- script de Node (CommonJS) para la verificación con Playwright */
// Prueba que cada formulario guarde: hace el cambio en la pantalla y comprueba la base de datos.
// Uso: node flujos.cjs pc|cel [filtro]
const { chromium, BASE, cuenta, q, ingresar, esperarAccion } = require('./comun.cjs');
const movil = process.argv[2] === 'cel'; const filtro = process.argv[3];
const sufijo = movil ? 'C' : 'P'; const out = `/tmp/verif-${movil ? 'cel' : 'pc'}`; require('fs').mkdirSync(out, { recursive: true });
const errores = []; const filas = [];
const dlg = (p) => p.locator('dialog[open]').last();
async function ir(p, u) { p.setDonde(u); await p.goto(BASE + u); await p.waitForTimeout(1500); }
async function paso(p, nombre, accion, fn, extra) {
  if (filtro && !nombre.includes(filtro)) return;
  const antes = cuenta(accion);
  try {
    await fn(p);
    const ok = await esperarAccion(accion, antes);
    let detalle = '';
    if (ok && extra) detalle = await extra();
    const aviso = await p.locator('[role=alert], [role=status]').allInnerTexts().catch(() => []);
    filas.push(`${ok && detalle !== false ? 'OK   ' : 'FALLA'} ${nombre}${ok ? '' : ' (no quedó guardado)'}${typeof detalle === 'string' && detalle ? ' · ' + detalle : ''}${!ok && aviso.length ? ' · aviso: ' + aviso.join(' | ').slice(0, 160) : ''}`);
    if (!ok) await p.screenshot({ path: `${out}/${nombre.replace(/[^\w]+/g, '-')}.png` });
  } catch (e) {
    filas.push(`FALLA ${nombre} · ${e.message.split('\n')[0].slice(0, 200)}`);
    await p.screenshot({ path: `${out}/${nombre.replace(/[^\w]+/g, '-')}.png` }).catch(() => {});
  }
  await p.keyboard.press('Escape').catch(() => {}); await p.waitForTimeout(300);
}
const clic = (p, nombre, i = 0) => p.getByRole('button', { name: nombre }).locator('visible=true').nth(i).click();
const enDlg = (p, nombre) => dlg(p).getByRole('button', { name: nombre }).last().click();
const campo = (p, etiqueta) => dlg(p).getByLabel(etiqueta, { exact: true });


async function produccion(p) {
  await p.locator('main button[aria-pressed="false"]:visible', { hasText: /Turno [23]/ }).first().click().catch(() => {});
  await p.locator('main').getByRole('button', { name: /^Sumar uno a coches de carbón/ }).first().click();
  await p.locator('main button[type=submit]:visible').last().click();
}
async function despacho(p, ton, cen, placa, destino) {
  await p.getByLabel('Toneladas', { exact: true }).fill(ton); await p.getByLabel('Cenizas', { exact: true }).fill(cen);
  await p.getByLabel(/Placa/).first().fill(placa); await p.getByLabel(/^Destino/).first().fill(destino);
  await p.locator('main button[type=submit]:visible').last().click();
}
async function novedad(p, texto) {
  await p.locator('main fieldset:visible label').nth(1).click();
  await p.getByLabel('¿Qué pasó?').fill(texto);
  await p.locator('main button[type=submit]:visible').last().click();
}
(async () => {
  const b = await chromium.launch();
  let { ctx, p } = await ingresar(b, 'admin', movil, errores);
  const T = `9${Date.now() % 100000}${sufijo}`;

  await paso(p, 'Crear título', 'Creó un título minero', async () => {
    await ir(p, '/titulos'); await clic(p, /Nuevo título/);
    await campo(p, 'Placa del título').fill(T); await campo(p, 'Modalidad del título').fill('Contrato de concesión (Ley 685 de 2001)');
    await campo(p, 'Municipio').fill('Sogamoso'); await campo(p, 'Titular del contrato').fill('Prueba S.A.S.');
    await enDlg(p, 'Guardar título');
  }, () => (q('select count(*) n from Titulo where codigo=?', T)[0].n === 1 ? `título ${T} en la base` : false));
  const tid = (q('select id from Titulo where codigo=?', T)[0] || {}).id;

  await paso(p, 'Editar título', 'Editó un título minero', async () => {
    await ir(p, `/titulos/${tid}`); await clic(p, /^Editar( título)?$/);
    await campo(p, 'Municipio').fill('Tópaga'); await enDlg(p, 'Guardar cambios');
  }, () => (q('select municipio from Titulo where id=?', tid)[0].municipio === 'Tópaga' ? 'municipio = Tópaga' : false));

  const M = `Mina prueba ${sufijo}`;
  await paso(p, 'Agregar mina', 'Creó una mina', async () => {
    await ir(p, `/titulos/${tid}`); await clic(p, /Agregar mina/);
    await campo(p, 'Nombre de la mina').fill(M); await campo(p, 'Capacidad del coche (t)').fill('1.5');
    await campo(p, 'Dirección o vereda').fill('Vereda Prueba');
    await dlg(p).getByRole('button').last().click();
  }, () => (q('select count(*) n from Mina where nombre=?', M)[0].n === 1 ? 'mina en la base' : false));
  const mid = (q('select id from Mina where nombre=?', M)[0] || {}).id;

  await paso(p, 'Editar mina', 'Editó una mina', async () => {
    await ir(p, `/minas/${mid}?pestana=resumen`); await clic(p, /^Editar/);
    await campo(p, 'Dirección o vereda').fill('Vereda Cambiada'); await dlg(p).getByRole('button').last().click();
  }, () => (q('select direccion from Mina where id=?', mid)[0].direccion === 'Vereda Cambiada' ? 'dirección cambiada' : false));

  await paso(p, 'Configurar meta', 'Cambió la meta de producción', async () => {
    await ir(p, `/minas/${mid}?pestana=resumen`); await clic(p, /Configurar|Definir meta/);
    await campo(p, 'Toneladas de carbón').fill('321'); await enDlg(p, 'Guardar meta');
  }, () => (q('select toneladas from MetaProduccion where minaId=?', mid)[0]?.toneladas === 321 ? 'meta 321 t' : false));

  await paso(p, 'Quitar meta', 'Quitó la meta de producción', async () => {
    await ir(p, `/minas/${mid}?pestana=resumen`); await clic(p, /Configurar|Cambiar meta|Definir meta/);
    await enDlg(p, 'Sin meta');
  });

  await paso(p, 'Agregar trabajador', 'Agregó un trabajador', async () => {
    await ir(p, `/minas/${mid}?pestana=personal`); await clic(p, /^Agregar/);
    await campo(p, 'Nombre completo').fill('Pedro Prueba ' + sufijo); await campo(p, 'Cédula').fill(String(1000000 + (Date.now() % 900000)));
    await dlg(p).getByRole('button').last().click();
  }, () => (q('select count(*) n from Trabajador where nombre=?', 'Pedro Prueba ' + sufijo)[0].n === 1 ? 'trabajador en la base' : false));

  await paso(p, 'Nota del trabajador', 'Cambió las observaciones de un trabajador', async () => {
    await ir(p, `/minas/${mid}?pestana=personal`);
    await p.locator('button[aria-label^="Ver o cambiar la nota"], button[aria-label^="Agregar una nota"], button[aria-label^="Ficha de"]').locator('visible=true').first().click();
    const o = dlg(p).getByLabel(/^Observaci/).first(); await o.fill('Nota de prueba'); await dlg(p).getByRole('button', { name: /Guardar/ }).last().click();
  });

  await paso(p, 'Estado del trabajador', 'Cambió el estado de un trabajador', async () => {
    await ir(p, `/minas/${mid}?pestana=personal`);
    const s = p.locator('select[aria-label^="Estado de"]').locator('visible=true').first();
    if (await s.count()) { const v = await s.inputValue(); const ops = await s.locator('option').evaluateAll((o) => o.map((x) => x.value)); await s.selectOption(ops.find((x) => x !== v)); }
    else { await p.locator('summary[aria-label^="Estado de"]').locator('visible=true').first().click(); await p.waitForTimeout(300); await p.locator('[role=menuitemradio][aria-checked=false]').locator('visible=true').first().click(); }
    await p.waitForTimeout(500); const conf = dlg(p); if (await conf.count()) await conf.getByRole('button').last().click();
  });

  // Registro diario (admin elige mina)
  await paso(p, 'Registrar producción', 'Registró producción', async () => {
    await ir(p, '/registro');
    const sm = p.locator('select:visible').filter({ has: p.locator('option[value="m-canales"]') }).first();
    if (await sm.count()) await sm.selectOption('m-canales');
    await produccion(p);
  });
  await paso(p, 'Registrar despacho', 'Registró despacho', async () => {
    await ir(p, '/registro?tipo=despacho');
    const sm = p.locator('select:visible').filter({ has: p.locator('option[value="m-canales"]') }).first();
    if (await sm.count()) await sm.selectOption('m-canales');
    await despacho(p, '30', '12', 'ABC123', 'Termopaipa');
  });
  await paso(p, 'Registrar novedad', 'Registró una novedad de turno', async () => {
    await ir(p, '/registro?tipo=novedad');
    const sm = p.locator('select:visible').filter({ has: p.locator('option[value="m-canales"]') }).first();
    if (await sm.count()) await sm.selectOption('m-canales');
    await novedad(p, 'Novedad de prueba ' + sufijo);
  });

  // Correcciones en la mina Canales
  await paso(p, 'Corregir producción', 'Corrigió producción', async () => {
    await ir(p, '/minas/m-canales?pestana=produccion'); await p.locator('main').getByRole('button', { name: /Corregir/ }).first().click();
    await campo(p, 'Motivo de la corrección').fill('Prueba de verificación');
    const n = dlg(p).locator('input:not([type=hidden]):not([readonly])').first(); const v = await n.inputValue(); await n.fill(String((Number(v.replace(',', '.')) || 0) + 1));
    await dlg(p).getByRole('button', { name: /Guardar/ }).last().click();
  });
  await paso(p, 'Corregir despacho', 'Corrigió despacho', async () => {
    await ir(p, '/minas/m-canales?pestana=despachos'); await p.locator('main').getByRole('button', { name: /Corregir/ }).first().click();
    await campo(p, 'Motivo de la corrección').fill('Prueba de verificación');
    await dlg(p).getByLabel(/Placa/).first().fill('XYZ987');
    await dlg(p).getByRole('button', { name: /Guardar/ }).last().click();
  });
  await paso(p, 'Corregir novedad', 'Corrigió una novedad de turno', async () => {
    await ir(p, '/minas/m-canales?pestana=novedades'); await p.locator('main').getByRole('button', { name: /Corregir/ }).first().click();
    await campo(p, 'Motivo de la corrección o del borrado').fill('Prueba de verificación');
    await dlg(p).locator('textarea').first().fill('Texto corregido ' + sufijo);
    await dlg(p).getByRole('button', { name: /Guardar/ }).last().click();
  });
  await paso(p, 'Borrar novedad', 'Borró una novedad de turno', async () => {
    await ir(p, '/minas/m-canales?pestana=novedades'); await p.locator('main').getByRole('button', { name: /Corregir/ }).first().click();
    await campo(p, 'Motivo de la corrección o del borrado').fill('Prueba de borrado');
    await enDlg(p, 'Borrar…'); await enDlg(p, 'Sí, borrar');
  });
  await paso(p, 'Corregir regalías', 'Corrigió regalía', async () => {
    await ir(p, '/minas/m-canales?pestana=regalias'); await p.locator('main').getByRole('button', { name: /^Corregir$/ }).locator('visible=true').last().click();
    await dlg(p).getByLabel(/Motivo/).first().fill('Prueba de verificación').catch(() => {});
    const n = dlg(p).locator('input:not([type=hidden]):not([readonly]):not([type=file])').first(); const v = await n.inputValue(); await n.fill(String((Number(v.replace(/\./g, '').replace(',', '.')) || 0) + 1));
    await dlg(p).getByRole('button', { name: /Guardar/ }).last().click();
  });

  // Nómina y margen
  await paso(p, 'Cambiar precio por tonelada', 'Cambió el precio por tonelada', async () => {
    await ir(p, '/minas/m-canales?pestana=nomina');
    const i = p.getByLabel('Precio por tonelada despachada (COP)'); await i.fill('$ 285.000');
    await p.getByRole('button', { name: 'Guardar precio' }).click(); await enDlg(p, 'Cambiar precio');
  });
  await paso(p, 'Agregar ajuste', 'Agregó un ajuste al margen', async () => {
    await ir(p, '/minas/m-canales?pestana=nomina');
    const raiz = (await dlg(p).count()) ? dlg(p) : p.locator('main');
    await raiz.getByLabel('Concepto').locator('visible=true').fill('Ajuste de prueba ' + sufijo); await raiz.getByLabel('Valor (COP)').locator('visible=true').fill('150000');
    await raiz.getByRole('button', { name: /^Agregar$|Guardar/ }).locator('visible=true').last().click();
  });
  await paso(p, 'Quitar ajuste', 'Quitó un ajuste del margen', async () => {
    await ir(p, '/minas/m-canales?pestana=nomina'); await p.locator(`button[aria-label="Quitar ajuste Ajuste de prueba ${sufijo}"]`).first().click();
    await p.waitForTimeout(400); if (await dlg(p).count()) await dlg(p).getByRole('button').last().click();
  });
  await paso(p, 'Subir nómina', 'Cargó nómina', async () => {
    await ir(p, '/minas/m-canales?pestana=nomina'); await clic(p, /Subir nómina/);
    const csv = 'cedula;nombre;total\n10101010;Pedro Prueba;1500000\n10101011;Juan Prueba;1600000\n';
    require('fs').writeFileSync('/tmp/nomina.csv', csv);
    await dlg(p).locator('input[type=file]').setInputFiles('/tmp/nomina.csv'); await p.waitForTimeout(800);
    await dlg(p).getByRole('button').last().click(); await p.waitForTimeout(500);
    if (await dlg(p).count()) await dlg(p).getByRole('button').last().click().catch(() => {});
  });

  // Regalías generales
  await paso(p, 'Precio base de regalías', 'Cambió el precio base de regalías', async () => {
    await ir(p, '/regalias'); const ab = p.getByRole('button', { name: /Ajustar el precio base por tipo|Ver el precio base/ }); if (await ab.count()) await ab.first().click();
    await p.locator('button[aria-label^="Ajustar el precio base del trimestre"]:visible').first().click();
    const i = p.locator('input[aria-label^="Precio base del"]:visible').first(); await i.fill('250000');
    await p.getByRole('button', { name: 'Guardar', exact: true }).first().click(); await p.waitForTimeout(400);
    if (await dlg(p).count()) await dlg(p).getByRole('button').last().click();
  });
  await paso(p, 'Subir soporte de regalías', 'Subió un soporte de regalías', async () => {
    await ir(p, '/minas/m-canales?pestana=regalias');
    require('fs').writeFileSync('/tmp/soporte.pdf', '%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n');
    const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.getByRole('button', { name: /^(Subir soporte|Reemplazar|Cambiar PDF|Subir PDF|Elegir PDF|Cambiar)$/ }).locator('visible=true').first().click()]);
    await fc.setFiles('/tmp/soporte.pdf'); await p.waitForTimeout(600);
    if (await dlg(p).count()) await dlg(p).getByRole('button').last().click();
  });
  await paso(p, 'Declarar regalías', 'Declaró regalías', async () => {
    await ir(p, '/minas/m-canales?pestana=regalias');
    await p.getByRole('button', { name: /^Declarar/ }).locator('visible=true').first().click(); await p.waitForTimeout(500);
    if (await dlg(p).count()) await dlg(p).getByRole('button').last().click();
  });
  await paso(p, 'Deshacer declaración', 'Deshizo una declaración de regalías', async () => {
    await p.getByRole('button', { name: /Deshacer/ }).locator('visible=true').first().click();
  });

  // Empresa
  await paso(p, 'Datos de la empresa', 'Cambió los datos de la empresa', async () => {
    await ir(p, '/empresa'); const ed = p.getByRole('button', { name: /^Editar|Cambiar datos/ }); if (await ed.count()) await ed.first().click();
    const raiz = (await dlg(p).count()) ? dlg(p) : p.locator('main');
    await raiz.getByLabel('Actividad').fill('Extracción de carbón (desde 2013) ' + sufijo);
    await raiz.getByRole('button', { name: /Guardar/ }).last().click();
  });

  // Usuarios
  const correo = `prueba${sufijo.toLowerCase()}${Date.now() % 10000}@carbotrans.test`;
  await paso(p, 'Crear usuario', 'Creó un usuario', async () => {
    await ir(p, '/usuarios'); await clic(p, /Nuevo usuario/);
    await campo(p, 'Nombre').fill('Usuario Prueba'); await campo(p, 'Correo').fill(correo); await campo(p, 'Cargo').fill('Encargado de mina');
    if (movil) { await dlg(p).getByRole('button', { name: 'Encargado de mina' }).click(); } else { await dlg(p).getByLabel('Rol').selectOption('MINA'); }
    await dlg(p).getByLabel('Mina asignada').selectOption('m-canales');
    await enDlg(p, 'Crear usuario');
  }, () => { const u = q('select rol, minaId from Usuario where email=?', correo)[0]; return u && u.rol === 'OPERADOR' && u.minaId === 'm-canales' ? 'encargado de Canales' : false; });
  await paso(p, 'Restablecer contraseña', 'Restableció la contraseña de otro usuario', async () => {
    await ir(p, '/usuarios');
    if (movil) { await p.getByText('Usuario Prueba').first().click(); await p.waitForTimeout(400); await p.getByRole('button', { name: /Restablecer/ }).last().click(); }
    else await p.getByRole('button', { name: /Restablecer contraseña/ }).locator('visible=true').last().click();
    await p.waitForTimeout(400); await campo(p, 'Contraseña nueva').fill('Prueba-Nueva-2026'); await enDlg(p, 'Restablecer'); await p.waitForTimeout(400);
  });
  await paso(p, 'Desactivar usuario', 'Cambió el acceso de un usuario', async () => {
    await ir(p, '/usuarios'); p.once('dialog', (d) => d.accept());
    if (movil) { await p.getByText('Usuario Prueba').first().click(); await p.waitForTimeout(400); await dlg(p).getByRole('checkbox').first().click({ force: true }); }
    else await p.locator('input[type=checkbox]:visible').last().click();
    await p.waitForTimeout(400); if (await dlg(p).count() && movil) { const b2 = dlg(p).getByRole('button', { name: /Desactivar|Sí/ }); if (await b2.count()) await b2.last().click(); }
    await p.waitForTimeout(600);
  });
  await paso(p, 'Cambiar mi contraseña', 'Cambió su contraseña', async () => {
    await ir(p, '/tablero');
    if (movil) { await p.getByRole('link', { name: /Más/ }).or(p.getByRole('button', { name: /Más/ })).first().click(); } else { await p.locator('header details summary').first().click(); }
    await p.waitForTimeout(400); await p.getByRole('button', { name: 'Cambiar contraseña' }).last().click();
    await campo(p, 'Contraseña actual').fill('Carbo-Ingenieria-2026'); await campo(p, 'Contraseña nueva').fill('Carbo-Temporal-2026x'); await campo(p, 'Repita la contraseña nueva').fill('Carbo-Temporal-2026x');
    await dlg(p).getByRole('button').last().click();
  });
  await paso(p, 'Volver a la contraseña original', 'Cambió su contraseña', async () => {
    await p.waitForTimeout(800); await ir(p, '/tablero');
    if (movil) { await p.getByRole('link', { name: /Más/ }).or(p.getByRole('button', { name: /Más/ })).first().click(); } else { await p.locator('header details summary').first().click(); }
    await p.waitForTimeout(400); await p.getByRole('button', { name: 'Cambiar contraseña' }).last().click();
    await campo(p, 'Contraseña actual').fill('Carbo-Temporal-2026x'); await campo(p, 'Contraseña nueva').fill('Carbo-Ingenieria-2026'); await campo(p, 'Repita la contraseña nueva').fill('Carbo-Ingenieria-2026');
    await dlg(p).getByRole('button').last().click();
  });
  await ctx.close();

  // Encargado de mina: sus tres registros
  ({ ctx, p } = await ingresar(b, 'mina', movil, errores));
  await paso(p, 'Encargado: producción', 'Registró producción', async () => { await ir(p, '/registro'); await produccion(p); });
  await paso(p, 'Encargado: despacho', 'Registró despacho', async () => {
    await ir(p, '/registro?tipo=despacho'); await despacho(p, '28', '11', 'DEF456', 'Acopio');
  });
  await paso(p, 'Encargado: novedad', 'Registró una novedad de turno', async () => {
    await ir(p, '/registro?tipo=novedad'); await novedad(p, 'Novedad del encargado ' + sufijo);
  });
  await ctx.close();
  ({ ctx, p } = await ingresar(b, 'acopio', movil, errores));
  await paso(p, 'Acopio: despacho', 'Registró despacho', async () => {
    await ir(p, '/registro?tipo=despacho');
    const sm = p.locator('select:visible').filter({ has: p.locator('option[value="m-canales"]') }).first(); if (await sm.count()) await sm.selectOption('m-canales');
    await despacho(p, '29', '10', 'GHI789', 'Puerto');
  });
  await ctx.close();
  console.log(filas.join('\n')); console.log('\nERRORES DE PÁGINA:', errores.length); console.log([...new Set(errores)].join('\n'));
  await b.close();
})();
