// ─────────────────────────────────────────────────────────────
// Imágenes de comidas para la sección de Alimentación
//
// La imagen se elige a partir del texto que ve el usuario (la
// descripción en español). Así, si la comida dice "Salmón al horno",
// la foto es de salmón, aunque la IA haya puesto otro img_query o el
// usuario haya editado la descripción.
//
// Orden de búsqueda:
//   1. descripción (español)  2. img_query (inglés, de la IA)
//   3. tipo de comida (Desayuno, Almuerzo, Cena…)  4. imagen general
//
// Todas las fotos son de Unsplash (licencia libre) y se revisaron una
// por una para que muestren el alimento que indican.
// ─────────────────────────────────────────────────────────────

const UNSPLASH = 'https://images.unsplash.com/photo-';

// id de foto de Unsplash por alimento
const FOTOS = {
  salmon: '1519708227418-c8fd9a32b7a2',
  pescado: '1785800930168-2aab343af264',
  atun: '1779914942318-494c24cd8530',
  camaron: '1762631882900-e3174bada2ed',
  pollo: '1532550907401-a500c9a57435',
  polloArroz: '1762631383378-115f2d4cbe07',
  carne: '1546964124-0cce460f38ef',
  chili: '1790701909034-6c7b45c7b58a',
  huevosRevueltos: '1687630433865-f86f07be989a',
  huevoFrito: '1562918005-50afb98e5d32',
  omelette: '1510693206972-df098062cb71',
  tofu: '1762305194201-077e7e23ccf2',
  lentejas: '1648455320791-a667c8aab7e4',
  avena: '1685600049052-0e0c079e9cf9',
  yogur: '1633104060731-32143505bacc',
  granola: '1641536885341-301aeb52f1c0',
  pancakes: '1528207776546-365bb710ee93',
  batido: '1622597467836-f3285f2131b8',
  batidoProteina: '1558017487-06bf9f82613a',
  tostadaAguacate: '1783307525039-b92506474dc8',
  tostadaHuevo: '1761027101486-d0403a229f88',
  pan: '1612827788868-c8632040ab64',
  queso: '1627935722051-395636b0d8a5',
  manzanaMani: '1572269852948-434ae794bb1b',
  frutosSecos: '1608797178948-33eecffb3728',
  banano: '1571771894821-ce9b6c11b08e',
  frutas: '1519996529931-28324d5a630e',
  bowlFrutas: '1610441009633-b6ca9c6d4be2',
  pasta: '1621996346565-e3dbc646d9a9',
  arroz: '1516684732162-798a0062be99',
  bowl: '1623428187969-5da2dcea5ebf',
  pokeBowl: '1546069901-ba9599a7e63c',
  sandwich: '1553909489-cd47e0907980',
  wrap: '1626700051175-6818013e1d4f',
  sopa: '1612108438004-257c47560118',
  crema: '1757489345059-31d51e241a3e',
  papa: '1633959639799-6d3f66e05710',
  verduras: '1770119027724-cc85afb2cae5',
  brocoli: '1762565594570-f525e80765f4',
  ensalada: '1512621776951-a57141f2eefd',
};

