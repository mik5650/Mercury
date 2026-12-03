// Mercury — Meal plan: today, the plan (one day repeated, or day by day), groceries, prep, bulk coaching
import { Fragment, useEffect, useMemo, useState } from "react";
import { useApp, Sheet, Seg, Toggle, NumInput } from "../ui/kit.jsx";
import { Icon } from "../ui/icons.jsx";
import { todayKey, addDays, parseKey, daysBetween, uid, kcalOf, haptic, num } from "../lib/data.js";
import { shareText } from "../lib/native.js";
import {
  DAYS, SLOTS, ING, REC, HOW, BULK_TARGETS, LB_PER_KG, freshPlan, getPlan, defaultWeek, recipe, macros, dayMacros,
  weekdayIndex, nf, itemParts, groceryAisles, groceryText, optimizeWeek, optimizeDay, prepPlan, tonight,
  weightRate, avg7, adherence, vegOf, dayVeg, VEG_GOAL,
} from "../lib/mealplan.js";

const SUBS = [["today", "Jour"], ["plan", "Plan"], ["groc", "Épicerie"], ["prep", "Prep"], ["bulk", "Suivi"]];
const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
const r1 = v => Math.round(v);

function entryFor(slot, r) {
  const m = macros(r.i);
  return { meal: `${slot.n} · ${r.n}`, p: r1(m.p), c: r1(m.c), f: r1(m.f), k: r1(m.k), v: Math.round(vegOf(r.i) * 100) / 100, plan: slot.k, id: uid() };
}

// Sets a meal for some weekdays; a meal already ticked on `date` follows the change
function withMeal(p, slotKey, code, days, date) {
  const pl = getPlan(p);
  const npl = { ...pl, week: pl.week.map((w, i) => (days.includes(i) ? { ...w, [slotKey]: code } : w)) };
  if (!date) return { ...p, mealPlan: npl };
  const list = p.macros[date] || [];
  if (!list.some(m => m.plan === slotKey)) return { ...p, mealPlan: npl };
  const slot = SLOTS.find(s => s.k === slotKey);
  const r = recipe(npl, slotKey, code);
  return { ...p, mealPlan: npl, macros: { ...p.macros, [date]: [...list.filter(m => m.plan !== slotKey), ...(r ? [entryFor(slot, r)] : [])] } };
}

export function MealsScreen() {
  const { store, setStore, flash } = useApp();
  const [sub, setSubRaw] = useState(() => {
    try { const s = sessionStorage.getItem("m3_meals_sub"); return SUBS.some(x => x[0] === s) ? s : "today"; } catch { return "today"; }
  });
  const setSub = s => { setSubRaw(s); try { sessionStorage.setItem("m3_meals_sub", s); } catch {} };
  const plan = getPlan(store);
  const mt = store.macroTargets;
  const target = { k: kcalOf(mt), p: mt.p, c: mt.c, f: mt.f };
  const kgU = store.settings.unit === "kg";
  const toU = lb => (kgU ? lb / LB_PER_KG : lb);

  // First visit: save the plan and the goal weight so the Body tab shows it too
  useEffect(() => {
    if (store.mealPlan) return;
    setStore(p => ({
      ...p,
      mealPlan: { ...freshPlan(), startDate: todayKey() },
      settings: p.settings.weightGoal ? p.settings : { ...p.settings, weightGoal: String(Math.round(toU(195))) },
    }));
  }, []);

  const setPlan = fn => setStore(p => ({ ...p, mealPlan: fn(getPlan(p)) }));
  // Plan edits come with an Undo that only rolls back the plan
  const editWeek = (msg, fn, extra = {}) => {
    const prev = store.mealPlan;
    setPlan(pl => ({ ...pl, ...extra, week: fn(pl) }));
    haptic(10);
    flash(msg, { icon: "sparkle", action: "Annuler", onAction: () => setStore(p => ({ ...p, mealPlan: prev })) });
  };

  const bulkK = kcalOf(BULK_TARGETS);
  const showTargetAsk = !plan.tgtAsked && Math.abs(target.k - bulkK) > 150;
  const props = { plan, setPlan, editWeek, target, toU, setSub };

  return (
    <>
      <div className="h-display rise" style={{ marginBottom: 16 }}>Meal plan</div>
      <Seg value={sub} onChange={s => { setSub(s); haptic(5); }} options={SUBS} style={{ marginBottom: 16 }} />

      {showTargetAsk && (
        <div className="card" style={{ padding: 16, marginBottom: 12 }}>
          <div style={{ fontWeight: 650 }}>Passer aux cibles du bulk ?</div>
          <div className="caption" style={{ marginTop: 3 }}>{nf(target.k)} kcal → {nf(bulkK)} kcal ({BULK_TARGETS.p} g de protéines)</div>
          <div className="row gap-8" style={{ marginTop: 12 }}>
            <button className="btn primary sm flex1" onClick={() => { setStore(p => ({ ...p, macroTargets: { ...BULK_TARGETS }, mealPlan: { ...getPlan(p), tgtAsked: true } })); flash("Cibles du bulk appliquées", { icon: "check" }); }}>Oui</button>
            <button className="btn sm flex1" onClick={() => setPlan(pl => ({ ...pl, tgtAsked: true }))}>Non merci</button>
          </div>
        </div>
      )}

      <div className="rise-1" key={sub}>
        {sub === "today" && <TodayTab {...props} />}
        {sub === "plan" && <PlanTab {...props} />}
        {sub === "groc" && <GroceryTab {...props} />}
        {sub === "prep" && <PrepTab {...props} />}
        {sub === "bulk" && <BulkTab {...props} />}
      </div>
    </>
  );
}

