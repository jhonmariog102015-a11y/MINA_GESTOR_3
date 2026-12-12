/* eslint-disable @typescript-eslint/no-require-imports -- script de Node (CommonJS) para la verificación con Playwright */
const { chromium, devices } = require('playwright');
const path = require('path');
const Database = require(require('path').join(__dirname, '../../node_modules/better-sqlite3'));
const BASE = process.env.BASE || 'http://localhost:3000';
const USUARIOS = {
  superadmin: ['superadmin@carbotrans.test', 'Carbo-Super-2026'],
  admin: ['ingenieria@carbotrans.test', 'Carbo-Ingenieria-2026'],
  mina: ['canales@carbotrans.test', 'Carbo-Canales-2026'],
  acopio: ['acopio@carbotrans.test', 'Carbo-Acopio-2026'],
  consulta: ['gerencia@carbotrans.test', 'Carbo-Gerencia-2026'],
};
const db = () => new Database(require('path').join(__dirname, '../../prisma/dev.db'), { readonly: true });
function cuenta(accion) { const d = db(); const n = d.prepare('select count(*) n from Actividad where accion = ?').get(accion).n; d.close(); return n; }
function q(sql, ...a) { const d = db(); const r = d.prepare(sql).all(...a); d.close(); return r; }
async function contexto(b, movil) {
  const opts = movil ? { ...devices['iPhone 13'] } : { viewport: { width: 1440, height: 900 } };
  return b.newContext({ ...opts, timezoneId: 'America/Bogota', locale: 'es-CO', reducedMotion: 'reduce' });
}
function vigilar(p, errores, etiqueta) {
  p.on('console', (m) => { if (m.type() === 'error') errores.push(`${etiqueta()} consola: ${m.text().slice(0, /ydrat/.test(m.text()) ? 6000 : 200)}`); });
  p.on('pageerror', (e) => errores.push(`${etiqueta()} error JS: ${e.message.slice(0, /Hydration/.test(e.message) ? 6000 : 200)}`));
  p.on('response', (r) => { if (r.status() >= 500) errores.push(`${etiqueta()} HTTP ${r.status()} ${r.url()}`); });
}
async function ingresar(b, quien, movil, errores) {
  const ctx = await contexto(b, movil); const p = await ctx.newPage();
  let donde = 'ingreso'; vigilar(p, errores, () => `[${movil ? 'cel' : 'pc'} ${quien} ${donde}]`);
  p.setDonde = (d) => { donde = d; };
  await p.goto(BASE + '/'); await p.fill('input[name=email]', USUARIOS[quien][0]); await p.fill('input[name=password]', USUARIOS[quien][1]);
  await p.click('button[type=submit]'); await p.waitForURL((u) => !u.pathname.startsWith('/ingreso') && u.pathname !== '/', { timeout: 60000 }); await p.waitForTimeout(1500);
  p.setDefaultTimeout(8000); return { ctx, p };
}
async function esperarAccion(accion, antes, ms = 10000) {
  const fin = Date.now() + ms;
  while (Date.now() < fin) { if (cuenta(accion) > antes) return true; await new Promise((r) => setTimeout(r, 300)); }
  return false;
}
module.exports = { chromium, BASE, USUARIOS, cuenta, q, ingresar, esperarAccion, path };
