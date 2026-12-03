// Mercury — Meal plan: ingredients, recipe variants, weekly plan, groceries, prep, bulk coaching
import { todayKey, addDays, parseKey, daysBetween } from "./data.js";

export const DAYS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];
export const SLOTS = [
  { k: "shake", n: "Shake matin" },
  { k: "bol", n: "Bol post-gym" },
  { k: "diner", n: "Dîner" },
  { k: "coll", n: "Collation 15h–16h" },
  { k: "souper", n: "Souper" },
];
export const AISLES = [
  ["lait", "Produits laitiers et œufs"], ["viande", "Viandes et poisson"], ["fl", "Fruits et légumes"],
  ["surg", "Surgelés"], ["gm", "Garde-manger"], ["noix", "Noix, graines et granola"], ["supp", "Suppléments"],
];

// id: name, unit, base qty, kcal, prot, carbs, fat (per base), aisle, usually in stock, input step, store format
const RAW = {
  lait: ["Lait 2 %", "ml", 100, 50, 3.4, 4.9, 2, "lait", 0, 50, "sac de 4 L"],
  whey: ["Whey", "scoop", 1, 120, 24, 3, 1.5, "supp", 1, 0.5],
  crea: ["Créatine", "g", 1, 0, 0, 0, 0, "supp", 1, 1],
  pb: ["Beurre d'arachide", "c. à soupe", 1, 95, 4, 3.5, 8, "gm", 1, 0.5],
  yog: ["Yogourt grec nature 2 %", "g", 100, 76, 9.6, 4, 2, "lait", 0, 10, "pots de 650–750 g"],
  ban: ["Bananes", "unité", 1, 105, 1.3, 27, 0.4, "fl", 0, 0.5],
  pom: ["Pommes", "unité", 1, 95, 0.5, 25, 0.3, "fl", 0, 0.5],
  gran: ["Granola", "g", 100, 450, 10, 65, 15, "noix", 1, 5, "sac de 500 g"],
  gren: ["Noix de Grenoble", "g", 100, 654, 15, 14, 65, "noix", 0, 5],
  amd: ["Amandes", "g", 100, 579, 21, 22, 50, "noix", 0, 5],
  mix: ["Mélange de noix", "g", 100, 600, 18, 22, 53, "noix", 0, 5],
  bleu: ["Bleuets surgelés", "tasse", 1, 80, 1, 19, 1, "surg", 0, 0.25],
  mang: ["Mangue surgelée", "tasse", 1, 100, 1.4, 25, 0.6, "surg", 1, 0.25],
  chia: ["Graines de chia", "c. à soupe", 1, 60, 2, 5, 4, "noix", 1, 0.5],
  chan: ["Graines de chanvre", "c. à soupe", 1, 57, 3.3, 0.9, 4.9, "noix", 1, 0.5],
  cann: ["Cannelle", "pincée", 1, 0, 0, 0, 0, "gm", 1, 1],
  cuisse: ["Hauts de cuisse désossés sans peau", "unité", 1, 133, 21.7, 0, 4.5, "viande", 0, 0.5, "~110 g chacun"],
  pat: ["Patates", "g", 100, 77, 2, 17, 0.1, "fl", 1, 25, "sac de 5 lb"],
  huile: ["Huile d'olive", "c. à soupe", 1, 120, 0, 0, 14, "gm", 1, 0.5],
  broc: ["Brocoli surgelé", "tasse", 1, 30, 2.5, 5, 0.3, "surg", 0, 0.25, "sac de 750 g ≈ 8 tasses"],
  riz: ["Riz", "tasse cuite", 1, 205, 4.3, 45, 0.4, "gm", 1, 0.25, "sac de 2 kg"],
  saum: ["Saumon", "g", 100, 208, 20, 0, 13, "viande", 0, 10],
  patd: ["Patates douces", "g", 100, 86, 1.6, 20, 0.1, "fl", 0, 25],
  hv: ["Haricots verts surgelés", "tasse", 1, 35, 2, 8, 0.1, "surg", 0, 0.25],
  pates: ["Pâtes", "g", 100, 360, 13, 73, 1.5, "gm", 0, 10, "boîte de 900 g"],
  boeuf: ["Bœuf haché mi-maigre", "g", 100, 230, 18, 0, 17, "viande", 0, 10],
  sauce: ["Ingrédients de ta sauce maison", "portion", 1, 50, 2, 10, 0.5, "gm", 0, 1],
  epin: ["Épinards frais", "poignée", 1, 7, 0.9, 1.1, 0.1, "fl", 0, 0.5],
  parm: ["Parmesan", "g", 100, 392, 36, 3, 26, "lait", 1, 5],
  tort: ["Tortillas moyennes", "unité", 1, 140, 3.8, 24, 3.5, "gm", 0, 1],
  from: ["Fromage râpé", "g", 100, 400, 24, 1, 33, "lait", 0, 5],
  salsa: ["Salsa", "c. à soupe", 1, 5, 0.2, 1, 0, "gm", 1, 1],
  laitue: ["Laitue", "poignée", 1, 5, 0.4, 1, 0, "fl", 0, 0.5],
  tom: ["Tomates", "unité", 1, 22, 1, 5, 0.2, "fl", 0, 0.25],
  avo: ["Avocats", "unité", 1, 240, 3, 12, 22, "fl", 0, 0.25],
  car: ["Carottes", "unité", 1, 25, 0.6, 6, 0.1, "fl", 0, 0.5, "sac de 2 lb"],
  poiv: ["Poivrons", "unité", 1, 37, 1.2, 7, 0.4, "fl", 0, 0.25],
  oign: ["Oignons", "unité", 1, 44, 1.2, 10, 0.1, "fl", 1, 0.25],
  poit: ["Poitrine de poulet", "g", 100, 120, 22.5, 0, 2.6, "viande", 0, 10],
  lsaut: ["Légumes sautés surgelés", "tasse", 1, 40, 2, 8, 0.2, "surg", 0, 0.25],
  teri: ["Sauce teriyaki", "c. à soupe", 1, 15, 1, 3, 0, "gm", 1, 0.5],
  oeuf: ["Œufs", "unité", 1, 72, 6.3, 0.4, 4.8, "lait", 0, 1, "douzaine"],
  fic: ["Fromages ficelle", "unité", 1, 75, 6, 0.5, 5.5, "lait", 0, 1, "paquet de 12"],
  barre: ["Barres protéinées", "unité", 1, 220, 20, 22, 7, "gm", 1, 1, "~20 g de protéines"],
  jerky: ["Jerky de bœuf", "g", 100, 300, 40, 26, 4, "viande", 1, 5],
};
export const ING = {};
for (const [k, v] of Object.entries(RAW)) ING[k] = { n: v[0], u: v[1], b: v[2], k: v[3], p: v[4], c: v[5], f: v[6], a: v[7], st: !!v[8], step: v[9], h: v[10] || "" };