// A plain row for one meal: slot, name, calories. Tap opens the meal sheet.
function MealRow({ slot, r, onOpen, check }) {
  const m = r ? macros(r.i) : null;
  return (
    <div className="list-row">
      {check}
      <button className="flex1 row gap-10" style={{ textAlign: "left", minWidth: 0, alignSelf: "stretch" }} onClick={onOpen}>
        <div className="flex1" style={{ minWidth: 0 }}>
          <div className="caption" style={{ fontSize: 11.5 }}>{slot.n}</div>
          <div className="ellipsis" style={{ fontWeight: 650, marginTop: 1 }}>{r ? r.n : "Aucun"}</div>
        </div>
        <span className="num caption" style={{ fontWeight: 600 }}>{m ? nf(m.k) : ""}</span>
        <Icon name="chev-r" size={15} style={{ color: "var(--t3)" }} />
      </button>
    </div>
  );
}

// ================= Jour =================
function TodayTab({ plan, target, setSub }) {
  const { store, setStore, undoable, open } = useApp();
  const tk = todayKey();
  const [date, setDate] = useState(tk);
  const wd = weekdayIndex(date);
  const meals = store.macros[date] || [];
  const kcal = meals.reduce((a, m) => a + kcalOf(m), 0);
  const prot = meals.reduce((a, m) => a + m.p, 0);
  const veg = meals.reduce((a, m) => a + (m.v || 0), 0);
  const left = target.k - kcal;
  const isToday = date === tk;
  const extras = meals.filter(m => !m.plan);
  const water = store.water[date] || 0;
  const goal = store.settings.waterGoal || 8;
  const done = SLOTS.filter(s => meals.some(m => m.plan === s.k)).length;
  const todo = isToday ? tonight(plan, date) : [];

  const setDay = fn => setStore(p => ({ ...p, macros: { ...p.macros, [date]: fn(p.macros[date] || []) } }));
  const toggle = (slot, r) => {
    if (!r) return;
    if (meals.some(m => m.plan === slot.k)) { setDay(l => l.filter(m => m.plan !== slot.k)); return; }
    haptic(12);
    setDay(l => [...l, entryFor(slot, r)]);
  };
  const eatAll = () => {
    const add = SLOTS.map(s => [s, recipe(plan, s.k, plan.week[wd][s.k])]).filter(([s, r]) => r && !meals.some(m => m.plan === s.k));
    haptic(15);
    setDay(l => [...l, ...add.map(([s, r]) => entryFor(s, r))]);
  };
  const setWater = v => { haptic(8); setStore(p => ({ ...p, water: { ...p.water, [date]: Math.max(0, v) } })); };

  return (
    <>
      <div className="card" style={{ padding: 16 }}>
        <div className="row between" style={{ marginBottom: 10 }}>
          <button className="icon-btn sm ghost" onClick={() => setDate(addDays(date, -1))} aria-label="Jour précédent"><Icon name="chev-l" size={17} /></button>
          <button className="caption" style={{ fontWeight: 600 }} onClick={() => setDate(tk)}>
            {isToday ? "Aujourd'hui" : parseKey(date).toLocaleDateString("fr-CA", { weekday: "long", day: "numeric", month: "long" })}
          </button>
          <button className="icon-btn sm ghost" disabled={isToday} style={{ opacity: isToday ? 0.3 : 1 }} onClick={() => setDate(addDays(date, 1))} aria-label="Jour suivant"><Icon name="chev-r" size={17} /></button>
        </div>
        <div className="row between" style={{ alignItems: "baseline" }}>
          <div><span className="big-num" style={{ fontSize: 34 }}>{nf(Math.abs(left))}</span> <span className="caption">{left >= 0 ? "kcal restantes" : "kcal de plus"}</span></div>
          <span className="caption num">{nf(kcal)} / {nf(target.k)}</span>
        </div>
        <div className="bar" style={{ marginTop: 10, height: 8 }}><div style={{ width: `${Math.min(100, kcal / Math.max(1, target.k) * 100)}%` }} /></div>
        <div className="row between caption num" style={{ marginTop: 10 }}>
          <span>Protéines <b style={{ color: "var(--t1)" }}>{r1(prot)}</b> / {target.p} g</span>
          <span>Légumes <b style={{ color: "var(--t1)" }}>{nf(veg, 1)}</b> / {VEG_GOAL} t.</span>
        </div>
      </div>

      <div className="section" style={{ margin: "22px 2px 10px" }}>
        <h3>Repas <span className="caption num" style={{ fontFamily: "var(--font)", fontWeight: 500, letterSpacing: 0 }}>{done}/{SLOTS.length}</span></h3>
        {done < SLOTS.length && <button className="link" onClick={eatAll}>Tout cocher</button>}
      </div>
      <div className="list">
        {SLOTS.map(s => {
          const r = recipe(plan, s.k, plan.week[wd][s.k]);
          const on = meals.some(x => x.plan === s.k);
          return (
            <MealRow key={s.k} slot={s} r={r} onOpen={() => open("mealInfo", { slot: s.k, day: wd, date })}
              check={<button className={"check" + (on ? " on" : "")} onClick={() => toggle(s, r)} disabled={!r} aria-pressed={on} aria-label={`${s.n} mangé`}><Icon name="check" size={18} stroke={2.6} /></button>} />
          );
        })}
        {extras.map(m => (
          <div key={m.id} className="list-row">
            <div className="flex1" style={{ minWidth: 0 }}>
              <div className="caption" style={{ fontSize: 11.5 }}>Extra</div>
              <div className="ellipsis" style={{ fontWeight: 650 }}>{m.meal}</div>
            </div>
            <span className="num caption" style={{ fontWeight: 600 }}>{kcalOf(m)}</span>
            <button className="icon-btn sm ghost" aria-label="Retirer" onClick={() => undoable("Extra retiré", p => ({ ...p, macros: { ...p.macros, [date]: (p.macros[date] || []).filter(x => x.id !== m.id) } }))}><Icon name="x" size={15} /></button>
          </div>
        ))}
      </div>
      <button className="btn ghost sm" style={{ marginTop: 6, paddingLeft: 4 }} onClick={() => open("meal", { date })}><Icon name="plus" size={14} /> Ajouter un extra</button>

      <div className="card row between" style={{ padding: "10px 12px 10px 16px", marginTop: 12 }}>
        <span className="row gap-8"><span style={{ color: "var(--water)" }}><Icon name="drop" size={18} /></span><span style={{ fontWeight: 600 }}>Eau</span><span className="caption num">{water} / {goal} verres</span></span>
        <span className="row gap-6">
          <button className="icon-btn sm" onClick={() => setWater(water - 1)} aria-label="Retirer un verre"><Icon name="minus" size={15} /></button>
          <button className="icon-btn sm" style={{ background: "var(--water)", color: "#fff" }} onClick={() => setWater(water + 1)} aria-label="Ajouter un verre"><Icon name="plus" size={15} stroke={2.4} /></button>
        </span>
      </div>

      {todo.map((t, i) => (
        <button key={i} className="card row gap-10" style={{ padding: "12px 16px", marginTop: 8, width: "100%", textAlign: "left" }} onClick={() => setSub("prep")}>
          <span style={{ color: "var(--accent-ink)" }}><Icon name={t.icon} size={17} /></span>
          <span className="flex1"><span style={{ fontWeight: 600 }}>Ce soir :</span> <span className="caption">{t.t}</span></span>
        </button>
      ))}
    </>
  );
}

