// Christmas season of Empire_Life: from Thanksgiving (4th Thursday of November) to 7 January.

// 4th Thursday of November of the given year
export const accionDeGracias = (anio) => {
  const dow = new Date(anio, 10, 1).getDay();
  const primerJueves = 1 + ((4 - dow + 7) % 7);
  return new Date(anio, 10, primerJueves + 21);
};

export const enNavidad = (hoy) => {
  const dia = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  if (dia.getMonth() === 0) return dia.getDate() <= 7;
  return dia >= accionDeGracias(dia.getFullYear());
};