export const REC = {
  shake: { A: ["Shake protéiné", { lait: 500, whey: 1, crea: 5 }], B: ["Shake masse (+200 kcal)", { lait: 750, whey: 1, crea: 5, pb: 1 }] },
  bol: {
    A: ["Classique", { yog: 250, ban: 1, gran: 40, gren: 30 }], B: ["Petits fruits", { yog: 250, bleu: 1, gran: 40, amd: 30, chia: 1 }],
    C: ["Tropicale", { yog: 250, mang: 1, gran: 40, mix: 30 }], D: ["Pomme-cannelle", { yog: 250, pom: 1, gran: 30, gren: 30, cann: 1 }],
    E: ["Protéinée", { yog: 250, ban: 1, gran: 40, chan: 3 }],
  },
  diner: {
    A: ["Poulet-patates", { cuisse: 2, pat: 400, huile: 1, broc: 1.5, car: 1 }],
    B: ["Poulet-riz", { cuisse: 2, riz: 1.5, huile: 1, broc: 1.5, poiv: 0.5 }],
    C: ["Saumon-patate douce", { saum: 170, patd: 350, hv: 1.5, car: 1 }],
  },
  coll: { A: ["Noix-pomme-fromage", { mix: 40, pom: 1, fic: 2 }], B: ["Œufs", { oeuf: 2, ban: 1, amd: 40 }], C: ["Barre", { barre: 1, ban: 1, mix: 30 }], D: ["Jerky", { jerky: 40, mix: 40, pom: 1 }] },
  souper: {
    A: ["Pâtes sauce à la viande", { pates: 150, boeuf: 120, sauce: 1, epin: 1, parm: 20, broc: 1 }],
    B: ["Tacos au bœuf", { tort: 3, boeuf: 120, poiv: 0.5, oign: 0.25, from: 30, salsa: 4, laitue: 1.5, tom: 1, avo: 0.25 }],
    C: ["Sauté poulet-riz", { poit: 200, riz: 2, huile: 1, lsaut: 2, teri: 2 }],
  },
};

