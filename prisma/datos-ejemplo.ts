// DATOS DE EJEMPLO para llenar la base de datos de desarrollo (los usa prisma/seed.ts).
// Las cifras (producción, personal, nómina, precios) son inventadas.
// Los nombres marcados "por confirmar" deben reemplazarse con la lista oficial.
// Lo que viene de fuentes públicas (empresa, título 867T, requerimientos de la ANM, precios UPME)
// lleva su fuente en un comentario o en el propio dato.
// Se generan con una semilla fija para que la página siempre muestre lo mismo.

import { diaSemana, finDeMes, hoyEnColombia, rangoFechas, sumarDias } from "@/lib/fechas";
import { revisar, revisionInicial } from "@/lib/revisiones";
import type {
  AjusteMargen,
  CategoriaMetano,
  Despacho,
  Empresa,
  EstadoTrabajador,
  PrecioBaseRegalia,
  RequerimientoANM,
  MetaProduccion,
  Mina,
  NominaMes,
  NovedadTurno,
  PeriodoMeta,
  ProduccionTurno,
  Regalia,
  Titulo,
  Trabajador,
} from "@/lib/types";

function crearAleatorio(semilla: number) {
  let s = semilla >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const azar = crearAleatorio(20261122);

/** Fecha en que se generan los datos: el día de hoy en Colombia. */
export const HOY = hoyEnColombia();
const [ANIO_HOY, MES_HOY] = HOY.split("-").map(Number);

/** Año y mes que quedan `n` meses antes del mes actual. */
function mesAtras(n: number) {
  const total = ANIO_HOY * 12 + (MES_HOY - 1) - n;
  return { anio: Math.floor(total / 12), mes: (total % 12) + 1 };
}
const mm = (mes: number) => String(mes).padStart(2, "0");
const entero = (min: number, max: number) => Math.floor(azar() * (max - min + 1)) + min;
const decimal = (min: number, max: number, dec = 1) =>
  Number((azar() * (max - min) + min).toFixed(dec));
const elegir = <T,>(lista: readonly T[]): T => lista[Math.floor(azar() * lista.length)];

/**
 * Datos de la empresa. La razón social y la actividad salen de registros públicos
 * (directorio EMIS y publicaciones de la ANM); el resto debe confirmarlo el cliente.
 */
export const EMPRESA: Empresa = {
  razonSocial: "Carbotrans Colombia S.A.S.",
  nombreCorto: "Carbotrans",
  nit: "Por confirmar",
  actividad: "Extracción de carbón (desde 2013)",
  domicilio: "Ubaté, Cundinamarca (dirección por confirmar)",
  representanteLegal: "Por confirmar",
  // Emblema recortado de la imagen de marca que entregó el cliente (public/marca/).
  // Se muestra a 36-44 px: basta la versión de 192 px (24 KB en vez de 104 KB).
  logoUrl: "/marca/carbotrans-emblema-192.png",
  portadaUrl: "/marca/carbotrans-portada-dorada.jpg",
};

const TITULAR_CLIENTE = "Carbotrans Colombia S.A.S. (por confirmar)";

export const TITULOS: Titulo[] = [
  { id: "t-833", codigo: "833", nombre: "Título 833", municipio: "Por confirmar", titular: TITULAR_CLIENTE, relacion: "TITULAR", modalidad: null },
  { id: "t-1921t", codigo: "1921T", nombre: "Título 1921T", municipio: "Por confirmar", titular: TITULAR_CLIENTE, relacion: "TITULAR", modalidad: null },
  { id: "t-012", codigo: "012", nombre: "Título 012", municipio: "Por confirmar", titular: TITULAR_CLIENTE, relacion: "TITULAR", modalidad: null },
  { id: "t-h4", codigo: "H4", nombre: "Título H4", municipio: "Por confirmar", titular: TITULAR_CLIENTE, relacion: "TITULAR", modalidad: null },
  // Según publicaciones de la ANM (Estado 171 de 2022 y Estado 096 de 2023), Carbotrans Colombia S.A.S.
  // opera bocaminas dentro de este contrato de concesión, cuyo titular es PROMINCARG S.A.S.
  {
    id: "t-867t",
    codigo: "867T",
    nombre: "Contrato de concesión 867T",
    municipio: "Guachetá, Cundinamarca",
    titular: "Sociedad de Productores Mineros de Carbón de Guachetá S.A.S. (PROMINCARG)",
    relacion: "OPERADOR",
    modalidad: "Contrato de concesión",
  },
];

const MINAS_BASE: Omit<Mina, "precioTonelada" | "categoriaMetano" | "tipoCarbon">[] = [
  { id: "m-monserrate", tituloId: "t-833", nombre: "Monserrate", estado: "ACTIVA", capacidadCocheTon: 2, direccion: "Vereda por confirmar", encargado: "Encargado Monserrate" },
  { id: "m-loma-proyecto", tituloId: "t-833", nombre: "Loma Proyecto", estado: "ACTIVA", capacidadCocheTon: 1.8, direccion: "Vereda por confirmar", encargado: "Encargado Loma" },
  { id: "m-loma-deposito", tituloId: "t-833", nombre: "Loma Depósito", estado: "MANTENIMIENTO", capacidadCocheTon: 2, direccion: "Vereda por confirmar", encargado: "Encargado Loma" },
  { id: "m-la-vega", tituloId: "t-1921t", nombre: "La Vega", estado: "ACTIVA", capacidadCocheTon: 2.5, direccion: "Vereda por confirmar", encargado: "Encargado La Vega" },
  { id: "m-1921t-b", tituloId: "t-1921t", nombre: "Mina B (por confirmar)", estado: "ACTIVA", capacidadCocheTon: 2, direccion: "Vereda por confirmar", encargado: "Encargado Mina B" },
  { id: "m-1921t-c", tituloId: "t-1921t", nombre: "Mina C (por confirmar)", estado: "ACTIVA", capacidadCocheTon: 2, direccion: "Vereda por confirmar", encargado: "Encargado Mina C" },
  { id: "m-012-a", tituloId: "t-012", nombre: "Mina 012 (por confirmar)", estado: "ACTIVA", capacidadCocheTon: 3, direccion: "Vereda por confirmar", encargado: "Encargado Mina 012" },
  { id: "m-h4-a", tituloId: "t-h4", nombre: "Mina H4-A (por confirmar)", estado: "ACTIVA", capacidadCocheTon: 2.5, direccion: "Vereda por confirmar", encargado: "Encargado H4-A" },
  { id: "m-h4-b", tituloId: "t-h4", nombre: "Mina H4-B (por confirmar)", estado: "ACTIVA", capacidadCocheTon: 2, direccion: "Vereda por confirmar", encargado: "Encargado H4-B" },
  // Bocaminas del título 867T operadas por Carbotrans según la ANM. La capacidad del coche es de ejemplo.
  { id: "m-canales", tituloId: "t-867t", nombre: "Canales", estado: "ACTIVA", capacidadCocheTon: 1.5, direccion: "Guachetá, Cundinamarca", encargado: "Encargado Canales" },
  { id: "m-diamante-siete", tituloId: "t-867t", nombre: "Diamante Siete", estado: "MANTENIMIENTO", capacidadCocheTon: 1.5, direccion: "Guachetá, Cundinamarca", encargado: "Encargado Diamante Siete" },
  { id: "m-el-mortino", tituloId: "t-867t", nombre: "El Mortiño", estado: "ACTIVA", capacidadCocheTon: 1.5, direccion: "Guachetá, Cundinamarca", encargado: "Encargado El Mortiño" },
  { id: "m-el-roble-piedro", tituloId: "t-867t", nombre: "El Roble Piedro 02P", estado: "ACTIVA", capacidadCocheTon: 1.5, direccion: "Guachetá, Cundinamarca", encargado: "Encargado El Roble" },
  { id: "m-el-volcan", tituloId: "t-867t", nombre: "El Volcán", estado: "MANTENIMIENTO", capacidadCocheTon: 1.5, direccion: "Guachetá, Cundinamarca", encargado: "Encargado El Volcán" },
];

/**
 * Categoría de metano conocida. Canales y El Mortiño: categoría III según la ANM (Estado 171 de 2022).
 * Las demás quedan por confirmar.
 */
const CATEGORIA_METANO: Record<string, CategoriaMetano> = {
  "m-canales": "III",
  "m-el-mortino": "III",
};

// Precio de venta de ejemplo por tonelada despachada (COP).
const PRECIO_TONELADA: Record<string, number> = {
  "m-monserrate": 320_000,
  "m-loma-proyecto": 300_000,
  "m-loma-deposito": 300_000,
  "m-la-vega": 350_000,
  "m-1921t-b": 320_000,
  "m-1921t-c": 320_000,
  "m-012-a": 340_000,
  "m-h4-a": 330_000,
  "m-h4-b": 310_000,
  "m-canales": 360_000,
  "m-diamante-siete": 360_000,
  "m-el-mortino": 360_000,
  "m-el-roble-piedro": 360_000,
  "m-el-volcan": 360_000,
};

export const MINAS: Mina[] = MINAS_BASE.map((m) => ({
  ...m,
  precioTonelada: PRECIO_TONELADA[m.id],
  categoriaMetano: CATEGORIA_METANO[m.id] ?? null,
  // Por confirmar con el cliente: se asume carbón térmico de consumo interno en todas las minas.
  tipoCarbon: "TERMICO",
}));

// Tamaño de la nómina y nivel de producción (coches de carbón por turno) de cada mina.
const PERFIL: Record<string, { nomina: number; coches: [number, number]; turnos: number }> = {
  "m-monserrate": { nomina: 22, coches: [6, 12], turnos: 3 },
  "m-loma-proyecto": { nomina: 8, coches: [1, 4], turnos: 1 },
  "m-loma-deposito": { nomina: 3, coches: [0, 0], turnos: 0 },
  "m-la-vega": { nomina: 30, coches: [8, 14], turnos: 3 },
  "m-1921t-b": { nomina: 14, coches: [4, 9], turnos: 2 },
  "m-1921t-c": { nomina: 10, coches: [3, 7], turnos: 2 },
  "m-012-a": { nomina: 18, coches: [5, 10], turnos: 2 },
  "m-h4-a": { nomina: 16, coches: [5, 10], turnos: 2 },
  "m-h4-b": { nomina: 9, coches: [2, 6], turnos: 2 },
  "m-canales": { nomina: 15, coches: [5, 10], turnos: 2 },
  "m-diamante-siete": { nomina: 6, coches: [0, 0], turnos: 0 },
  "m-el-mortino": { nomina: 14, coches: [5, 9], turnos: 2 },
  "m-el-roble-piedro": { nomina: 11, coches: [3, 7], turnos: 2 },
  // Suspendidas por la ANM: sin producción.
  "m-el-volcan": { nomina: 4, coches: [0, 0], turnos: 0 },
};

const NOMBRES = ["Carlos", "José", "Luis", "Jorge", "Miguel", "Andrés", "Juan", "Pedro", "Fabio", "Wilson", "Edwin", "Hernán", "Óscar", "Diego", "Javier", "Nelson", "Ramiro", "Fredy", "Yesid", "Arley"];
const APELLIDOS = ["Rodríguez", "Gómez", "Martínez", "Pérez", "Suárez", "Moreno", "Rojas", "Cárdenas", "Vargas", "Castro", "Ruiz", "Ortiz", "Barrera", "Niño", "Pinzón", "Cely", "Fonseca", "Plazas", "Avella", "Camargo"];

function estadoAleatorio(): EstadoTrabajador {
  const r = azar();
  if (r < 0.64) return "BAJO_TIERRA";
  if (r < 0.8) return "SUPERFICIE";
  if (r < 0.9) return "INCAPACITADO";
  if (r < 0.96) return "REUBICADO";
  return "RETIRADO";
}

export const TRABAJADORES: Trabajador[] = MINAS.flatMap((mina) =>
  Array.from({ length: PERFIL[mina.id].nomina }, (_, i) => ({
    id: `${mina.id}-w${i + 1}`,
    minaId: mina.id,
    cedula: String(entero(4_000_000, 1_100_000_000)),
    nombre: `${elegir(NOMBRES)} ${elegir(APELLIDOS)} ${elegir(APELLIDOS)}`,
    estado: estadoAleatorio(),
    fechaIngreso: `20${entero(15, 26)}-${String(entero(1, 12)).padStart(2, "0")}-${String(entero(1, 28)).padStart(2, "0")}`,
    observaciones: null,
  })),
);

// Registros desde el primer día de hace dos meses hasta ayer (hoy todavía no se ha reportado).
const INICIO = mesAtras(2);
const INICIO_REGISTROS = `${INICIO.anio}-${mm(INICIO.mes)}-01`;
const DIAS = rangoFechas(INICIO_REGISTROS, sumarDias(HOY, -1)).filter((f) => diaSemana(f) !== 0);

export const PRODUCCION: ProduccionTurno[] = MINAS.flatMap((mina) => {
  const p = PERFIL[mina.id];
  if (p.turnos === 0) return [];
  return DIAS.flatMap((fecha) =>
    Array.from({ length: p.turnos }, (_, t) => {
      const turno = (t + 1) as 1 | 2 | 3;
      const carbon = entero(p.coches[0], p.coches[1]);
      const registro: ProduccionTurno = {
        id: `${mina.id}-${fecha}-${turno}`,
        minaId: mina.id,
        fecha,
        turno,
        cochesCarbon: carbon,
        cochesPena: entero(Math.floor(carbon * 0.3), Math.ceil(carbon * 0.8)),
        capacidadCocheTon: mina.capacidadCocheTon,
        registradoPor: mina.encargado,
        observaciones: null,
        ...revisionInicial(fecha, mina.encargado),
      };
      // Algunos registros fueron corregidos después por Ingeniería.
      if (azar() < 0.05) {
        const nuevo = registro.cochesCarbon + elegir([-2, -1, 1, 2]);
        return revisar(
          registro,
          { cochesCarbon: Math.max(0, nuevo) },
          sumarDias(fecha, 1),
          "Ingeniería",
          `Coches de carbón: ${registro.cochesCarbon} → ${Math.max(0, nuevo)}. Motivo: el encargado reportó mal el conteo.`,
        );
      }
      return registro;
    }),
  );
});

const DESTINOS = ["Acopio Sogamoso", "Termoeléctrica", "Coquizadora", "Cliente industrial"];

// Placas de ejemplo (inventadas). Se reparten en orden para no cambiar la secuencia de números al azar.
const PLACAS = ["TKR482", "SXK219", "WFL735", "TMB604", "SNY318", "UPQ927", "TJD150", "SWG863"];
let placasUsadas = 0;
const placaDemo = () => PLACAS[placasUsadas++ % PLACAS.length];

/** Toneladas de carbón que produce una mina en un día típico, según su perfil. */
function produccionDiaria(mina: Mina | Omit<Mina, "precioTonelada">) {
  const p = PERFIL[mina.id];
  return ((p.coches[0] + p.coches[1]) / 2) * p.turnos * mina.capacidadCocheTon;
}

// Los despachos siguen a la producción: se despacha más o menos lo que se saca (camiones de 16 a 32 t).
export const DESPACHOS: Despacho[] = MINAS.filter((m) => PERFIL[m.id].turnos > 0).flatMap((mina) => {
  const diario = produccionDiaria(mina);
  const probabilidad = Math.min(0.6, (diario / 24) * 0.6);
  const viajesMedios = Math.max(1, diario / 24 / probabilidad);
  return DIAS.filter(() => azar() < probabilidad).map((fecha) => {
    const viajes = Math.max(1, Math.round(viajesMedios * decimal(0.7, 1.3, 2)));
    const despacho: Despacho = {
      id: `${mina.id}-d-${fecha}`,
      minaId: mina.id,
      fecha,
      viajes,
      toneladas: Number((viajes * decimal(16, 32)).toFixed(1)),
      cenizasPct: decimal(7, 21),
      destino: elegir(DESTINOS),
      placa: placaDemo(),
      ...revisionInicial(fecha, "Acopio"),
    };
    if (azar() < 0.06) {
      const cenizas = Number((despacho.cenizasPct + decimal(-1.5, 1.5)).toFixed(1));
      return revisar(
        despacho,
        { cenizasPct: cenizas },
        sumarDias(fecha, 2),
        "Ingeniería",
        `Cenizas: ${despacho.cenizasPct} % → ${cenizas} %. Motivo: llegó el resultado del laboratorio.`,
      );
    }
    return despacho;
  });
});

// Regalías: de enero al mes anterior declarados; el mes en curso, pendiente.
// Algunas novedades de turno recientes, para ver cómo se muestran.
export const NOVEDADES: NovedadTurno[] = [
  { minaId: "m-monserrate", dias: 1, turno: 2, tipo: "EQUIPOS", descripcion: "Se dañó el malacate a media jornada; se reparó en dos horas." },
  { minaId: "m-la-vega", dias: 1, turno: 1, tipo: "VENTILACION", descripcion: "Lectura de metano de 0,8 % en el frente 3. Se reforzó la ventilación antes de seguir." },
  { minaId: "m-la-vega", dias: 2, turno: 3, tipo: "PERSONAL", descripcion: "Faltaron dos picadores por calamidad familiar." },
  { minaId: "m-canales", dias: 2, turno: 1, tipo: "TERRENO", descripcion: "Caída de roca menor en la galería principal, sin lesionados. Se cambiaron dos puertas de madera." },
  { minaId: "m-012-a", dias: 3, turno: 2, tipo: "SEGURIDAD", descripcion: "Trabajador con golpe leve en la mano; se atendió en el botiquín y siguió en superficie." },
].map((n, i) => {
  const fecha = sumarDias(HOY, -n.dias);
  return {
    id: `nov-${i + 1}`,
    minaId: n.minaId,
    fecha,
    turno: n.turno as 1 | 2 | 3,
    tipo: n.tipo as NovedadTurno["tipo"],
    descripcion: n.descripcion,
    registradoPor: `Encargado ${MINAS.find((m) => m.id === n.minaId)?.nombre ?? ""}`.trim(),
  };
});

export const REGALIAS: Regalia[] = MINAS.filter((m) => PERFIL[m.id].turnos > 0).flatMap((mina) =>
  Array.from({ length: MES_HOY }, (_, i) => {
    const mes = i + 1;
    const p = PERFIL[mina.id];
    const base = ((p.coches[0] + p.coches[1]) / 2) * p.turnos * 25 * mina.capacidadCocheTon;
    const declarado = mes < MES_HOY;
    const fecha = declarado ? finDeMes(ANIO_HOY, mes) : HOY;
    const regalia: Regalia = {
      id: `${mina.id}-r-${ANIO_HOY}-${mes}`,
      minaId: mina.id,
      anio: ANIO_HOY,
      mes,
      toneladasDeclaradas: Math.round(base * decimal(0.85, 1.1, 2)),
      estado: declarado ? "DECLARADO" : "PENDIENTE",
      soporte: declarado ? `radicado-${mina.id}-${ANIO_HOY}-${mm(mes)}.pdf` : undefined,
      ...revisionInicial(fecha, "Ingeniería"),
    };
    if (declarado && azar() < 0.1) {
      const nuevas = Math.round(regalia.toneladasDeclaradas * decimal(0.97, 1.03, 2));
      return revisar(
        regalia,
        { toneladasDeclaradas: nuevas },
        sumarDias(fecha, 5),
        "Ingeniería",
        `Toneladas declaradas: ${regalia.toneladasDeclaradas} → ${nuevas}. Motivo: ajuste solicitado por la ANM.`,
      );
    }
    return regalia;
  }),
);

/** Metas de ejemplo: cada mina con producción tiene una, con periodos distintos para mostrar las tres opciones. */
const PERIODO_META: Record<string, PeriodoMeta> = {
  "m-monserrate": "QUINCENAL",
  "m-h4-a": "DIARIA",
};

export const METAS: MetaProduccion[] = MINAS.filter((m) => PERFIL[m.id].turnos > 0).map((mina) => {
  const diario = produccionDiaria(mina);
  const periodo = PERIODO_META[mina.id] ?? "MENSUAL";
  const dias = { DIARIA: 1, QUINCENAL: 13, MENSUAL: 26 }[periodo];
  const redondeo = periodo === "DIARIA" ? 5 : 50;
  return {
    minaId: mina.id,
    periodo,
    toneladas: Math.round((diario * dias * 1.05) / redondeo) * redondeo,
  };
});

/** Costo mensual de ejemplo de un trabajador (salario más prestaciones), en pesos. */
function salarioDemo(t: Pick<Trabajador, "estado" | "cedula">): number {
  const base = { BAJO_TIERRA: 3_100_000, SUPERFICIE: 2_400_000, INCAPACITADO: 1_900_000, REUBICADO: 2_400_000, RETIRADO: 0 }[t.estado];
  // Variación fija por trabajador según su cédula (horas extra, antigüedad).
  return base + (Number(t.cedula.slice(-3)) % 9) * 50_000;
}

/** Meses con nómina cargada: los dos anteriores al actual. La del mes en curso aún falta. */
export const MESES_CON_NOMINA = [mesAtras(2), mesAtras(1)];

export const NOMINAS: NominaMes[] = MINAS.flatMap((mina) => {
  const activos = TRABAJADORES.filter((t) => t.minaId === mina.id && t.estado !== "RETIRADO");
  const total = activos.reduce((s, t) => s + salarioDemo(t), 0);
  return MESES_CON_NOMINA.map(({ anio, mes }, i) => {
    const fecha = sumarDias(finDeMes(anio, mes), 3);
    const archivo = `nomina-${mina.id.replace("m-", "")}-${anio}-${mm(mes)}.xlsx`;
    const nomina: NominaMes = {
      id: `${mina.id}-n-${anio}-${mes}`,
      minaId: mina.id,
      anio,
      mes,
      archivo,
      trabajadores: activos.length,
      totalPesos: Math.round(total * (i === 0 ? 0.97 : 1)),
      cargadoPor: "Ingeniería",
      fechaCarga: fecha,
      ...revisionInicial(fecha, "Ingeniería", `Nómina cargada (${archivo})`),
    };
    return mina.id === "m-la-vega" && i === 1
      ? revisar(
          nomina,
          { totalPesos: nomina.totalPesos + 2_350_000 },
          sumarDias(fecha, 4),
          "Ingeniería",
          "Total: se volvió a cargar con las horas extra de la última semana.",
        )
      : nomina;
  });
});

/**
 * Ajustes de ejemplo de septiembre y octubre: transporte y materiales, proporcionales a lo despachado
 * (unos $ 70.000 y $ 60.000 por tonelada). Así el margen de ejemplo se parece más a uno real.
 */
export const AJUSTES: AjusteMargen[] = MINAS.filter((m) => PERFIL[m.id].turnos > 0).flatMap((mina) =>
  MESES_CON_NOMINA.flatMap(({ anio, mes }) => {
    const desde = `${anio}-${mm(mes)}-01`;
    const toneladas = DESPACHOS.filter((d) => d.minaId === mina.id && d.fecha >= desde && d.fecha <= finDeMes(anio, mes)).reduce(
      (s, d) => s + d.toneladas,
      0,
    );
    const redondear = (n: number) => Math.round(n / 100_000) * 100_000;
    return [
      { id: `${mina.id}-a-${anio}-${mes}-t`, minaId: mina.id, anio, mes, concepto: "Transporte a acopio", valor: -redondear(toneladas * 70_000) },
      { id: `${mina.id}-a-${anio}-${mes}-m`, minaId: mina.id, anio, mes, concepto: "Materiales y explosivos", valor: -redondear(toneladas * 60_000) },
    ];
  }),
);

// ── Requerimientos de la autoridad minera ─────────────────────────────

const ANM_ESTADO_171_2022 =
  "https://anm.gov.co/sites/default/files/atencion_minero/ESTADO%20171%20DE%2030%20DE%20SEPTIEMBRE%20DE%202022.pdf";
const ANM_ESTADO_096_2023 =
  "https://anm.gov.co/sites/default/files/atencion_minero/ESTADO%20096%20DEL%2022%20DE%20JUNIO%20DE%202023.pdf";

/**
 * Título 867T: requerimientos reales publicados por la ANM para las bocaminas que opera Carbotrans.
 * Son de 2022 y 2023, por eso quedan "por verificar": hay que revisar su estado actual en el expediente.
 * Los demás títulos llevan ejemplos inventados para mostrar los plazos y las alertas.
 */
export const REQUERIMIENTOS: RequerimientoANM[] = [
  {
    id: "rq-1", tituloId: "t-867t", minaId: "m-canales", acto: "Auto GSC-ZC N.º 1269", fecha: "2022-09-28",
    descripcion: "Perforar los barrenos de la malla de voladura en húmedo: la mina es de categoría III por concentración de metano.",
    norma: "Decreto 1886 de 2015", estado: "POR_VERIFICAR", fuente: ANM_ESTADO_171_2022,
  },
  {
    id: "rq-2", tituloId: "t-867t", minaId: "m-el-mortino", acto: "Auto GSC-ZC N.º 1269", fecha: "2022-09-28",
    descripcion: "Perforar los barrenos de la malla de voladura en húmedo: la mina es de categoría III por concentración de metano.",
    norma: "Decreto 1886 de 2015", estado: "POR_VERIFICAR", fuente: ANM_ESTADO_171_2022,
  },
  {
    id: "rq-3", tituloId: "t-867t", minaId: "m-canales", acto: "Auto GSC-ZC N.º 1269", fecha: "2022-09-28",
    descripcion: "Implementar monitoreo continuo y permanente de metano y oxígeno en las vías de transporte y ventilación.",
    norma: "Decreto 1886 de 2015, art. 47", estado: "POR_VERIFICAR", fuente: ANM_ESTADO_171_2022,
  },
  {
    id: "rq-4", tituloId: "t-867t", minaId: "m-el-mortino", acto: "Auto GSC-ZC N.º 1269", fecha: "2022-09-28",
    descripcion: "Implementar monitoreo continuo y permanente de metano y oxígeno en las vías de transporte y ventilación.",
    norma: "Decreto 1886 de 2015, art. 47", estado: "POR_VERIFICAR", fuente: ANM_ESTADO_171_2022,
  },
  {
    id: "rq-5", tituloId: "t-867t", acto: "Auto GSC-ZC N.º 1269", fecha: "2022-09-28",
    descripcion: "Elaborar el estudio geológico con plano de concentraciones de metano en los mantos de carbón de Canales y El Mortiño.",
    norma: "Decreto 1886 de 2015, art. 62", estado: "POR_VERIFICAR", fuente: ANM_ESTADO_171_2022,
  },
  {
    id: "rq-6", tituloId: "t-867t", minaId: "m-diamante-siete", acto: "Auto GSC-ZC N.º 1269", fecha: "2022-09-28",
    descripcion: "Presentar plan de acción y mantenimiento con cronograma, personal de operación y supervisión, y procedimientos de trabajo seguro (Canales y Diamante Siete).",
    norma: "Decretos 1886 de 2015 y 944 de 2022", estado: "POR_VERIFICAR", fuente: ANM_ESTADO_171_2022,
  },
  {
    id: "rq-7", tituloId: "t-867t", minaId: "m-diamante-siete", acto: "Auto GSC-ZC N.º 1269", fecha: "2022-09-28",
    descripcion: "Presentar los resultados de la investigación del accidente por explosión de metano del 14 de junio de 2022.",
    estado: "POR_VERIFICAR", fuente: ANM_ESTADO_171_2022,
  },
  {
    id: "rq-8", tituloId: "t-867t", minaId: "m-el-roble-piedro", acto: "Auto VSCSMZC 445", fecha: "2023-06-21",
    descripcion: "Instalar un sistema de freno autónomo para la vagoneta del inclinado principal.",
    estado: "POR_VERIFICAR", fuente: ANM_ESTADO_096_2023,
  },
  {
    id: "rq-9", tituloId: "t-867t", minaId: "m-el-roble-piedro", acto: "Auto VSCSMZC 445", fecha: "2023-06-21",
    descripcion: "Ajustar el plan de ventilación por el cambio de ventilador del 21 de diciembre de 2022.",
    estado: "POR_VERIFICAR", fuente: ANM_ESTADO_096_2023,
  },
  {
    id: "rq-10", tituloId: "t-867t", minaId: "m-el-mortino", acto: "Auto VSCSMZC 445", fecha: "2023-06-21",
    descripcion: "Continuar la socialización de los procedimientos de trabajo seguro (PTS) y reprogramar las capacitaciones de SST pendientes.",
    estado: "POR_VERIFICAR", fuente: ANM_ESTADO_096_2023,
  },
  {
    id: "rq-11", tituloId: "t-867t", minaId: "m-diamante-siete", acto: "Auto VSCSMZC 445", fecha: "2023-06-21",
    descripcion: "Se mantiene la suspensión de labores: la bocamina no está aprobada en la viabilidad ambiental del título.",
    estado: "POR_VERIFICAR", fuente: ANM_ESTADO_096_2023,
  },
  {
    id: "rq-12", tituloId: "t-867t", minaId: "m-el-volcan", acto: "Auto VSCSMZC 445", fecha: "2023-06-21",
    descripcion: "Se mantiene la suspensión de labores: la bocamina no está incluida en el Plan de Manejo Ambiental del título.",
    estado: "POR_VERIFICAR", fuente: ANM_ESTADO_096_2023,
  },
  // Ejemplos inventados para los títulos del cliente.
  {
    id: "rq-e1", tituloId: "t-1921t", acto: "Ejemplo · obligación del título", fecha: sumarDias(HOY, -27),
    descripcion: "Renovar la póliza minero-ambiental del título.", norma: "Ley 685 de 2001, art. 280",
    vence: sumarDias(HOY, 7), estado: "PENDIENTE",
  },
  {
    id: "rq-e2", tituloId: "t-833", minaId: "m-monserrate", acto: "Ejemplo · visita de fiscalización", fecha: sumarDias(HOY, -39),
    descripcion: "Presentar el plan de ventilación actualizado con el aforo de caudales.", norma: "Decreto 1886 de 2015",
    vence: sumarDias(HOY, -9), estado: "PENDIENTE",
  },
  {
    id: "rq-e3", tituloId: "t-h4", minaId: "m-h4-a", acto: "Ejemplo · visita de fiscalización", fecha: sumarDias(HOY, -18),
    descripcion: "Instalar señalización de seguridad y malla de protección en el tambor del inclinado.",
    vence: sumarDias(HOY, 12), estado: "EN_CURSO",
  },
  {
    id: "rq-e4", tituloId: "t-012", acto: "Ejemplo · obligación del título", fecha: sumarDias(HOY, -58),
    descripcion: "Declarar producción y pagar regalías del III trimestre de 2026.",
    vence: sumarDias(HOY, -44), estado: "CUMPLIDO",
  },
];

// ── Regalías ──────────────────────────────────────────────────────────

/**
 * Precio base UPME de carbón térmico de consumo interno ($/t). Si el carbón de la mina es metalúrgico,
 * el administrador debe ajustar el valor con la resolución correspondiente.
 */
// Precios base de liquidación de regalías de carbón de consumo interno ($/t), por trimestre y tipo de carbón.
// I trimestre: soporte técnico de la Res. UPME 1130 de 2025. II: Res. UPME 214 de 2026. III: Res. UPME 477 de 2026.
const FUENTE_T1 = "Proyecto de la UPME (soporte técnico de la Res. 1130 de 2025)";
const FUENTE_T2 = "Resolución UPME 214 de 2026";
const FUENTE_T3 = "Resolución UPME 477 de 2026";
const FUENTE_T4 = "Pendiente de la resolución de la UPME";

export const PRECIOS_BASE_UPME: PrecioBaseRegalia[] = [
  { anio: 2026, trimestre: 1, tipoCarbon: "TERMICO", precio: 223_284.48, fuente: FUENTE_T1, confirmado: false },
  { anio: 2026, trimestre: 1, tipoCarbon: "METALURGICO", precio: 306_160.72, fuente: FUENTE_T1, confirmado: false },
  { anio: 2026, trimestre: 1, tipoCarbon: "ANTRACITA", precio: 1_410_411.96, fuente: FUENTE_T1, confirmado: false },
  { anio: 2026, trimestre: 2, tipoCarbon: "TERMICO", precio: 226_313.88, fuente: FUENTE_T2, confirmado: true },
  { anio: 2026, trimestre: 2, tipoCarbon: "METALURGICO", precio: 296_955.98, fuente: FUENTE_T2, confirmado: true },
  { anio: 2026, trimestre: 2, tipoCarbon: "ANTRACITA", precio: 1_062_249.32, fuente: FUENTE_T2, confirmado: true },
  { anio: 2026, trimestre: 3, tipoCarbon: "TERMICO", precio: 222_641.32, fuente: FUENTE_T3, confirmado: true },
  { anio: 2026, trimestre: 3, tipoCarbon: "METALURGICO", precio: 289_629.93, fuente: FUENTE_T3, confirmado: true },
  { anio: 2026, trimestre: 3, tipoCarbon: "ANTRACITA", precio: 659_983.94, fuente: FUENTE_T3, confirmado: true },
  { anio: 2026, trimestre: 4, tipoCarbon: "TERMICO", precio: null, fuente: FUENTE_T4, confirmado: false },
  { anio: 2026, trimestre: 4, tipoCarbon: "METALURGICO", precio: null, fuente: FUENTE_T4, confirmado: false },
  { anio: 2026, trimestre: 4, tipoCarbon: "ANTRACITA", precio: null, fuente: FUENTE_T4, confirmado: false },
];
