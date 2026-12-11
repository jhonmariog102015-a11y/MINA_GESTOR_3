/* eslint-disable @typescript-eslint/no-require-imports -- script de Node (CommonJS) para la verificación con Playwright */
// Recorre todas las páginas por rol, en computador y celular, y junta errores.
const { chromium, BASE, ingresar } = require('./comun.cjs');
const PESTANAS = ['resumen', 'produccion', 'novedades', 'despachos', 'personal', 'nomina', 'regalias'];
const ADMIN = ['/tablero', '/titulos', '/titulos/t-833', '/regalias', '/margen', '/usuarios', '/empresa', '/actividad', '/registro', '/registro?tipo=despacho', '/registro?tipo=novedad', ...PESTANAS.map((t) => `/minas/m-canales?pestana=${t}`), '/minas/m-loma-deposito', '/no-existe'];
const RUTAS = { superadmin: ['/usuarios', '/actividad'], admin: ADMIN, consulta: ['/tablero', '/titulos', '/regalias', '/margen', ...PESTANAS.map((t) => `/minas/m-canales?pestana=${t}`), '/usuarios', '/registro'], mina: ['/registro', '/registro?tipo=despacho', '/registro?tipo=novedad', '/tablero'], acopio: ['/registro', '/registro?tipo=despacho'] };
(async () => {
  const b = await chromium.launch(); const errores = []; const resumen = [];
  for (const movil of [false, true]) for (const [quien, rutas] of Object.entries(RUTAS)) {
    const { ctx, p } = await ingresar(b, quien, movil, errores);
    for (const r of rutas) {
      p.setDonde(r);
      const resp = await p.goto(BASE + r); await p.waitForTimeout(1200);
      const anchoExtra = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      const texto = await p.locator('main').innerText().catch(() => '');
      const fallo = /Algo salió mal|Application error|Unhandled/i.test(texto);
      resumen.push(`${movil ? 'cel' : 'pc '} ${quien.padEnd(10)} ${r.padEnd(36)} ${resp.status()} ${anchoExtra > 1 ? 'DESBORDA ' + anchoExtra + 'px' : ''} ${fallo ? 'PANTALLA DE ERROR' : ''}`);
    }
    await ctx.close();
  }
  console.log(resumen.join('\n')); console.log('\nERRORES:', errores.length); console.log([...new Set(errores)].join('\n'));
  await b.close();
})();