// Recommended day: same meals every day keeps the grocery list short and cheap.
// Lunch chicken-rice and supper pasta with meat sauce (cooked in batches of 5).
export const DEFAULT_DAY = { shake: "A", bol: "A", diner: "B", coll: "B", souper: "A" };
export const defaultWeek = () => Array.from({ length: 7 }, () => ({ ...DEFAULT_DAY }));
export const sameEveryDay = week => week.every(w => SLOTS.every(s => (w[s.k] || "") === (week[0][s.k] || "")));

// How to make each meal
export const HOW = {
  shake: {
    A: { steps: ["Verse le lait dans le shaker, ajoute la whey et la créatine.", "Brasse 15 secondes. Bois-le au déjeuner ou en partant au gym."], tip: "La créatine agit par accumulation : l'heure importe peu, la régularité oui." },
    B: { steps: ["Au mélangeur : lait, whey, créatine et beurre d'arachide.", "Mélange 20 secondes (le beurre d'arachide se mélange mal au shaker)."], tip: "Le moyen le plus simple d'ajouter 200 kcal sans manger plus." },
  },
  bol: {
    A: { steps: ["La veille : yogourt et banane tranchée dans un pot Mason.", "Au moment de manger : verse le sachet granola + noix par-dessus."], tip: "Après le gym : protéines du yogourt, glucides de la banane et de la granola." },
    B: { steps: ["La veille : yogourt et bleuets surgelés dans le pot (ils dégèlent la nuit et sucrent le yogourt).", "Au moment de manger : granola, amandes et chia."] },
    C: { steps: ["La veille : yogourt et mangue surgelée dans le pot.", "Au moment de manger : granola et noix par-dessus."] },
    D: { steps: ["Pomme en dés mélangée au yogourt avec la cannelle.", "Au moment de manger : granola et noix de Grenoble."] },
    E: { steps: ["Yogourt et banane tranchée dans le pot.", "Au moment de manger : granola et 3 c. à soupe de graines de chanvre (+10 g de protéines)."] },
  },
  diner: {
    A: { steps: ["Four à 425 °F. Patates et carottes en cubes, mélangées avec l'huile, sel, poivre et paprika.", "Hauts de cuisse assaisonnés (ail, paprika, sel) sur une 2e plaque. Brocoli surgelé sur la plaque des légumes à mi-cuisson.", "25–30 min, jusqu'à 74 °C au centre du poulet. Divise en contenants."], tip: "Se prépare le dimanche pour lundi à mercredi." },
    B: { steps: ["Riz : 1 tasse sec + 2 tasses d'eau donne 3 tasses cuites, 18 min à couvert.", "Hauts de cuisse au four à 425 °F 25 min (ou à la poêle 6 min par côté).", "Brocoli et poivron en lanières rôtis 15 min avec l'huile. Divise en contenants."], tip: "Se prépare le dimanche pour lundi à mercredi, et le mercredi pour jeudi et vendredi." },
    C: { steps: ["Four à 425 °F. Patates douces en cubes avec un filet d'huile, 15 min.", "Ajoute le saumon (sel, citron, aneth), les haricots verts et les carottes sur la plaque, 12–15 min."], tip: "Saumon cuit : 2–3 jours au frigo maximum." },
  },
  coll: {
    A: { steps: ["Sachet de noix préparé le dimanche, une pomme, 2 fromages ficelle."], tip: "Rien à cuisiner, se transporte bien." },
    B: { steps: ["Œufs durs cuits le dimanche : 10 min dans l'eau bouillante, puis eau froide. Garde-les dans leur coquille.", "Avec une banane et le sachet d'amandes."], tip: "Les œufs sont la source de protéines la moins chère du plan." },
    C: { steps: ["Une barre, une banane et le sachet de noix."], tip: "Choisis une barre à 20 g de protéines ou plus et moins de 10 g de sucre." },
    D: { steps: ["Jerky, sachet de noix et une pomme."], tip: "Le jerky coûte cher : garde-le pour les journées chargées." },
  },
  souper: {
    A: { steps: ["Sauce (le dimanche, recette de 5 portions) : fais revenir 600 g de bœuf, ajoute les ingrédients de ta sauce maison, mijote 30 min.", "Cuis 150 g de pâtes sèches 9–11 min.", "Réchauffe une portion de sauce et brasse une poignée d'épinards dedans. Brocoli au micro-ondes 4 min. Parmesan par-dessus."], tip: "La sauce se congèle 3 mois : une recette = 5 soupers." },
    B: { steps: ["Fais revenir le bœuf avec le poivron et l'oignon émincés, assaisonnement à tacos.", "Réchauffe les tortillas 20 secondes à la poêle.", "Garnis : fromage, salsa, laitue, tomate et avocat."] },
    C: { steps: ["Poulet en lanières saisi 5–6 min à feu vif dans l'huile.", "Ajoute les légumes surgelés, 4–5 min.", "Sauce teriyaki, 1 min. Sers sur le riz cuit d'avance."] },
  },
};