// ================= Plan =================
function PlanTab({ plan, editWeek, target }) {
  const { open } = useApp();
  const tWd = weekdayIndex(todayKey());
  const [pick, setPick] = useState(tWd);
  const day = plan.uniform ? tWd : pick;
  const m = dayMacros(plan, day);
  const v = dayVeg(plan, day);
  const diff = m.k - target.k;
  const ok = Math.abs(diff) <= target.k * 0.05;

  let tip = null;
  if (diff < -target.k * 0.05) tip = `${nf(-diff)} kcal sous ta cible. « Ajuster à mes cibles » trouve une combinaison qui la comble.`;
  else if (diff > target.k * 0.08) tip = `${nf(diff)} kcal au-dessus de ta cible. « Ajuster à mes cibles » trouve une combinaison plus près.`;
  else if (m.p < target.p * 0.95) tip = `Protéines : ${nf(m.p)} g pour ${target.p} g visés. La collation Œufs en ajoute à peu de frais.`;
  else if (v < VEG_GOAL) tip = `Légumes : ${nf(v, 1)} tasse. Vise ${VEG_GOAL} ou plus.`;

  const setUniform = on => (on
    ? editWeek("Mêmes repas chaque jour", pl => pl.week.map(() => ({ ...pl.week[day] })), { uniform: true })
    : editWeek("Repas au choix selon le jour", pl => pl.week, { uniform: false }));

  return (
    <>
      <div className="card row gap-12" style={{ padding: "12px 16px", marginBottom: 12 }}>
        <div className="flex1">
          <div style={{ fontWeight: 650 }}>Mêmes repas chaque jour</div>
          <div className="caption">Liste d'épicerie plus courte et moins chère</div>
        </div>
        <Toggle on={!!plan.uniform} onChange={setUniform} label="Mêmes repas chaque jour" />
      </div>

      {!plan.uniform && <Seg value={pick} onChange={setPick} small options={DAYS.map((d, i) => [i, d.slice(0, 3)])} style={{ marginBottom: 12 }} />}

      <div className="list">
        {SLOTS.map(s => (
          <MealRow key={s.k} slot={s} r={recipe(plan, s.k, plan.week[day][s.k])} onOpen={() => open("mealInfo", { slot: s.k, day })} />
        ))}
      </div>

      <div className="row between caption num" style={{ padding: "10px 4px 0" }}>
        <span><b style={{ color: ok ? "var(--good)" : "var(--warn)" }}>{nf(m.k)} kcal</b> · {nf(m.p)} g P · {nf(v, 1)} t. légumes</span>
        <span>cible {nf(target.k)}</span>
      </div>
      {tip && <div className="caption" style={{ padding: "8px 4px 0", lineHeight: 1.45 }}>{tip}</div>}

      <div className="row gap-8" style={{ marginTop: 16 }}>
        <button className="btn sm flex1" onClick={() => editWeek("Plan ajusté à tes cibles", pl => {
          if (pl.uniform) { const d = optimizeDay(pl, target); return pl.week.map(() => ({ ...d })); }
          return optimizeWeek(pl, target);
        })}><Icon name="sparkle" size={15} /> Ajuster à mes cibles</button>
        <button className="btn sm flex1" onClick={() => editWeek("Journée recommandée remise", () => defaultWeek(), { uniform: true })}><Icon name="history" size={15} /> Recommandé</button>
      </div>
      <div className="caption" style={{ padding: "12px 4px 0", lineHeight: 1.45 }}>Touche un repas pour la recette, les autres options et les quantités.</div>
    </>
  );
}

