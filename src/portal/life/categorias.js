// Categories of the movements. The base set only uses well-known shops and generic words: anything
// personal (creditors, family…) is added by the user and lives in the account settings.

export const PALETA = ["#2ED39A", "#4FA377", "#A3E635", "#B39DFF", "#FFC24B", "#4FD1E8", "#FF6FA5", "#8FBF9A", "#F59E0B", "#7DD3FC", "#C084FC", "#94A3B8"];

export const CATEGORIAS_BASE = [
  { id: "super", nombre: "Supermercado", color: "#4FA377" },
  { id: "restaurantes", nombre: "Restaurantes y bares", color: "#FFC24B" },
  { id: "transporte", nombre: "Transporte y gasolina", color: "#4FD1E8" },
  { id: "suscripciones", nombre: "Suscripciones y apps", color: "#B39DFF" },
  { id: "compras", nombre: "Compras", color: "#FF6FA5" },
  { id: "salud", nombre: "Salud y cuidado personal", color: "#2ED39A" },
  { id: "viajes", nombre: "Viajes y ocio", color: "#7DD3FC" },
  { id: "casa", nombre: "Casa y hogar", color: "#A3E635" },
  { id: "impuestos", nombre: "Impuestos", color: "#94A3B8" },
  { id: "telefono", nombre: "Teléfono e internet", color: "#C084FC" },
  { id: "otros", nombre: "Otros", color: "#8FBF9A" },
];

// pattern (case-insensitive regular expression) → category id; the first rule that matches wins
export const REGLAS_CAT_BASE = [
  { texto: "mercadona|gadis|carrefour|lidl|alcampo|eroski|supermercado|cancelo|aldi|hipercor|consum|\\bdia\\b", cat: "super" },
  { texto: "restaur|\\bbar\\b|kebab|sushi|pizz|pasta|taberna|caf[eé]|sidrer|mcdonald|burger|pasteler|cervecer|doner|vinaio|eataly|paul\\b|figon|asador", cat: "restaurantes" },
  { texto: "petroprix|repsol|galp|cepsa|gasol|autopista|uber|cabify|renfe|alsa|transport for london|wiener linien|metro|parking|telpark|estacionamiento", cat: "transporte" },
  { texto: "spotify|netflix|youtube|apple|icloud|chatgpt|openai|claude|anthropic|\\bnba\\b|disney|hbo|prime video|plan metal|tarifa del plan", cat: "suscripciones" },
  { texto: "amazon|zalando|adidas|el corte ingl|decathlon|pccomponentes|libreria|tennis point|klarna|sequra", cat: "compras" },
  { texto: "clinica|cl[ií]nica|farmacia|dentista|fisio|dietetica|synergym|gimnasio|peluquer|barber", cat: "salud" },
  { texto: "hotel|eurostars|booking|airbnb|ryanair|vueling|iberia|catedral|museo|club baloncesto|eistraum", cat: "viajes" },
  { texto: "iberdrola|endesa|naturgy|alquiler|ikea|leroy", cat: "casa" },
  { texto: "agencia tributaria|tributos|agencia estatal|dgt", cat: "impuestos" },
  { texto: "vodafone|movistar|orange|digi mobil|yoigo", cat: "telefono" },
];

export const configBase = () => ({ categorias: CATEGORIAS_BASE.map((c) => ({ ...c })), reglasCat: REGLAS_CAT_BASE.map((r) => ({ ...r })) });

const compila = (texto) => {
  try {
    return new RegExp(texto, "i");
  } catch {
    return null; // a bad rule is ignored
  }
};

// Effective category of a movement: the one chosen by hand, else the first matching rule
export const categoriaDe = (concepto, categoriaId, config) => {
  const cats = config?.categorias || [];
  if (categoriaId) {
    const c = cats.find((x) => x.id === categoriaId);
    if (c) return c;
  }
  for (const r of config?.reglasCat || []) {
    const re = compila(r.texto);
    if (re && re.test(concepto)) return cats.find((x) => x.id === r.cat) || null;
  }
  return null;
};

export const escapaRegex = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export const nuevoId = () => "c" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
