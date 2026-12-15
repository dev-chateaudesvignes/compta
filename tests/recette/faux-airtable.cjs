/* eslint-disable @typescript-eslint/no-require-imports */
/**
 * Faux Airtable EN MÉMOIRE pour la recette : rejoue l'API utilisée par l'app à partir d'une sauvegarde de « Farm TEST »
 * (logs/sauvegardes/farm_test_*.json, non versionnée). Rien n'est jamais envoyé à Airtable.
 * Gère : listRecords (formules de l'app), création, modification, suppression, liens inverses, lookups,
 * refus 422 (option de liste inconnue, date impossible). Les rollups et formules gardent la valeur de la sauvegarde,
 * sauf « Surface PAC » de la Synthèse (recalculée par différence).
 * Commandes : POST /_reset, POST /_fautes [{method, table, apres, fois, mode: "500"|"429"|"coupure"|"ecrit-puis-500"}],
 * GET /_journal (écritures), GET /_table/<nom> (enregistrements, champs par nom), POST /_modifier (base modifiée à la main).
 */
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const dossier = process.env.RECETTE_SAUVEGARDES ?? path.join(__dirname, "../../logs/sauvegardes");
const fichier = process.env.RECETTE_SAUVEGARDE ?? path.join(dossier, fs.readdirSync(dossier).filter((f) => f.startsWith("farm_test_")).sort()[0]);
const sauvegarde = JSON.parse(fs.readFileSync(fichier, "utf8"));
const schema = sauvegarde.schema;
const tables = new Map();
for (const t of schema) {
  const info = { ...t, parNom: new Map(t.fields.map((f) => [f.name, f])), parId: new Map(t.fields.map((f) => [f.id, f])) };
  tables.set(t.id, info).set(t.name, info);
}
let db, fautes, journal, seq;
function reset() {
  db = new Map(schema.map((t) => [t.id, new Map()]));
  for (const t of schema)
    for (const r of sauvegarde.tables[t.name] ?? []) {
      const f = {};
      for (const [nom, v] of Object.entries(r.fields)) { const c = tables.get(t.name).parNom.get(nom); if (c) f[c.id] = structuredClone(v); }
      db.get(t.id).set(r.id, { id: r.id, createdTime: r.createdTime, fields: f });
    }
  fautes = []; journal = []; seq = 0;
}
reset();