// Targets from the original bulk plan (≈ 3 120 kcal)
export const BULK_TARGETS = { p: 190, c: 320, f: 120 };
export const LB_PER_KG = 2.20462262;

export function freshPlan() {
  return { week: defaultWeek(), uniform: true, rec: {}, chk: {}, wk: 1, hide: false, startLb: 175, goalLb: 195, rateLb: 0.6, tgtAsked: false };
}
export function getPlan(store) {
  const f = freshPlan();
  const d = store.mealPlan;
  if (!d || typeof d !== "object") return f;
  const o = { ...f, ...d };
  o.week = (Array.isArray(d.week) && d.week.length === 7 ? d.week : f.week).map((w, i) => ({ ...f.week[i], ...w }));
  o.rec = d.rec && typeof d.rec === "object" ? d.rec : {};
  o.chk = d.chk && typeof d.chk === "object" ? d.chk : {};
  o.wk = d.wk === 2 ? 2 : 1;
  // Plans saved before "same meals every day" existed used a varied week: switch them to the recommended day
  if (d.uniform === undefined) { o.uniform = true; o.week = defaultWeek(); }
  return o;
}

// ---------- Nutrition ----------
const Z = { k: 0, p: 0, c: 0, f: 0 };
export const addM = (a, b) => ({ k: a.k + b.k, p: a.p + b.p, c: a.c + b.c, f: a.f + b.f });
export function recipe(plan, slot, code) {
  const b = REC[slot] && REC[slot][code];
  if (!b) return null;
  const o = (plan.rec[slot] || {})[code] || {};
  const i = {};
  for (const id in b[1]) i[id] = isFinite(o[id]) ? +o[id] : b[1][id];
  return { n: b[0], i, code };
}
export function macros(items) {
  let t = { ...Z };
  for (const id in items) {
    const g = ING[id], m = items[id] / g.b;
    t = addM(t, { k: g.k * m, p: g.p * m, c: g.c * m, f: g.f * m });
  }
  return t;
}
export function dayMacros(plan, d, week = plan.week) {
  let t = { ...Z };
  for (const s of SLOTS) { const r = recipe(plan, s.k, week[d][s.k]); if (r) t = addM(t, macros(r.i)); }
  return t;
}
// Vegetables in cup-equivalents per unit (fruit not counted). Aim for 3+ cups a day.
const VEG = { broc: 1, hv: 1, lsaut: 1, epin: 0.5, laitue: 0.5, tom: 0.75, car: 0.5, poiv: 1, oign: 1 };
export const VEG_GOAL = 3;
export function vegOf(items) { let v = 0; for (const id in items) v += (VEG[id] || 0) * items[id]; return v; }
export function dayVeg(plan, d, week = plan.week) {
  let v = 0;
  for (const s of SLOTS) { const r = recipe(plan, s.k, week[d][s.k]); if (r) v += vegOf(r.i); }
  return v;
}
export const weekdayIndex = dateStr => (parseKey(dateStr).getDay() + 6) % 7;

