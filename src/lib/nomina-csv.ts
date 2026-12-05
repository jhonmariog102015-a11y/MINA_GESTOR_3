// Lectura del CSV de nómina (cédula; nombre; total devengado). Se lee en el navegador: al servidor solo
// llegan el total y el número de trabajadores.

export interface FilaNomina {
  cedula: string;
  nombre: string;
  total: number;
}

/**
 * Lee un valor en pesos escrito a la colombiana o a la inglesa: "1.500.000", "1.500.000,50", "1,500,000.50",
 * "1500000.50", "$ 1.500.000". El separador decimal es el último punto o coma, salvo que lo sigan
 * exactamente tres cifras y no haya otro separador (entonces es de miles: "1.500" son mil quinientos).
 */
export function leerPesos(texto: string): number {
  const limpio = texto.replace(/[$\s]/g, "");
  if (!/^-?[\d.,]+$/.test(limpio)) return Number.NaN;
  const ultimoPunto = limpio.lastIndexOf(".");
  const ultimaComa = limpio.lastIndexOf(",");
  const posicion = Math.max(ultimoPunto, ultimaComa);
  if (posicion === -1) return Number(limpio);
  const separador = limpio[posicion];
  const hayDosTipos = ultimoPunto !== -1 && ultimaComa !== -1;
  const vecesQueAparece = limpio.split(separador).length - 1;
  const cifrasDespues = limpio.length - posicion - 1;
  const esDecimal = hayDosTipos || (vecesQueAparece === 1 && cifrasDespues !== 3);
  if (!esDecimal) return Number(limpio.replace(/[.,]/g, ""));
  const entero = limpio.slice(0, posicion).replace(/[.,]/g, "");
  return Number(`${entero}.${limpio.slice(posicion + 1)}`);
}

/**
 * Lee un CSV de nómina con columnas cédula, nombre y total devengado (separadas por ; o ,).
 * La primera fila puede ser el encabezado. Devuelve null si no encuentra filas válidas.
 */
export function leerCsvNomina(texto: string): FilaNomina[] | null {
  const lineas = texto.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const separador = lineas[0]?.includes(";") ? ";" : ",";
  const filas: FilaNomina[] = [];
  for (const linea of lineas) {
    const celdas = linea.split(separador).map((c) => c.trim().replace(/^"|"$/g, ""));
    if (celdas.length < 3) continue;
    const total = leerPesos(celdas[celdas.length - 1]);
    if (!/^\d{5,12}$/.test(celdas[0]) || !Number.isFinite(total)) continue; // encabezado u otra fila
    filas.push({ cedula: celdas[0], nombre: celdas[1], total: Math.round(total) });
  }
  return filas.length ? filas : null;
}

/**
 * Filas con un total fuera de lo normal: más de 5 veces la mediana o menos de una quinta parte.
 * Sirven para avisar antes de guardar (un decimal mal leído multiplica la cifra por 100).
 */
export function totalesRaros(filas: FilaNomina[]): FilaNomina[] {
  if (filas.length < 3) return [];
  const orden = filas.map((f) => f.total).sort((a, b) => a - b);
  const mitad = Math.floor(orden.length / 2);
  const mediana = orden.length % 2 ? orden[mitad] : (orden[mitad - 1] + orden[mitad]) / 2;
  if (mediana <= 0) return [];
  return filas.filter((f) => f.total > mediana * 5 || f.total < mediana / 5);
}
