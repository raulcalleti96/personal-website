// Reads an iCal (.ics) text and returns the events inside [desde, hasta] in the panel's shape.
// Only title, time, place and calendar are kept: no descriptions, links or guests.
import ICAL from "ical.js";

const pad = (n) => String(n).padStart(2, "0");
const isoLocal = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const isoHora = (d) => `${isoLocal(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;

export const parseIcs = (texto, calendario, desde, hasta) => {
  const out = [];
  let comp;
  try {
    comp = new ICAL.Component(ICAL.parse(texto));
  } catch {
    return out;
  }
  comp.getAllSubcomponents("vtimezone").forEach((tz) => {
    try {
      ICAL.TimezoneService.register(tz);
    } catch {
      /* already registered */
    }
  });

  // Group by UID so moved/cancelled occurrences of a recurring event are honoured
  const porUid = new Map();
  comp.getAllSubcomponents("vevent").forEach((v) => {
    const uid = v.getFirstPropertyValue("uid");
    if (!porUid.has(uid)) porUid.set(uid, []);
    porUid.get(uid).push(v);
  });

  const desdeT = desde.getTime();
  const hastaT = hasta.getTime();

  const meter = (ev, ini, fin) => {
    const todo = ini.isDate;
    const a = ini.toJSDate();
    const b = fin ? fin.toJSDate() : a;
    if (todo) {
      // all-day: DTEND is exclusive; one entry per day (max 7)
      const ultimo = new Date(b);
      ultimo.setDate(ultimo.getDate() - 1);
      const dia = new Date(a);
      for (let i = 0; i < 7 && dia <= Math.max(ultimo, a); i++) {
        if (dia.getTime() >= desdeT && dia.getTime() <= hastaT) {
          out.push({ titulo: ev.summary || "(sin título)", calendario, inicio: isoLocal(dia), todoElDia: true });
        }
        dia.setDate(dia.getDate() + 1);
      }
      return;
    }
    if (b.getTime() < desdeT || a.getTime() > hastaT) return;
    out.push({
      titulo: ev.summary || "(sin título)",
      calendario,
      inicio: isoHora(a),
      fin: isoHora(b),
      lugar: ev.location || undefined,
    });
  };

  porUid.forEach((vs) => {
    const base = vs.find((v) => !v.hasProperty("recurrence-id")) || vs[0];
    let event;
    try {
      event = new ICAL.Event(base);
      vs.filter((v) => v !== base).forEach((v) => event.relateException(v));
    } catch {
      return;
    }
    if (event.isRecurring()) {
      const it = event.iterator();
      let next;
      let n = 0;
      while ((next = it.next()) && n++ < 2000) {
        const ocurr = event.getOccurrenceDetails(next);
        if (ocurr.startDate.toJSDate().getTime() > hastaT) break;
        meter(ocurr.item, ocurr.startDate, ocurr.endDate);
      }
    } else {
      meter(event, event.startDate, event.endDate);
    }
  });
  return out;
};