// ---------- Formatting ----------
export const nf = (n, d = 0) => Number(n).toLocaleString("fr-CA", { maximumFractionDigits: d });
export function qty(id, q) {
  const g = ING[id];
  if (id === "riz") return `${nf(Math.round(q * 4) / 4, 2)} t. cuite (~${nf(Math.round(q * 62 / 10) * 10)} g sec)`;
  if (id === "sauce") { const r = Math.ceil(q / 5 - 1e-9); return `${r} recette${r > 1 ? "s" : ""} (${r * 5} portions)`; }
  if (g.u === "g") return q >= 1000 ? `${nf(q / 1000, 2)} kg` : `${nf(Math.round(q / 5) * 5)} g`;
  if (g.u === "ml") return q >= 1000 ? `${nf(q / 1000, 2)} L` : `${nf(q)} ml`;
  if (g.u === "unité") return nf(Math.ceil(q - 1e-9));
  if (g.u === "pincée") return "au besoin";
  return `${nf(Math.round(q * 4) / 4, 2)} ${g.u}${q >= 2 && ["tasse", "poignée", "scoop", "portion"].includes(g.u) ? "s" : ""}`;
}
// Short qty for a single serving: "500 ml lait 2 %", "½ tomate"
const ONE = { car: "carotte", poiv: "poivron", oign: "oignon", ban: "banane", pom: "pomme", cuisse: "haut de cuisse", tort: "tortilla", tom: "tomate", avo: "avocat", oeuf: "œuf", fic: "fromage ficelle", barre: "barre protéinée" };
const FR = { 0.25: "¼", 0.5: "½", 0.75: "¾", 1.5: "1½", 2.5: "2½" };
export function itemLine(id, q) {
  const g = ING[id];
  const n = g.n.toLowerCase();
  if (g.u === "pincée") return n;
  if (g.u === "unité") return `${FR[q] || nf(q, 2)} ${q <= 1 && ONE[id] ? ONE[id] : n}`;
  if (g.u === "g") return `${nf(q)} g ${n}`;
  if (g.u === "ml") return `${nf(q)} ml ${n}`;
  const u = q >= 2 && ["tasse", "poignée", "scoop", "portion"].includes(g.u) ? g.u + "s" : g.u;
  return `${FR[q] || nf(q, 2)} ${u} ${n}`;
}