// Reglas: [prioridad, foto, expresión]. Gana la de menor prioridad; si
// empatan, la que aparece primero en el texto (el alimento principal
// suele nombrarse primero: "Pechuga de pollo con arroz y ensalada").
// Prioridad 0: platos combinados y sopas/cremas · 1: proteína o base del plato
// 2: acompañantes y carbohidratos · 3: frutas, verduras y ensaladas.
const REGLAS = [
  [0, 'atun', /ensalada (de|con) atun|tuna salad/],
  [0, 'polloArroz', /arroz con pollo|pollo con arroz|chicken (and |with )?rice/],
  [0, 'manzanaMani', /manzana con (mantequilla|crema) de (mani|cacahuate)|apple (with )?peanut butter/],
  [0, 'tostadaHuevo', /tostadas? (integral(es)? )?con (aguacate|palta) y huevo|avocado toast (with )?egg/],
  [0, 'tostadaAguacate', /tostadas? (integral(es)? )?(con|de) (aguacate|palta)|avocado toast/],
  [0, 'crema', /^(crema|pure) de/],
  [0, 'sopa', /^(sopa|caldo|consome|ajiaco|sancocho)\b/],
  [0, 'batidoProteina', /batido (de|con) proteina|shake de proteina|proteina (en polvo|whey)|\bwhey\b|protein (shake|smoothie)/],

  [1, 'salmon', /salmon/],
  [1, 'atun', /\batun\b|\btuna\b/],
  [1, 'camaron', /camaron(es)?|langostino|gamba|shrimp|prawn/],
  [1, 'pescado', /pescado|tilapia|merluza|bagre|mojarra|corvina|trucha|bacalao|\bfish\b|\bcod\b/],
  [1, 'pollo', /pollo|pechuga|\bpavo\b|chicken|turkey/],
  [1, 'chili', /chili|carne molida|ground beef/],
  [1, 'carne', /\bcarne\b|\bres\b|lomo|filete|bistec|solomillo|ternera|cerdo|beef|steak|pork/],
  [1, 'omelette', /omelet(te)?|tortilla (de|con) (huevo|claras)|frittata/],
  [1, 'huevosRevueltos', /huevos? revueltos?|pericos?|scrambled/],
  [1, 'huevoFrito', /huevos?|claras?|\beggs?\b/],
  [1, 'tofu', /tofu|tempeh/],
  [1, 'lentejas', /lentejas?|frijol(es)?|garbanzos?|alubias?|legumbres?|lentils?|beans|chickpeas?/],
  [1, 'avena', /avena|porridge|oat(meal|s)?/],
  [1, 'yogur', /yog(h)?ur(t)?|kefir|skyr/],
  [1, 'pancakes', /pancakes?|panqueques?|hot ?cakes?|crepes?|waffles?/],
  [1, 'batido', /batido|smoothie|licuado|jugo|zumo|shake/],
  [1, 'granola', /granola|muesli|cereal/],

  [2, 'pasta', /pasta|espagueti|spaghetti|macarron(es)?|fideos|penne|lasa(ñ|n)a|noodles?/],
  [2, 'bowl', /\bbowl\b|quinoa|quinua|buddha/],
  [2, 'sandwich', /sandwich|s(a|á)ndwich|emparedado|sanduche|bocadillo/],
  [2, 'wrap', /\bwraps?\b|burrito|tortilla integral|fajitas?|quesadilla/],
  [2, 'crema', /crema de|pure de (calabaza|ahuyama|zanahoria)|cream soup/],
  [2, 'sopa', /sopa|caldo|consome|ajiaco|sancocho|soup|broth|stew/],
  [2, 'arroz', /arroz|rice/],
  [2, 'papa', /papas?|patatas?|batatas?|boniato|camote|yuca|potato(es)?/],
  [2, 'tostadaAguacate', /aguacate|palta|avocado/],
  [2, 'pan', /tostadas?|\bpan\b|toast|bread/],
  [2, 'queso', /queso|requeson|cottage|cheese/],

  [3, 'manzanaMani', /mantequilla de mani|crema de mani|peanut butter/],
  [3, 'frutosSecos', /almendras?|nueces|\bnuez\b|frutos secos|mani\b|cacahuates?|pistachos?|semillas|nuts|almonds?/],
  [3, 'banano', /banan[oa]s?|platanos?|banana/],
  [3, 'bowlFrutas', /fresas?|frutos rojos|arandanos|moras?|berries|strawberr/],
  [3, 'frutas', /frutas?|manzanas?|peras?|mango|papaya|pina|naranjas?|kiwi|melon|sandia|uvas?|fruit|apple/],
  [3, 'brocoli', /brocoli|broccoli/],
  [3, 'verduras', /verduras|vegetales|hortalizas|calabac[ií]n|esparragos|espinaca|vegetables|veggies/],
  [3, 'ensalada', /ensalada|salad/],
];

// Respaldo por tipo de comida (campo "nombre")
const RESPALDO_TIPO = [
  [/pre.?entreno|post.?entreno|recuperacion/, 'batidoProteina'],
  [/desayuno|breakfast/, 'tostadaHuevo'],
  [/media manana|merienda|snack|tentempie|colacion|onces/, 'frutas'],
  [/almuerzo|comida|lunch/, 'pokeBowl'],
  [/cena|dinner/, 'bowl'],
];
const FOTO_GENERAL = 'pokeBowl';

const normalizar = (txt) =>
  String(txt || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');

function buscarEnTexto(texto) {
  const t = normalizar(texto);
  if (!t.trim()) return null;
  let mejor = null;
  for (const [prioridad, foto, expr] of REGLAS) {
    const m = expr.exec(t);
    if (!m) continue;
    if (!mejor || prioridad < mejor.prioridad || (prioridad === mejor.prioridad && m.index < mejor.indice)) {
      mejor = { prioridad, foto, indice: m.index };
    }
  }
  return mejor ? mejor.foto : null;
}

function fotoRespaldo(nombreComida) {
  const n = normalizar(nombreComida);
  for (const [expr, foto] of RESPALDO_TIPO) {
    if (expr.test(n)) return foto;
  }
  return FOTO_GENERAL;
}

const url = (foto, ancho) =>
  `${UNSPLASH}${FOTOS[foto]}?auto=format&fit=crop&w=${ancho}&h=${Math.round(ancho * 0.42)}&q=80`;

const imagen = (foto) => ({
  src: url(foto, 900),
  srcSet: [600, 900, 1400].map((w) => `${url(foto, w)} ${w}w`).join(', '),
});

/**
 * Devuelve la imagen para una comida del plan.
 * @returns {{ src: string, srcSet: string, fallback: string }}
 *   fallback: imagen del tipo de comida, por si la principal no carga.
 */
export function getMealImage(meal = {}) {
  const respaldo = fotoRespaldo(meal.nombre);
  const foto = buscarEnTexto(meal.descripcion) || buscarEnTexto(meal.img_query) || respaldo;
  return { ...imagen(foto), fallback: url(foto === respaldo ? FOTO_GENERAL : respaldo, 900) };
}
