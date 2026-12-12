/* eslint-disable @typescript-eslint/no-require-imports -- script de Node (CommonJS) para la verificación con Playwright */
// Adelanta el reloj del navegador 3 minutos frente al servidor y busca errores de hidratación.
const c = require('./comun.cjs');
(async () => {
  const b = await c.chromium.launch(); const e = [];
  for (const movil of [false, true]) {
    const { ctx, p } = await c.ingresar(b, 'admin', movil, e);
    await p.clock.install({ time: new Date(Date.now() + 3 * 60_000) });
    for (const r of ['/tablero', '/minas/m-canales?pestana=nomina', '/usuarios']) { p.setDonde(r); await p.goto(c.BASE + r); await p.waitForTimeout(2000); }
    await ctx.close();
  }
  console.log(e.filter((x) => /418|ydrat/.test(x)).map((x) => x.slice(0, 600)).join('\n') || 'sin errores de hidratación');
  await b.close();
})();