// One serving as [name, quantity] for a two-column list: ["Banane", "1"], ["Lait 2 %", "500 ml"]
export function itemParts(id, q) {
  const g = ING[id];
  const one = q <= 1 && ONE[id] ? ONE[id][0].toUpperCase() + ONE[id].slice(1) : g.n;
  if (g.u === "pincée") return [g.n, "au goût"];
  if (g.u === "unité") return [one, FR[q] || nf(q, 2)];
  if (g.u === "g" || g.u === "ml") return [g.n, `${nf(q)} ${g.u}`];
  const u = q >= 2 && ["tasse", "poignée", "scoop", "portion"].includes(g.u) ? g.u + "s" : g.u;
  return [g.n, `${FR[q] || nf(q, 2)} ${u}`];
}

// ---------- Groceries ----------
// The meat sauce is cooked in batches of 5 portions (600 g of beef each)
export function groceries(plan) {
  const t = {}, wk = plan.wk;
  let sauceN = 0, beefSauce = 0;
  plan.week.forEach(day => SLOTS.forEach(s => {
    const r = recipe(plan, s.k, day[s.k]);
    if (!r) return;
    for (const id in r.i) t[id] = (t[id] || 0) + r.i[id] * wk;
    if (r.i.sauce) { sauceN += r.i.sauce * wk; beefSauce += (r.i.boeuf || 0) * wk; }
  }));
  const rcp = Math.ceil(sauceN / 5 - 1e-9);
  if (sauceN > 0) t.boeuf = (t.boeuf || 0) - beefSauce + rcp * 600;
  return { t, sauceN, rcp };
}
export function groceryAisles(plan) {
  const { t, sauceN, rcp } = groceries(plan);
  return AISLES.map(([a, name]) => ({
    a, name,
    items: Object.keys(t).filter(id => t[id] > 0 && ING[id].a === a && !(plan.hide && ING[id].st)).map(id => ({
      id, name: ING[id].n, qty: qty(id, t[id]), stock: ING[id].st,
      note: id === "boeuf" && sauceN ? `dont ${nf(rcp * 600)} g pour ${rcp} recette${rcp > 1 ? "s" : ""} de sauce`
        : id === "sauce" ? `${nf(sauceN, 1)} portion${sauceN > 1 ? "s" : ""} prévue${sauceN > 1 ? "s" : ""}, le reste au congélateur` : ING[id].h,
    })),
  })).filter(x => x.items.length);
}
export function groceryText(plan) {
  return groceryAisles(plan).map(x => `${x.name}\n` + x.items.map(i => `- ${i.name} : ${i.qty}`).join("\n")).join("\n\n");
}

// ---------- Optimizer ----------
// Picks one variant per slot for each day so the day lands near the calorie and protein targets,
// while keeping variety (no repeat of yesterday's meal, spread variants over the week) and
// keeping each lunch batch (Mon–Wed, Thu–Fri) simple to prep.
export function optimizeWeek(plan, target, jitter = 0.04) {
  const keys = SLOTS.map(s => Object.keys(REC[s.k]));
  const combos = [];
  const walk = (i, acc) => {
    if (i === SLOTS.length) { combos.push(acc); return; }
    for (const c of keys[i]) walk(i + 1, { ...acc, [SLOTS[i].k]: c });
  };
  walk(0, {});
  const macroOf = {};
  for (const s of SLOTS) for (const c of Object.keys(REC[s.k])) macroOf[s.k + c] = macros(recipe(plan, s.k, c).i);
  const K = Math.max(1, target.k), P = Math.max(1, target.p);
  const week = [];
  const used = {};
  for (let d = 0; d < 7; d++) {
    let best = null, bestS = Infinity;
    for (const cb of combos) {
      let m = { ...Z };
      for (const s of SLOTS) m = addM(m, macroOf[s.k + cb[s.k]]);
      const ek = (m.k - K) / K, ep = (m.p - P) / P;
      let sc = ek * ek * 100 + (ep < 0 ? ep * ep * 80 : ep * ep * 8);
      const prev = week[d - 1];
      for (const s of SLOTS) {
        if (s.k === "shake") continue;
        if (prev && prev[s.k] === cb[s.k] && s.k !== "diner") sc += 0.18;
        sc += 0.06 * (used[s.k + cb[s.k]] || 0);
      }
      // Lunch batches: same lunch inside a prep batch = less work
      if ((d === 1 || d === 2 || d === 4) && prev && prev.diner !== cb.diner) sc += 0.12;
      // Salmon cooked on Sunday is at its limit by Wednesday
      if (d === 2 && cb.diner === "C") sc += 0.2;
      if (cb.shake === "B") sc += 0.02;
      sc += Math.random() * jitter;
      if (sc < bestS) { bestS = sc; best = cb; }
    }
    week.push(best);
    for (const s of SLOTS) used[s.k + best[s.k]] = (used[s.k + best[s.k]] || 0) + 1;
  }
  return week;
}