// ================= Fiche repas (sheet) =================
function QtyInput({ value, onCommit, label, width = 76 }) {
  const [v, setV] = useState(String(value));
  useEffect(() => { setV(String(value)); }, [value]);
  const commit = () => { const n = parseFloat(String(v).replace(",", ".")); if (isFinite(n) && n >= 0) onCommit(n); else setV(String(value)); };
  return <NumInput className="field center" style={{ height: 36, width, fontSize: 14.5 }} value={v} onChange={setV} onBlur={commit} onKeyDown={e => e.key === "Enter" && e.target.blur()} aria-label={label} />;
}

export function MealInfoSheet({ payload, onClose }) {
  const { store, setStore, flash } = useApp();
  const plan = getPlan(store);
  const slot = SLOTS.find(s => s.k === payload.slot) || SLOTS[0];
  const day = payload.day ?? 0;
  const date = payload.date;
  const cur = plan.week[day][slot.k];
  const [code, setCode] = useState(cur || Object.keys(REC[slot.k])[0]);
  const [edit, setEdit] = useState(false);
  const r = recipe(plan, slot.k, code);
  const m = macros(r.i);
  const how = HOW[slot.k][code];
  const isCur = code === cur;
  const eaten = !!date && (store.macros[date] || []).some(x => x.plan === slot.k);
  const overridden = plan.rec[slot.k] && plan.rec[slot.k][code] && Object.keys(plan.rec[slot.k][code]).length > 0;
  const scope = plan.uniform ? "tous les jours" : DAYS[day].toLowerCase();

  const choose = () => {
    setStore(p => withMeal(p, slot.k, code, plan.uniform ? ALL_DAYS : [day], date));
    haptic(10);
    flash(`${r.n} · ${scope}`, { icon: "check" });
    onClose();
  };
  const toggleEaten = () => {
    setStore(p => {
      const list = p.macros[date] || [];
      const nl = list.some(x => x.plan === slot.k) ? list.filter(x => x.plan !== slot.k) : [...list, entryFor(slot, r)];
      return { ...p, macros: { ...p.macros, [date]: nl } };
    });
    haptic(12);
    if (!eaten) onClose();
  };
  const setQty = (id, n) => setStore(p => {
    const pl = getPlan(p);
    const rec = { ...pl.rec, [slot.k]: { ...(pl.rec[slot.k] || {}), [code]: { ...((pl.rec[slot.k] || {})[code] || {}) } } };
    if (n === REC[slot.k][code][1][id]) delete rec[slot.k][code][id]; else rec[slot.k][code][id] = n;
    return { ...p, mealPlan: { ...pl, rec } };
  });
  const resetQty = () => setStore(p => {
    const pl = getPlan(p);
    const rec = { ...pl.rec, [slot.k]: { ...(pl.rec[slot.k] || {}) } };
    delete rec[slot.k][code];
    return { ...p, mealPlan: { ...pl, rec } };
  });

  const footer = !isCur
    ? <button className="btn primary lg block" onClick={choose}>Choisir pour {scope}</button>
    : date ? <button className={"btn lg block" + (eaten ? "" : " primary")} onClick={toggleEaten}>{eaten ? "Mangé · annuler" : "Marquer comme mangé"}</button> : null;

  return (
    <Sheet onClose={onClose} eyebrow={slot.n} title={r.n} subtitle={`${nf(m.k)} kcal · ${nf(m.p)} g P · ${nf(m.c)} g G · ${nf(m.f)} g L`} footer={footer}>
      {Object.keys(REC[slot.k]).length > 1 && (
        <div className="hscroll" style={{ marginBottom: 18 }}>
          {Object.keys(REC[slot.k]).map(c => (
            <button key={c} className={"chip" + (c === code ? " on" : "")} onClick={() => { setCode(c); setEdit(false); }}>
              {recipe(plan, slot.k, c).n}{c === cur && c !== code && <span className="dot" style={{ width: 6, height: 6, background: "var(--accent)" }} />}
            </button>
          ))}
        </div>
      )}

      <div className="row between" style={{ marginBottom: 4 }}>
        <span className="label">Ingrédients</span>
        <button className="link" onClick={() => setEdit(x => !x)}>{edit ? "Terminé" : "Ajuster"}</button>
      </div>
      <div className="mp-kv" style={{ marginBottom: 18 }}>
        {Object.keys(r.i).map(id => {
          const g = ING[id];
          const [name, q] = itemParts(id, r.i[id]);
          return edit ? (
            <div key={id} style={{ alignItems: "center" }}>
              <span className="flex1">{g.n}</span>
              <span className="row gap-6"><QtyInput value={r.i[id]} label={g.n} onCommit={n => setQty(id, n)} /><span className="caption" style={{ width: 58 }}>{g.u}</span></span>
            </div>
          ) : <div key={id}><span>{name}</span><b>{q}</b></div>;
        })}
        {edit && overridden && <div><button className="link" onClick={resetQty}>Valeurs d'origine</button></div>}
      </div>

      {how && (
        <>
          <div className="label">Préparation</div>
          <ol className="mp-steps" style={{ marginTop: 8 }}>{how.steps.map((t, i) => <li key={i}>{t}</li>)}</ol>
          {how.tip && <div className="caption" style={{ lineHeight: 1.5 }}>{how.tip}</div>}
        </>
      )}
    </Sheet>
  );
}

// ================= Épicerie =================
function GroceryTab({ plan, setPlan }) {
  const { flash } = useApp();
  const [fallback, setFallback] = useState(null);
  const aisles = groceryAisles(plan);
  const all = aisles.flatMap(a => a.items);
  const done = all.filter(i => plan.chk[i.id]).length;
  const toggle = id => { haptic(6); setPlan(pl => { const chk = { ...pl.chk }; if (chk[id]) delete chk[id]; else chk[id] = true; return { ...pl, chk }; }); };
  const share = async () => {
    const txt = `Épicerie · ${plan.wk === 2 ? "2 semaines" : "1 semaine"}\n\n` + groceryText(plan);
    try {
      const how = await shareText(txt, "Liste d'épicerie");
      if (how === "copied") flash("Liste copiée", { icon: "copy" });
      setFallback(null);
    } catch { setFallback(txt); }
  };
  return (
    <>
      <div className="row gap-8" style={{ marginBottom: 12 }}>
        <Seg value={plan.wk} onChange={v => setPlan(pl => ({ ...pl, wk: v }))} options={[[1, "1 semaine"], [2, "2 semaines"]]} style={{ flex: 1 }} />
        <button className="icon-btn" onClick={share} aria-label="Partager la liste"><Icon name="share" size={18} /></button>
      </div>
      {fallback && <textarea className="field" readOnly value={fallback} onFocus={e => e.target.select()} style={{ height: 180, padding: 12, fontSize: 13, lineHeight: 1.4, marginBottom: 12 }} aria-label="Liste à copier" />}

      <div className="row between" style={{ margin: "0 4px" }}>
        <span className="caption num"><b style={{ color: "var(--t1)" }}>{all.length} articles</b>{done ? ` · ${done} dans le panier` : ""}</span>
        <span className="row gap-12">
          {done > 0 && <button className="link" onClick={() => setPlan(pl => ({ ...pl, chk: {} }))}>Décocher</button>}
          <button className="link" onClick={() => setPlan(pl => ({ ...pl, hide: !pl.hide }))}>{plan.hide ? "Voir le stock" : "Cacher le stock"}</button>
        </span>
      </div>

      {aisles.map(a => (
        <Fragment key={a.a}>
          <div className="label" style={{ margin: "18px 4px 8px" }}>{a.name}</div>
          <div className="list">
            {a.items.map(i => {
              const on = !!plan.chk[i.id];
              return (
                <button key={i.id} className="list-row" style={{ textAlign: "left", minHeight: 50 }} onClick={() => toggle(i.id)} aria-pressed={on}>
                  <span className={"mp-box" + (on ? " on" : "")}><Icon name="check" size={14} stroke={3} /></span>
                  <span className="flex1" style={{ fontWeight: 600, opacity: on ? 0.4 : 1, textDecoration: on ? "line-through" : "none" }}>
                    {i.name}{i.stock && <span className="caption" style={{ fontWeight: 500 }}> · stock</span>}
                  </span>
                  <span className="num caption" style={{ fontWeight: 600, textAlign: "right", opacity: on ? 0.4 : 1, maxWidth: "45%" }}>{i.qty}</span>
                </button>
              );
            })}
          </div>
        </Fragment>
      ))}
    </>
  );
}

// ================= Prep =================
function PrepTab({ plan }) {
  const pp = prepPlan(plan);
  const KV = ({ rows }) => <div className="mp-kv">{rows.map((r, i) => <div key={i}><span>{r[0]}</span><b>{r[1]}</b></div>)}</div>;
  const salmonLate = plan.week[2].diner === "C";
  return (
    <>
      <div className="card pad" style={{ marginBottom: 10 }}>
        <div className="row between"><span className="h-card">Dimanche</span><span className="caption">~90 min</span></div>
        <ol className="mp-steps">
          {pp.sauceN > 0 && <li><b>Sauce</b> : {pp.sauceR} recette{pp.sauceR > 1 ? "s" : ""} de 5 portions ({nf(pp.sauceR * 600)} g de bœuf).{pp.freeze.length > 0 && " Garde-en pour 2 jours au frigo, congèle le reste."}</li>}
          {pp.batchA.count > 0 && <li><b>Dîners lun–mer</b> : {pp.batchA.count} contenant{pp.batchA.count > 1 ? "s" : ""}.<KV rows={pp.batchA.items.map(i => [i.name, i.qty])} /></li>}
          {pp.eggs > 0 && <li><b>Œufs durs</b> : {pp.eggs}.</li>}
          {(pp.bolSachets.length > 0 || pp.collSachets.length > 0) && <li><b>Sachets de noix</b> : un par jour pour le bol{pp.collSachets.length ? " et la collation" : ""}.</li>}
        </ol>
      </div>

      <div className="card pad" style={{ marginBottom: 10 }}>
        <div className="row between"><span className="h-card">Mercredi soir</span><span className="caption">~30 min</span></div>
        <ol className="mp-steps">
          {pp.batchB.count > 0 ? <li><b>Dîners jeu–ven</b> : {pp.batchB.count} contenant{pp.batchB.count > 1 ? "s" : ""}.<KV rows={pp.batchB.items.map(i => [i.name, i.qty])} /></li> : <li>Rien à préparer.</li>}
        </ol>
      </div>

      <div className="card pad">
        <div className="h-card">Chaque soir · 2 min</div>
        <ol className="mp-steps">
          <li>Bol du lendemain dans un pot Mason, le sachet de noix à côté.</li>
          {pp.freeze.length > 0 && <li>Sauce du lendemain : du congélateur au frigo.</li>}
          {pp.sameDay.length > 0 && <li>À cuisiner le jour même :<KV rows={pp.sameDay.map(x => x.split(" : "))} /></li>}
          {salmonLate && <li><b>Saumon prévu mercredi</b> : cuis-le lundi soir (il se garde 2–3 jours).</li>}
        </ol>
      </div>
    </>
  );
}

// ================= Suivi =================
function BulkTab({ plan, setPlan, editWeek, target, toU }) {
  const { store, setStore, open, ask, flash } = useApp();
  const S = store.settings;
  const unit = S.unit;
  const lbF = unit === "kg" ? LB_PER_KG : 1;
  const W = useMemo(() => [...store.weights].sort((a, b) => a.date.localeCompare(b.date)), [store.weights]);
  const cur = W.length ? avg7(W) : null;
  const rate = weightRate(W);
  const rateLb = rate != null ? rate * lbF : null;
  const startU = toU(plan.startLb);
  const goalU = num(S.weightGoal) || toU(plan.goalLb);
  const curU = cur != null ? cur : startU;
  const prog = goalU !== startU ? Math.max(0, Math.min(1, (curU - startU) / (goalU - startU))) : 0;
  const since = plan.startDate ? daysBetween(plan.startDate, todayKey()) : 0;
  const ad = adherence(store, plan, 7);
  const allShakePlus = plan.week.every(w => w.shake === "B");
  const anyShakePlus = plan.week.some(w => w.shake === "B");
  const leftLb = (goalU - curU) * lbF;
  const useRate = rateLb != null && rateLb > 0.05 ? rateLb : plan.rateLb;
  const weeks = leftLb > 0 ? Math.ceil(leftLb / useRate) : 0;

  // ---- Coach ----
  let reco;
  const btn = (label, fn) => <button className="btn primary sm" style={{ marginTop: 12 }} onClick={fn}>{label}</button>;
  if (!W.length) reco = { t: "Pèse-toi pour démarrer", s: "3 à 4 fois par semaine, le matin à jeun." };
  else if (rate == null) reco = { t: "Encore quelques pesées", s: "Il en faut 4 sur au moins 7 jours pour mesurer ton rythme." };
  else if (since < 14) reco = { t: `${rate >= 0 ? "+" : ""}${nf(rate, 2)} ${unit}/sem. pour l'instant`, s: "Attends 2 semaines avant d'ajuster : au début, c'est surtout de l'eau." };
  else if (rateLb < 0.25) {
    if (ad.loggedDays >= 4 && ad.pct < 0.85) reco = { t: "Mange tout le plan d'abord", s: `${nf(ad.pct * 100)} % des repas cochés cette semaine. Vise 90 % avant d'ajouter des calories.` };
    else if (!allShakePlus) reco = { t: "Ajoute 200 kcal", s: "Moins de 0,25 lb/semaine. Le plus simple : le shake masse.", action: btn("Shake masse tous les jours", () => editWeek("Shake masse tous les jours", pl => pl.week.map(w => ({ ...w, shake: "B" })))) };
    else reco = { t: "Ajoute encore 200 kcal", s: "Le shake masse est déjà là. Monte ta cible, puis « Ajuster à mes cibles » dans Plan.", action: btn("Cible +200 kcal", () => { setStore(p => ({ ...p, macroTargets: { ...p.macroTargets, c: p.macroTargets.c + 50 } })); flash("Cible +200 kcal", { icon: "check" }); }) };
  } else if (rateLb > 1 && since >= 28) {
    reco = anyShakePlus
      ? { t: "Enlève 200 kcal", s: "Plus de 1 lb/semaine, c'est surtout du gras.", action: btn("Shake protéiné tous les jours", () => editWeek("Shake protéiné tous les jours", pl => pl.week.map(w => ({ ...w, shake: "A" })))) }
      : { t: "Enlève 200 kcal", s: "Plus de 1 lb/semaine. Retire la granola du bol (Plan › Bol › Ajuster)." };
  } else if (rateLb > 1) reco = { t: `+${nf(rateLb, 2)} lb/sem.`, s: "Rapide mais normal le premier mois. On réévalue à 4 semaines." };
  else reco = { t: "Dans la cible", s: `+${nf(rateLb, 2)} lb/semaine. Ne change rien.` };

  return (
    <>
      <div className="card" style={{ padding: 18, marginBottom: 10 }}>
        <div className="row between" style={{ alignItems: "baseline" }}>
          <div><span className="big-num" style={{ fontSize: 40 }}>{nf(curU, 1)}</span> <span className="caption">{unit}</span></div>
          {rate != null && <span className="caption num" style={{ fontWeight: 600, color: rateLb >= 0.25 && rateLb <= 1 ? "var(--good)" : "var(--warn)" }}>{rate >= 0 ? "+" : ""}{nf(rate, 2)} / sem.</span>}
        </div>
        <div className="bar" style={{ marginTop: 12, height: 8 }}><div style={{ width: `${prog * 100}%` }} /></div>
        <div className="row between caption num" style={{ marginTop: 6 }}>
          <span>{nf(startU, 1)}</span>
          <span>{weeks ? `~${weeks} sem. · ${new Date(Date.now() + weeks * 7 * 864e5).toLocaleDateString("fr-CA", { month: "short", year: "numeric" })}` : "Objectif atteint"}</span>
          <span>{nf(goalU, 1)}</span>
        </div>
        <button className="btn primary block" style={{ marginTop: 14 }} onClick={() => open("weight")}><Icon name="plus" size={16} stroke={2.2} /> Pesée</button>
      </div>

      <div className="card" style={{ padding: 16, marginBottom: 10 }}>
        <div style={{ fontWeight: 650 }}>{reco.t}</div>
        <div className="caption" style={{ marginTop: 3, lineHeight: 1.5 }}>{reco.s}</div>
        {reco.action}
        {ad.loggedDays > 0 && <div className="caption num" style={{ marginTop: 10 }}>{nf(ad.pct * 100)} % des repas cochés · moy. {nf(ad.avgKcal)} kcal (7 j)</div>}
      </div>

      <div className="label" style={{ margin: "20px 4px 8px" }}>Objectifs</div>
      <div className="list">
        <div className="list-row" style={{ minHeight: 50 }}>
          <span className="flex1">Départ</span>
          <QtyInput value={Math.round(startU * 10) / 10} label="Poids de départ" onCommit={n => n > 0 && setPlan(pl => ({ ...pl, startLb: n * lbF }))} />
          <span className="caption" style={{ width: 52 }}>{unit}</span>
        </div>
        <div className="list-row" style={{ minHeight: 50 }}>
          <span className="flex1">Objectif</span>
          <QtyInput value={Math.round(goalU * 10) / 10} label="Poids visé" onCommit={n => n > 0 && setStore(p => ({ ...p, settings: { ...p.settings, weightGoal: String(n) } }))} />
          <span className="caption" style={{ width: 52 }}>{unit}</span>
        </div>
        <div className="list-row" style={{ minHeight: 50 }}>
          <span className="flex1">Rythme visé</span>
          <QtyInput value={Math.round(toU(plan.rateLb) * 100) / 100} label="Rythme visé" onCommit={n => n > 0 && setPlan(pl => ({ ...pl, rateLb: n * lbF }))} />
          <span className="caption" style={{ width: 52 }}>{unit}/sem.</span>
        </div>
        <button className="list-row" style={{ textAlign: "left", minHeight: 50 }} onClick={() => open("targets")}>
          <span className="flex1">Cibles</span>
          <span className="caption num">{nf(target.k)} kcal · {target.p} g P</span>
          <Icon name="chev-r" size={15} style={{ color: "var(--t3)" }} />
        </button>
      </div>

      <button className="btn ghost sm block" style={{ marginTop: 18, color: "var(--t3)" }} onClick={async () => {
        const ok = await ask({ title: "Réinitialiser le meal plan ?", message: "Le plan, les quantités ajustées et l'épicerie reviennent à la journée recommandée. Tes pesées et repas cochés restent.", confirm: "Réinitialiser", danger: true, icon: "history" });
        if (ok) { setStore(p => ({ ...p, mealPlan: { ...freshPlan(), startDate: getPlan(p).startDate || todayKey(), tgtAsked: true } })); flash("Meal plan réinitialisé", { icon: "history" }); }
      }}>Réinitialiser le meal plan</button>
    </>
  );
}
