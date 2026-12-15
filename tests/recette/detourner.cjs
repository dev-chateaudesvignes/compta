/** Chargé avant Next (NODE_OPTIONS --require) : tout appel à Airtable part vers le faux Airtable local, jamais vers la vraie base. */
const vrai = globalThis.fetch;
globalThis.fetch = (u, init) => {
  const url = String(u?.url ?? u);
  return vrai(url.includes("//api.airtable.com") ? url.replace(/https:\/\/api\.airtable\.com/, `http://127.0.0.1:${process.env.RECETTE_PORT_FAUX ?? 3160}`) : u, init);
};