// One day repeated all week: near the calorie and protein targets with the shortest, cheapest list
const PRICEY = { jerky: 1, saum: 1, barre: 1, mang: 0.5, chan: 0.5, chia: 0.3, avo: 0.3, amd: 0.3, mix: 0.3 };
export function optimizeDay(plan, target) {
  const K = Math.max(1, target.k), P = Math.max(1, target.p);
  let best = null, bestS = Infinity;
  const walk = (i, cb) => {
    if (i === SLOTS.length) {
      let m = { ...Z }; const ids = new Set();
      for (const s of SLOTS) { const r = recipe(plan, s.k, cb[s.k]); m = addM(m, macros(r.i)); Object.keys(r.i).forEach(id => ING[id].u !== "pincée" && ids.add(id)); }
      const ek = (m.k - K) / K, ep = (m.p - P) / P;
      let sc = ek * ek * 100 + (ep < 0 ? ep * ep * 80 : ep * ep * 8) + ids.size * 0.02;
      ids.forEach(id => { sc += (PRICEY[id] || 0) * 0.1; });
      if (cb.diner !== "C" && cb.souper === "C") sc += 0.12; // chicken twice a day
      if (cb.shake === "B") sc += 0.02;
      if (sc < bestS) { bestS = sc; best = { ...cb }; }
      return;
    }
    for (const c of Object.keys(REC[SLOTS[i].k])) { cb[SLOTS[i].k] = c; walk(i + 1, cb); }
  };
  walk(0, {});
  return best;
}

// ---------- Prep ----------
export function prepPlan(plan) {
  const W = plan.week, R = (s, d) => recipe(plan, s, W[d][s]);
  const sauceDays = [];
  W.forEach((_, d) => { const r = R("souper", d); if (r && r.i.sauce) sauceDays.push(d); });
  const sauceN = sauceDays.reduce((s, d) => s + R("souper", d).i.sauce, 0);
  const sauceR = Math.ceil(sauceN / 5 - 1e-9);
  const agg = days => {
    const t = {}; const names = [];
    days.forEach(d => { const r = R("diner", d); if (r) { names.push(r.n); for (const id in r.i) t[id] = (t[id] || 0) + r.i[id]; } });
    return { items: Object.keys(t).filter(id => ING[id].u !== "pincée").map(id => ({ name: ING[id].n, qty: qty(id, t[id]) })), count: names.length, names };
  };
  const eggs = W.reduce((s, _, d) => s + ((R("coll", d) || { i: {} }).i.oeuf || 0), 0);
  const sachets = slot => W.map((_, d) => {
    const r = R(slot, d); if (!r) return null;
    const it = Object.keys(r.i).filter(id => ING[id].a === "noix").map(id => `${ING[id].n} ${qty(id, r.i[id])}`);
    return it.length ? { day: DAYS[d].slice(0, 3), text: it.join(" + ") } : null;
  }).filter(Boolean);
  const freeze = sauceDays.filter(d => d > 1).map(d => DAYS[d].toLowerCase());
  const sameDay = [];
  [5, 6].forEach(d => { const r = R("diner", d); if (r) sameDay.push(`${DAYS[d]} midi : ${r.n}`); });
  W.forEach((_, d) => { const r = R("souper", d); if (r && !r.i.sauce) sameDay.push(`${DAYS[d]} soir : ${r.n}`); });
  return {
    sauceN, sauceR, sauceDays, freeze, thursdaySauce: sauceDays.includes(3),
    batchA: agg([0, 1, 2]), batchB: agg([3, 4]), eggs,
    bolSachets: sachets("bol"), collSachets: sachets("coll"), sameDay,
  };
}

