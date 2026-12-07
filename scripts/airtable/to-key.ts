/** Nom Airtable → clé lisible camelCase sans accents (« Surface PAC (ha) » → « surfacePacHa »). */
export function toKey(name: string): string {
  const mots = name
    .replace(/N°/g, "Numero ")
    .replace(/%/g, " pct ")
    .replace(/€/g, " eur ")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/['’]/g, "")
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean);
  if (mots.length === 0) throw new Error(`Nom sans clé possible : « ${name} »`);
  return mots
    .map((m, i) => (i === 0 ? m.toLowerCase() : m[0].toUpperCase() + m.slice(1).toLowerCase()))
    .join("");
}
