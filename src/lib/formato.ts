const entero = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 0 });
const uno = new Intl.NumberFormat("es-CO", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const dos = new Intl.NumberFormat("es-CO", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Espacio que no se parte: la unidad nunca queda sola en otra línea ("545,6" / "t"). */
const NBSP = " ";

export const fmtEntero = (n: number) => entero.format(n);
export const fmtTon = (n: number) => `${uno.format(n)}${NBSP}t`;
export const fmtUno = (n: number) => uno.format(n);
export const fmtDos = (n: number) => dos.format(n);
export const fmtPct = (n: number | null) => (n === null ? "—" : `${uno.format(n)}${NBSP}%`);

const pesos = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });
/** "$ 315.000.000" */
export const fmtPesos = (n: number | null) => (n === null ? "—" : pesos.format(n));
/** "$ 315,2 M" para cifras grandes en tarjetas y gráficas. */
export const fmtMillones = (n: number | null) =>
  n === null ? "—" : `${n < 0 ? "−" : ""}$${NBSP}${uno.format(Math.abs(n) / 1_000_000)}${NBSP}M`;
