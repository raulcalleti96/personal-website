// Sample data for Empire_Life. Generated from today's date so the panel always looks current.
// Real data (Excel for finances, calendar feeds…) replaces these builders later.
import { iso, fechaCorta as fc } from "./util.jsx";

export const buildData = (hoy, nombre) => {
  const dia = (n) => {
    const d = new Date(hoy);
    d.setDate(d.getDate() + n);
    return d;
  };
  const fechaCorta = (d) => fc(d);

  // Deterministic "random" numbers so the sample doesn't change on every visit.
  let semilla = 7;
  const azar = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;

  const persona = { nombre, ciudad: "Zamora", lat: 41.5033, lon: -5.7446, foco: "Cerrar Empire_Life y dormir antes de las 00:00" };

  const vence = [
    { id: "seguro-coche", que: "Avisar al seguro del coche", detalle: "Se renueva solo el " + fechaCorta(dia(35)) + " por 412 € (el año pasado, 389 €). Hay que avisar un mes antes.", fecha: iso(dia(5)), tipo: "coche" },
    { id: "ibi", que: "IBI · segundo plazo", detalle: "Se cobra de la cuenta: 286,40 €", fecha: iso(dia(7)), tipo: "casa" },
    { id: "itv", que: "ITV del coche", detalle: "Pide cita: en diciembre se llenan", fecha: iso(dia(26)), tipo: "coche" },
    { id: "garantia-lavadora", que: "Garantía de la lavadora", detalle: "Bosch, comprada hace 3 años. Si hace ruido, ahora", fecha: iso(dia(31)), tipo: "casa" },
    { id: "caldera", que: "Revisión de la caldera", detalle: "Obligatoria cada 2 años", fecha: iso(dia(58)), tipo: "casa" },
    { id: "dni", que: "Renovar el DNI", detalle: "Caduca. Cita previa en la policía", fecha: iso(dia(110)), tipo: "papeles" },
  ];

  const diaDelMes = hoy.getDate();
  const gastosBase = [
    { d: 1, concepto: "Alquiler", importe: 750, categoria: "casa" },
    { d: 1, concepto: "Gimnasio", importe: 39.9, categoria: "suscripciones" },
    { d: 2, concepto: "Supermercado", importe: 84.35, categoria: "comida" },
    { d: 3, concepto: "Gasolina", importe: 62.1, categoria: "transporte" },
    { d: 4, concepto: "Luz", importe: 48.6, categoria: "casa" },
    { d: 5, concepto: "Netflix", importe: 13.99, categoria: "suscripciones" },
    { d: 6, concepto: "Cena con Marta", importe: 58, categoria: "ocio" },
    { d: 7, concepto: "Supermercado", importe: 71.2, categoria: "comida" },
    { d: 8, concepto: "Farmacia", importe: 12.45, categoria: "salud" },
    { d: 9, concepto: "Fibra y móvil", importe: 45, categoria: "casa" },
    { d: 9, concepto: "Spotify", importe: 11.99, categoria: "suscripciones" },
    { d: 10, concepto: "Mercado", importe: 38.7, categoria: "comida" },
    { d: 11, concepto: "Entradas del cine", importe: 19, categoria: "ocio" },
    { d: 12, concepto: "Supermercado", importe: 66.8, categoria: "comida" },
    { d: 12, concepto: "Regalo cumple Laura", importe: 35, categoria: "otros" },
    { d: 13, concepto: "Café", importe: 2.8, categoria: "comida" },
    { d: 14, concepto: "Pádel", importe: 12, categoria: "ocio" },
    { d: 15, concepto: "Claude Pro", importe: 18, categoria: "suscripciones" },
    { d: 16, concepto: "Supermercado", importe: 79.4, categoria: "comida" },
    { d: 17, concepto: "Gasolina", importe: 58.3, categoria: "transporte" },
    { d: 18, concepto: "Fisio", importe: 45, categoria: "salud" },
    { d: 19, concepto: "Mercado", importe: 41.25, categoria: "comida" },
    { d: 20, concepto: "Cena fuera", importe: 64, categoria: "ocio" },
    { d: 21, concepto: "Supermercado", importe: 69.9, categoria: "comida" },
    { d: 22, concepto: "Peluquería", importe: 18, categoria: "otros" },
    { d: 23, concepto: "Supermercado", importe: 72.15, categoria: "comida" },
    { d: 24, concepto: "Gasolina", importe: 55.6, categoria: "transporte" },
    { d: 25, concepto: "Cena con amigos", importe: 46, categoria: "ocio" },
    { d: 26, concepto: "Mercado", importe: 33.4, categoria: "comida" },
    { d: 27, concepto: "Farmacia", importe: 9.9, categoria: "salud" },
    { d: 28, concepto: "Supermercado", importe: 77.8, categoria: "comida" },
  ];
  const gastos = gastosBase
    .filter((x) => x.d <= diaDelMes)
    .map((x, i) => ({
      id: "g" + i,
      fecha: iso(new Date(hoy.getFullYear(), hoy.getMonth(), x.d)),
      concepto: x.concepto,
      importe: x.importe,
      categoria: x.categoria,
    }));
  const dinero = {
    presupuesto: 2300,
    categorias: [
      { id: "casa", nombre: "Casa", presupuesto: 900, color: "azul" },
      { id: "comida", nombre: "Comida", presupuesto: 520, color: "coral" },
      { id: "transporte", nombre: "Coche y transporte", presupuesto: 240, color: "ambar" },
      { id: "ocio", nombre: "Ocio", presupuesto: 260, color: "violeta" },
      { id: "suscripciones", nombre: "Suscripciones", presupuesto: 150, color: "cian" },
      { id: "salud", nombre: "Salud", presupuesto: 120, color: "verde" },
      { id: "otros", nombre: "Otros", presupuesto: 110, color: "gris" },
    ],
    gastos,
    mesPasadoHastaHoy: Math.round(gastos.reduce((s, g) => s + g.importe, 0) * 1.07),
  };

  const proximo = (diaCobro) => {
    const d = new Date(hoy.getFullYear(), hoy.getMonth(), diaCobro);
    if (d < hoy) d.setMonth(d.getMonth() + 1);
    return iso(d);
  };
  const suscripciones = [
    { nombre: "Gimnasio", precio: 39.9, cada: "mes", cobro: proximo(1), color: "#A3E635", letra: "G" },
    { nombre: "Fibra y móvil", precio: 45, cada: "mes", cobro: proximo(9), color: "#4FA377", letra: "F" },
    { nombre: "Claude Pro", precio: 18, cada: "mes", cobro: proximo(15), color: "#2ED39A", letra: "C" },
    { nombre: "Netflix", precio: 13.99, cada: "mes", cobro: proximo(5), color: "#8FBF9A", letra: "N" },
    { nombre: "Spotify", precio: 11.99, cada: "mes", cobro: proximo(9), color: "#1DB954", letra: "S" },
    { nombre: "iCloud 200 GB", precio: 2.99, cada: "mes", cobro: proximo(22), color: "#7FB3A0", letra: "i" },
    { nombre: "Amazon Prime", precio: 49.9, cada: "año", cobro: iso(dia(19)), color: "#FFB648", letra: "A" },
  ];

  const ahorro = [
    { nombre: "Colchón para imprevistos", tengo: 8400, meta: 12000, nota: "4,2 de 6 meses de gastos", color: "verde" },
    { nombre: "Viaje a Japón", tengo: 2480, meta: 4000, nota: "Mayo de 2027", color: "coral" },
    { nombre: "Coche nuevo", tengo: 3150, meta: 9000, nota: "Entrada para 2028", color: "azul" },
  ];

  const hab = [
    { id: "andar", nombre: "8.000 pasos", icono: "pasos", color: "verde", prob: 0.78, racha: 12 },
    { id: "leer", nombre: "Leer 20 minutos", icono: "libro", color: "ambar", prob: 0.72, racha: 6 },
    { id: "pantallas", nombre: "Sin móvil en la cama", icono: "luna", color: "violeta", prob: 0.6, racha: 3 },
    { id: "agua", nombre: "2 litros de agua", icono: "gota", color: "cian", prob: 0.85, racha: 23 },
    { id: "fuerza", nombre: "Estirar 10 minutos", icono: "pesa", color: "coral", prob: 0.5, racha: 2 },
    { id: "llamar", nombre: "Llamar a alguien que quiero", icono: "telefono", color: "rosa", prob: 0.5, racha: 0 },
  ];
  const habitos = hab.map((h) => {
    const dias = {};
    for (let i = 182; i >= 1; i--) if (azar() < h.prob) dias[iso(dia(-i))] = 1;
    for (let i = 1; i <= 30; i++) {
      if (i <= h.racha) dias[iso(dia(-i))] = 1;
      else if (i === h.racha + 1) delete dias[iso(dia(-i))];
    }
    return { id: h.id, nombre: h.nombre, icono: h.icono, color: h.color, dias };
  });
  habitos[0].dias[iso(hoy)] = 1;
  habitos[3].dias[iso(hoy)] = 1;

  const salud = {
    sueno: Array.from({ length: 14 }, (_, i) => ({ fecha: iso(dia(i - 14)), horas: +(6.1 + azar() * 1.9).toFixed(1) })),
    suenoMeta: 7.5,
    pasosHoy: 6430,
    pasosMeta: 8000,
    peso: Array.from({ length: 31 }, (_, i) => ({ fecha: iso(dia(i - 30)), kg: +(82.6 - i * 0.055 + (azar() - 0.5) * 0.5).toFixed(1) })),
    pesoMeta: 78,
  };

  const objetivos = [
    { nombre: "Ahorrar 6.000 €", hecho: 5310, meta: 6000, unidad: "€", color: "verde" },
    { nombre: "Leer 20 libros", hecho: 18, meta: 20, unidad: "libros", color: "ambar" },
    { nombre: "Correr 600 km", hecho: 529, meta: 600, unidad: "km", color: "coral" },
    { nombre: "Inglés: llegar al B2", hecho: 39, meta: 48, unidad: "lecciones", color: "azul" },
    { nombre: "Bajar a 78 kg", hecho: 4.6, meta: 7, unidad: "kg", color: "violeta", desde: "Empecé en 85 kg" },
  ];

  const gente = [
    { id: "mama", nombre: "Mamá", cada: 3, ultima: iso(dia(-2)), color: "#2ED39A" },
    { id: "abuela", nombre: "Abuela Carmen", cada: 7, ultima: iso(dia(-12)), color: "#B39DFF" },
    { id: "dani", nombre: "Dani", cada: 14, ultima: iso(dia(-5)), color: "#4FA377" },
    { id: "laura", nombre: "Laura", cada: 14, ultima: iso(dia(-20)), color: "#A3E635" },
    { id: "javi", nombre: "Javi", cada: 30, ultima: iso(dia(-41)), color: "#FFC24B" },
  ];

  // Agenda de ejemplo (el día de hoy más las semanas de alrededor).
  const lunes = new Date(hoy);
  lunes.setDate(hoy.getDate() - ((hoy.getDay() + 6) % 7));
  const f = (base, n, hmm) => {
    const d = new Date(base);
    d.setDate(d.getDate() + n);
    return hmm ? iso(d) + "T" + hmm : iso(d);
  };
  const eventos = [];
  const e = (base, n, ini, fin, titulo, calendario, lugar) =>
    eventos.push({ titulo, calendario, inicio: f(base, n, ini), fin: f(base, n, fin), lugar });
  const todo = (base, n, titulo, calendario) => eventos.push({ titulo, calendario, inicio: f(base, n), todoElDia: true });
  e(hoy, 0, "07:30", "08:15", "Correr 5 km", "personal", "Retiro");
  e(hoy, 0, "09:00", "11:00", "Bloque de foco: Empire_Life", "trabajo");
  e(hoy, 0, "11:30", "12:00", "Llamada con el gestor", "trabajo", "Teléfono");
  e(hoy, 0, "14:00", "15:30", "Comida con mamá", "familia", "Casa de mamá");
  e(hoy, 0, "17:00", "18:30", "Repaso de baloncesto", "personal");
  e(hoy, 0, "20:30", "22:30", "Cena con Marta", "personal", "La Tasquita");
  for (let s = -3; s < 6; s++) {
    const base = new Date(lunes);
    base.setDate(lunes.getDate() + s * 7);
    const salta = (n) => {
      const d = new Date(base);
      d.setDate(d.getDate() + n);
      return d.getTime() === hoy.getTime();
    };
    const add = (n, ini, fin, t, c, l) => {
      if (!salta(n)) e(base, n, ini, fin, t, c, l);
    };
    add(0, "09:00", "10:00", "Reunión de equipo", "trabajo");
    add(0, "19:00", "20:00", "Gimnasio · fuerza", "salud", "Gimnasio");
    add(1, "10:00", "13:00", "Bloque de foco", "trabajo");
    add(1, "18:30", "19:30", "Inglés", "personal", "Online");
    add(2, "09:30", "11:30", "Bloque de foco", "trabajo");
    add(2, "19:00", "20:00", "Gimnasio · fuerza", "salud", "Gimnasio");
    add(3, "12:00", "13:00", "Revisión de métricas", "trabajo");
    add(3, "18:30", "19:30", "Inglés", "personal", "Online");
    add(4, "10:00", "11:00", "Planificar la semana", "trabajo");
    add(5, "10:00", "11:30", "Pádel con Dani", "personal", "Club Las Encinas");
    add(5, "13:30", "16:00", "Comida en casa de la abuela", "familia");
    add(6, "10:00", "11:00", "Compra de la semana", "casa");
    add(6, "19:00", "20:00", "Llamar a la abuela", "familia");
  }
  e(hoy, 4, "10:00", "10:45", "Dentista", "salud", "Clínica Sanz");
  todo(hoy, 6, "Cumple de Laura", "cumples");
  e(hoy, 9, "08:30", "09:15", "ITV: pedir cita", "casa");
  e(hoy, 12, "17:00", "18:00", "Fisio", "salud", "Fisio Chamberí");
  todo(hoy, 15, "Cumple de papá", "cumples");
  e(hoy, 18, "19:30", "22:00", "Cena de empresa", "trabajo", "Restaurante Lúa");
  todo(hoy, 24, "Cumple de Dani", "cumples");
  e(hoy, -2, "18:00", "18:30", "Recoger paquete", "casa");

  const calendario = {
    fuente: "ejemplo",
    actualizado: null,
    calendarios: [
      { id: "trabajo", nombre: "Trabajo", color: "azul" },
      { id: "familia", nombre: "Familia", color: "coral" },
      { id: "personal", nombre: "Personal", color: "verde" },
      { id: "salud", nombre: "Salud", color: "violeta" },
      { id: "casa", nombre: "Casa y papeles", color: "ambar" },
      { id: "cumples", nombre: "Cumpleaños", color: "rosa" },
    ],
    eventos,
  };

  return { persona, vence, dinero, suscripciones, ahorro, habitos, salud, objetivos, gente, calendario };
};
