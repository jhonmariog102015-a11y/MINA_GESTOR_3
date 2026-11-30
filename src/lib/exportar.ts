// Exporta lo que se ve en pantalla: cada tabla de la página es una hoja del Excel.
// Así el archivo siempre coincide con los filtros elegidos (período, título, mina) sin repetir cálculos.

/**
 * Convierte el texto de una celda en número cuando es una cifra en formato colombiano
 * ("1.234,5", "1.234,5 t", "13,9 %", "-122,2 %"). Los valores en pesos ("$ 3.239,1 M") y los textos
 * se dejan como texto, para no confundir millones con pesos.
 */
export function aNumero(texto: string): number | null {
  const t = texto.trim().replace(/−/g, "-").replace(/\s+/g, " ");
  const m = t.match(/^(-?\d{1,3}(?:\.\d{3})*(?:,\d+)?|-?\d+(?:,\d+)?)(?: (?:t|%))?$/);
  if (!m) return null;
  const n = Number(m[1].replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

/** Nombre de archivo seguro: sin tildes ni signos, con la fecha. */
export function nombreArchivo(que: string, fecha: string, extension: string) {
  const base = que
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `${base || "mina-gestor"}-${fecha}.${extension}`;
}

/** Nombre de hoja válido para Excel: máximo 31 caracteres y sin : \ / ? * [ ] */
export function nombreHoja(titulo: string, usados: Set<string>) {
  const base = titulo.replace(/[:\\/?*[\]]/g, " ").trim().slice(0, 31) || "Hoja";
  let nombre = base;
  for (let i = 2; usados.has(nombre); i++) nombre = `${base.slice(0, 27)} (${i})`;
  usados.add(nombre);
  return nombre;
}

/** Una celda del Excel; null es una celda vacía. */
type Celda = { value: string | number; fontWeight?: "bold" } | null;

/** Lee una tabla HTML como filas de celdas (encabezados en negrita, cifras como números). */
export function leerTabla(tabla: HTMLTableElement): Celda[][] {
  return [...tabla.rows].map((fila) =>
    [...fila.cells].flatMap((celda) => {
      const texto = (celda.textContent ?? "").replace(/\s+/g, " ").trim();
      const esEncabezado = celda.tagName === "TH" && celda.closest("thead") !== null;
      const numero = esEncabezado ? null : aNumero(texto);
      const valor = numero ?? texto;
      const c: Celda = valor === "" ? null : { value: valor, ...(esEncabezado ? { fontWeight: "bold" as const } : {}) };
      // Celdas que ocupan varias columnas: se rellenan con vacías para que no se corran las demás.
      return [c, ...Array.from({ length: Math.max(0, celda.colSpan - 1) }, (): Celda => null)];
    }),
  );
}
