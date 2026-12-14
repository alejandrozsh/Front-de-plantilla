// Los filtros se activan únicamente cuando el usuario confirma el atributo.
type Question = { label: string; answers: [string, string][] };
export function question(query: string, prefix: string): Question | undefined {
  const q = query
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  if (prefix.length >= 6 || /^\d/.test(q)) return;
  if (
    /\bcafe\b/.test(q) &&
    (!prefix || prefix.startsWith("09")) &&
    !/cascar|soluble|extracto|preparado|sucedaneo|achicoria|bebida|capsula/.test(q)
  ) {
    if (!/tostad|tostar|verde|crudo/.test(q))
      return {
        label: "¿Cómo se presenta el café en grano?",
        answers: [
          ["Sin tostar", "0901"],
          ["Tostado", "0901"],
        ],
      };
    if (!/descafein|cafeina/.test(q))
      return {
        label: "¿Se retiró la cafeína?",
        answers: [
          ["Sin descafeinar", "0901"],
          ["Descafeinado", "0901"],
        ],
      };
  }
  if (
    /\barroz\b/.test(q) &&
    (!prefix || prefix.startsWith("10")) &&
    !/partido|cascara|pulido|blanqueado|integral/.test(q)
  )
    return {
      label: "¿Qué tratamiento tiene el grano?",
      answers: [
        ["Con cáscara", "100610"],
        ["Descascarillado", "100620"],
        ["Blanqueado", "100630"],
        ["Partido", "100640"],
      ],
    };
  if (
    /diesel|compresion/.test(q) &&
    (!prefix || prefix.startsWith("84")) &&
    !/marino|vehiculo|estacionario/.test(q)
  )
    return {
      label: "¿Qué mueve el motor?",
      answers: [
        ["Propulsión de barco", "840810"],
        ["Vehículo del capítulo 87", "840820"],
        ["Otro uso", "840890"],
      ],
    };
  if (
    /\bpiano\b/.test(q) &&
    (!prefix || prefix.startsWith("92")) &&
    !/vertical|cola|electrico|automatico/.test(q)
  )
    return {
      label: "¿Qué tipo de piano es?",
      answers: [
        ["Vertical acústico", "920110"],
        ["De cola acústico", "920120"],
        ["Eléctrico", "9207"],
      ],
    };
}