// Reminders for the evening of a given date (what to do tonight for tomorrow)
export function tonight(plan, date) {
  const d = weekdayIndex(date);
  const out = [];
  const pp = prepPlan(plan);
  if (d === 6) out.push({ icon: "calendar", t: "Grosse prep ce soir (~90 min)", s: "Sauce, dîners lundi–mercredi, sachets. Voir l'onglet Prep." });
  if (d === 2) out.push({ icon: "calendar", t: "Prep du mercredi (~30 min)", s: pp.batchB.count ? `${pp.batchB.count} dîner${pp.batchB.count > 1 ? "s" : ""} pour jeudi et vendredi.` : "Rien de gros cette semaine." });
  const nd = (d + 1) % 7;
  const tomorrowSouper = recipe(plan, "souper", plan.week[nd].souper);
  if (tomorrowSouper && tomorrowSouper.i.sauce && nd > 1) out.push({ icon: "drop", t: "Décongèle la sauce de demain", s: "Sors la portion du congélateur et mets-la au frigo." });
  const tomorrowColl = recipe(plan, "coll", plan.week[nd].coll);
  if (tomorrowColl && tomorrowColl.i.oeuf && !pp.eggs) out.push({ icon: "note", t: "Œufs durs pour demain", s: `Fais-en cuire ${tomorrowColl.i.oeuf}.` });
  return out;
}

// ---------- Bulk coaching ----------
// Weight rate (unit/week) from a least-squares fit over the last 21 days of weigh-ins
export function weightRate(weights) {
  if (!weights.length) return null;
  const last = weights[weights.length - 1].date;
  const win = weights.filter(w => daysBetween(w.date, last) < 21);
  if (win.length < 4) return null;
  const x = win.map(w => -daysBetween(w.date, last)), y = win.map(w => w.value);
  if (Math.max(...x) - Math.min(...x) < 7) return null;
  const mx = x.reduce((a, b) => a + b) / x.length, my = y.reduce((a, b) => a + b) / y.length;
  let nu = 0, de = 0;
  x.forEach((v, i) => { nu += (v - mx) * (y[i] - my); de += (v - mx) ** 2; });
  return de ? (nu / de) * 7 : null;
}
export function avg7(weights) {
  if (!weights.length) return null;
  const last = weights[weights.length - 1].date;
  const rc = weights.filter(w => daysBetween(w.date, last) < 7);
  return rc.reduce((s, w) => s + w.value, 0) / rc.length;
}

// Logged calories and plan adherence over the last n full days (today excluded)
export function adherence(store, plan, n = 7) {
  const tk = todayKey();
  let planned = 0, eaten = 0, kcal = 0, loggedDays = 0;
  const days = [];
  for (let i = n; i >= 1; i--) {
    const d = addDays(tk, -i);
    const meals = store.macros[d] || [];
    const k = meals.reduce((a, m) => a + (m.k != null ? m.k : m.p * 4 + m.c * 4 + m.f * 9), 0);
    const wd = weekdayIndex(d);
    const slots = SLOTS.filter(s => plan.week[wd][s.k]);
    planned += slots.length;
    eaten += slots.filter(s => meals.some(m => m.plan === s.k)).length;
    if (meals.length) { kcal += k; loggedDays++; }
    days.push({ d, k: Math.round(k) });
  }
  return { pct: planned ? eaten / planned : 0, avgKcal: loggedDays ? kcal / loggedDays : null, loggedDays, days };
}