const estLien = (f) => f.type === "multipleRecordLinks";
function lier(t, rec, champ, avant, apres) {
  const inv = champ.options?.inverseLinkFieldId, cible = db.get(champ.options.linkedTableId);
  if (!inv) return;
  for (const id of avant) if (!apres.includes(id) && cible.get(id)) {
    const c = cible.get(id), l = (c.fields[inv] ?? []).filter((x) => x !== rec.id);
    if (l.length) c.fields[inv] = l; else delete c.fields[inv];
  }
  for (const id of apres) if (cible.get(id)) { const c = cible.get(id); c.fields[inv] = [...new Set([...(c.fields[inv] ?? []), rec.id])]; }
}
const S_PAC = tables.get("Synthèse").parNom.get("Surface PAC (ha)");
const A = tables.get("Assolement");
function surfaceSynthese(ids, signe, ha) {
  for (const id of ids ?? []) { const s = db.get(tables.get("Synthèse").id).get(id); if (s && S_PAC) s.fields[S_PAC.id] = Math.round(((s.fields[S_PAC.id] ?? 0) + signe * (ha ?? 0)) * 1e4) / 1e4; }
}
const bilanSurface = (t, rec, signe) => {
  if (t.id !== A.id) return;
  surfaceSynthese(rec.fields[A.parNom.get("Synthèse").id], signe, rec.fields[A.parNom.get("Surface (ha)").id]);
};
class Refus extends Error {}
function verifier(t, champs) {
  for (const [k, v] of Object.entries(champs)) {
    const f = t.parId.get(k) ?? t.parNom.get(k);
    if (!f) throw new Refus(`UNKNOWN_FIELD_NAME ${k}`);
    if (v === null || v === "") continue;
    const opts = f.options?.choices?.map((c) => c.name);
    if (f.type === "singleSelect" && !opts.includes(v)) throw new Refus(`INVALID_MULTIPLE_CHOICE_OPTIONS ${f.name}`);
    if (f.type === "multipleSelects" && v.some((x) => !opts.includes(x))) throw new Refus(`INVALID_MULTIPLE_CHOICE_OPTIONS ${f.name}`);
    if (f.type === "date") { const d = new Date(`${v}T00:00:00Z`); if (Number.isNaN(+d) || d.toISOString().slice(0, 10) !== v) throw new Refus(`INVALID_VALUE_FOR_COLUMN ${f.name}`); }
    if (["number", "currency", "percent"].includes(f.type) && typeof v !== "number") throw new Refus(`INVALID_VALUE_FOR_COLUMN ${f.name}`);
    if (estLien(f) && v.some((id) => !db.get(f.options.linkedTableId).has(id))) throw new Refus(`ROW_DOES_NOT_EXIST ${f.name}`);
    if (["formula", "rollup", "multipleLookupValues", "count", "autoNumber"].includes(f.type)) throw new Refus(`CHAMP CALCULÉ ${f.name}`);
  }
}
function ecrire(t, rec, champs) {
  bilanSurface(t, rec, -1);
  for (const [k, brut] of Object.entries(champs)) {
    const f = t.parId.get(k) ?? t.parNom.get(k);
    const prec = f.options?.precision;
    const v = typeof brut === "number" && prec !== undefined ? Number(brut.toFixed(Math.max(prec, 8))) : brut;
    if (estLien(f)) lier(t, rec, f, rec.fields[f.id] ?? [], v ?? []);
    if (v === null || v === "" || v === false || (Array.isArray(v) && !v.length)) delete rec.fields[f.id]; else rec.fields[f.id] = v;
  }
  bilanSurface(t, rec, 1);
}
const nouvelId = () => `recTEST${String(++seq).padStart(10, "0")}`;
function supprimer(t, id) {
  const rec = db.get(t.id).get(id);
  if (!rec) throw new Refus("ROW_DOES_NOT_EXIST");
  bilanSurface(t, rec, -1);
  for (const f of t.fields) if (estLien(f)) lier(t, rec, f, rec.fields[f.id] ?? [], []);
  db.get(t.id).delete(id);
}
/** Lookups recalculés à la lecture (nom de culture, famille, unité…) ; formules simples gardées telles quelles. */
function lecture(t, rec, parNom = false) {
  const f = { ...rec.fields };
  for (const c of t.fields) if (c.type === "multipleLookupValues" && c.options?.recordLinkFieldId) {
    const lien = t.parId.get(c.options.recordLinkFieldId);
    if (!lien) continue;
    const vals = (rec.fields[lien.id] ?? []).flatMap((id) => { const x = db.get(lien.options.linkedTableId).get(id)?.fields[c.options.fieldIdInLinkedTable]; return x === undefined ? (c.options.result?.type === "checkbox" ? [null] : []) : [x].flat(); });
    if (vals.length) f[c.id] = vals; else delete f[c.id];
  }
  return { id: rec.id, createdTime: rec.createdTime, fields: parNom ? Object.fromEntries(Object.entries(f).map(([k, v]) => [t.parId.get(k).name, v])) : f };
}
function filtre(t, formule) {
  if (!formule) return () => true;
  const ids = [...formule.matchAll(/RECORD_ID\(\)='(rec\w+)'/g)].map((m) => m[1]);
  if (ids.length) { const s = new Set(ids); return (r) => s.has(r.id); }
  let m = /^\{(fld\w+)\}=(".*")$/s.exec(formule) ?? /^TRIM\(\{(fld\w+)\}\)=(".*")$/s.exec(formule);
  if (m) { const v = JSON.parse(m[2]); return (r) => String(r.fields[m[1]] ?? "").trim() === v; }
  m = /^LEFT\(\{(fld\w+)\}, \d+\)=(".*")$/s.exec(formule);
  if (m) { const v = JSON.parse(m[2]); return (r) => String(r.fields[m[1]] ?? "").startsWith(v); }
  throw new Refus(`FORMULE NON GÉRÉE ${formule.slice(0, 80)}`);
}
/** Bug tracker (autre base) : table « Signalements », champs par nom ; vidé par /_reset. */
let bugs = [];
function traiterBug(methode, suite, corps) {
  if (suite === "listRecords") {
    const egal = [...(corps.filterByFormula ?? "").matchAll(/\{([^}]+)\}(!?=)("(?:[^"\\]|\\.)*")/g)];
    return { records: bugs.filter((b) => egal.every(([, champ, op, v]) => (b.fields[champ] === JSON.parse(v)) === (op === "="))) };
  }
  if (methode === "POST") {
    const r = corps.records.map((x) => ({ id: nouvelId(), fields: x.fields }));
    bugs.push(...r);
    return { records: r };
  }
  const b = bugs.find((x) => x.id === suite);
  if (methode === "PATCH") Object.assign(b.fields, corps.fields);
  return b;
}
function traiter(methode, url, corps) {
  const [, , , tableId, suite] = url.pathname.split("/");
  if (tableId === "Signalements") return traiterBug(methode, suite, corps);
  const t = tables.get(decodeURIComponent(tableId));
  if (suite === "listRecords") {
    let rs = [...db.get(t.id).values()].filter(filtre(t, corps.filterByFormula)).map((r) => lecture(t, r));
    const debut = Number(corps.offset ?? 0), page = rs.slice(debut, debut + 100);
    if (corps.fields) page.forEach((r) => (r.fields = Object.fromEntries(Object.entries(r.fields).filter(([k]) => corps.fields.includes(k)))));
    return { records: page, ...(debut + 100 < rs.length && { offset: String(debut + 100) }) };
  }
  if (methode === "POST") {
    corps.records.forEach((r) => verifier(t, r.fields));
    return { records: corps.records.map((r) => { const rec = { id: nouvelId(), createdTime: new Date().toISOString(), fields: {} }; db.get(t.id).set(rec.id, rec); ecrire(t, rec, r.fields); return lecture(t, rec); }) };
  }
  if (methode === "PATCH") {
    const l = suite ? [{ id: suite, fields: corps.fields }] : corps.records;
    l.forEach((r) => { if (!db.get(t.id).has(r.id)) throw new Refus("ROW_DOES_NOT_EXIST"); verifier(t, r.fields); });
    l.forEach((r) => ecrire(t, db.get(t.id).get(r.id), r.fields));
    return { records: l.map((r) => ({ id: r.id, fields: {} })) };
  }
  const ids = suite ? [suite] : url.searchParams.getAll("records[]");
  ids.forEach((id) => supprimer(t, id));
  return { records: ids.map((id) => ({ id, deleted: true })) };
}
http.createServer((req, res) => {
  let s = "";
  req.on("data", (d) => (s += d)).on("end", async () => {
    const json = (o, code = 200) => { res.writeHead(code, { "content-type": "application/json" }); res.end(JSON.stringify(o)); };
    const url = new URL(req.url, "http://x"), corps = s ? JSON.parse(s) : {};
    if (url.pathname === "/_reset") { reset(); bugs = []; return json({}); }
    if (url.pathname === "/_fautes") { fautes = corps.map((x) => ({ apres: 0, fois: 1, ...x, vu: 0 })); return json({}); }
    if (url.pathname === "/_journal") return json(journal);
    if (url.pathname === "/_table/Signalements") return json(bugs);
    if (url.pathname.startsWith("/_table/")) { const t = tables.get(decodeURIComponent(url.pathname.slice(8))); return json([...db.get(t.id).values()].map((r) => lecture(t, r, true))); }
    if (url.pathname === "/_modifier") { const t = tables.get(corps.table); let r = db.get(t.id).get(corps.id); if (!r) { r = { id: corps.id ?? nouvelId(), createdTime: new Date().toISOString(), fields: {} }; db.get(t.id).set(r.id, r); } ecrire(t, r, corps.champs); return json({ id: r.id }); }
    const lu = url.pathname.endsWith("/listRecords"), t = tables.get(decodeURIComponent(url.pathname.split("/")[3] ?? ""));
    const methode = lu ? "LECTURE" : req.method;
    if (process.env.RECETTE_LATENCE) await new Promise((r) => setTimeout(r, Number(process.env.RECETTE_LATENCE)));
    const f = fautes.find((x) => (!x.method || x.method === methode) && (!x.table || x.table === (t?.name ?? decodeURIComponent(url.pathname.split("/")[3] ?? ""))) && ++x.vu > x.apres && x.vu <= x.apres + x.fois);
    if (!lu) journal.push({ methode, table: t?.name, faute: f?.mode, corps: corps.records ?? corps.fields ?? url.search });
    if (f?.mode === "coupure") return req.socket.destroy();
    if (f && f.mode !== "ecrit-puis-500") return json({ error: { type: "SIMULE" } }, Number(f.mode));
    try { const r = traiter(req.method, url, corps); return f ? json({ error: { type: "SIMULE" } }, 500) : json(r); }
    catch (e) { return json({ error: { type: "REFUS", message: e.message } }, e instanceof Refus ? 422 : 500); }
  });
}).listen(Number(process.env.RECETTE_PORT_FAUX ?? 3160), "127.0.0.1", () => console.log("faux Airtable prêt", fichier));
