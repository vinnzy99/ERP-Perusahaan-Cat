export const cansNeeded = (m2: number, m2PerLiter: number, litersCan: number) =>
  Math.ceil(m2 / m2PerLiter / litersCan);
