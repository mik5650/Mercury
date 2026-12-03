// Mercury — Meal plan: today's meals, week planner, groceries, prep, recipes, bulk coaching
import { Fragment, useEffect, useMemo, useState } from "react";
import { useApp, Ring, Section, Empty, Seg, Bars, NumInput } from "../ui/kit.jsx";
import { Icon } from "../ui/icons.jsx";
import { todayKey, addDays, parseKey, daysBetween, uid, kcalOf, haptic, num } from "../lib/data.js";
import { shareText } from "../lib/native.js";
import {
  DAYS, SLOTS, ING, REC, BULK_TARGETS, LB_PER_KG, freshPlan, getPlan, defaultWeek, recipe, macros, dayMacros, addM,
  weekdayIndex, nf, itemLine, vegOf, dayVeg, VEG_GOAL, groceryAisles, groceryText, optimizeWeek, prepPlan, tonight, weightRate, avg7, adherence,
} from "../lib/mealplan.js";

const SUBS = [["today", "Aujourd'hui"], ["week", "Semaine"], ["groc", "Épicerie"], ["prep", "Prep"], ["recipes", "Recettes"], ["bulk", "Suivi bulk"]];
const MACROS = [["p", "Protéines", "var(--protein)"], ["c", "Glucides", "var(--carbs)"], ["f", "Lipides", "var(--fat)"]];
const r1 = v => Math.round(v);

function entryFor(slot, r) {
  const m = macros(r.i);
  return { meal: `${slot.n} · ${r.n}`, p: r1(m.p), c: r1(m.c), f: r1(m.f), k: r1(m.k), v: Math.round(vegOf(r.i) * 100) / 100, plan: slot.k, id: uid() };
}

export function MealsScreen() {
  const { store, setStore, flash } = useApp();
  const [sub, setSubRaw] = useState(() => { try { return sessionStorage.getItem("m3_meals_sub") || "today"; } catch { return "today"; } });
  const setSub = s => { setSubRaw(s); try { sessionStorage.setItem("m3_meals_sub", s); } catch {} };
  const plan = getPlan(store);
  const mt = store.macroTargets;
  const target = { k: kcalOf(mt), p: mt.p, c: mt.c, f: mt.f };
  const S = store.settings;
  const kgU = S.unit === "kg";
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
  // Week edits come with an Undo that only rolls back the plan
  const editWeek = (msg, fn) => {
    const prev = store.mealPlan;
    setPlan(pl => ({ ...pl, week: fn(pl) }));
    haptic(10);
    flash(msg, { icon: "sparkle", action: "Annuler", onAction: () => { setStore(p => ({ ...p, mealPlan: prev })); flash("Semaine restaurée", { icon: "history" }); } });
  };

  const bulkK = kcalOf(BULK_TARGETS);
  const showTargetAsk = !plan.tgtAsked && Math.abs(target.k - bulkK) > 150;
  const props = { plan, setPlan, editWeek, target, toU, setSub };

  return (
    <>
      <div className="row between rise" style={{ alignItems: "flex-end", marginBottom: 14 }}>
        <div className="flex1">
          <div className="caption" style={{ fontWeight: 600, marginBottom: 2 }}>
            Bulk {nf(toU(plan.startLb), 1)} → {nf(num(S.weightGoal) || toU(plan.goalLb), 1)} {S.unit}
          </div>
          <div className="h-display">Meal plan</div>
        </div>
      </div>

      <div className="hscroll rise-1" style={{ marginBottom: 16 }} role="tablist" aria-label="Sections du meal plan">
        {SUBS.map(([k, l]) => (
          <button key={k} role="tab" aria-selected={sub === k} className={"chip" + (sub === k ? " on" : "")} onClick={() => { setSub(k); haptic(5); }}>{l}</button>
        ))}
      </div>

      {showTargetAsk && (
        <div className="card rise-2" style={{ padding: 16, marginBottom: 12 }}>
          <div className="row gap-10" style={{ alignItems: "flex-start" }}>
            <span className="row-icon" style={{ background: "var(--accent-soft)", color: "var(--accent-ink)" }}><Icon name="bolt" size={18} /></span>
            <div className="flex1">
              <div style={{ fontWeight: 650 }}>Cibles du bulk</div>
              <div className="caption" style={{ marginTop: 3, lineHeight: 1.45 }}>
                Tes cibles actuelles : {nf(target.k)} kcal. Le plan vise {nf(bulkK)} kcal ({BULK_TARGETS.p} g P · {BULK_TARGETS.c} g G · {BULK_TARGETS.f} g L).
              </div>
            </div>
          </div>
          <div className="row gap-8" style={{ marginTop: 12 }}>
            <button className="btn primary sm flex1" onClick={() => { setStore(p => ({ ...p, macroTargets: { ...BULK_TARGETS }, mealPlan: { ...getPlan(p), tgtAsked: true } })); flash("Cibles du bulk appliquées", { icon: "check" }); }}>Appliquer</button>
            <button className="btn sm flex1" onClick={() => setPlan(pl => ({ ...pl, tgtAsked: true }))}>Garder les miennes</button>
          </div>
        </div>
      )}

      <div className="rise-2" key={sub}>
        {sub === "today" && <TodayTab {...props} />}
        {sub === "week" && <WeekTab {...props} />}
        {sub === "groc" && <GroceryTab {...props} />}
        {sub === "prep" && <PrepTab {...props} />}
        {sub === "recipes" && <RecipesTab {...props} />}
        {sub === "bulk" && <BulkTab {...props} />}
      </div>
    </>
  );
}

// ================= Aujourd'hui =================
function TodayTab({ plan, target, setSub }) {
  const { store, setStore, flash, undoable, open } = useApp();
  const tk = todayKey();
  const [date, setDate] = useState(tk);
  const [swapOpen, setSwapOpen] = useState(null);
  const wd = weekdayIndex(date);
  const meals = store.macros[date] || [];
  const tot = meals.reduce((a, m) => ({ p: a.p + m.p, c: a.c + m.c, f: a.f + m.f }), { p: 0, c: 0, f: 0 });
  const kcal = meals.reduce((a, m) => a + kcalOf(m), 0);
  const vegEaten = meals.reduce((a, m) => a + (m.v || 0), 0);
  const left = target.k - kcal;
  const planned = dayMacros(plan, wd);
  const isToday = date === tk;
  const extras = meals.filter(m => !m.plan);
  const water = store.water[date] || 0;
  const goal = store.settings.waterGoal || 8;
  const dayLabel = isToday ? "Aujourd'hui" : date === addDays(tk, -1) ? "Hier" : DAYS[wd];

  const setDay = fn => setStore(p => ({ ...p, macros: { ...p.macros, [date]: fn(p.macros[date] || []) } }));
  const toggle = (slot, r) => {
    if (!r) return;
    if (meals.some(m => m.plan === slot.k)) { setDay(l => l.filter(m => m.plan !== slot.k)); return; }
    haptic(12);
    setDay(l => [...l, entryFor(slot, r)]);
  };
  const eatAll = () => {
    const add = SLOTS.map(s => [s, recipe(plan, s.k, plan.week[wd][s.k])]).filter(([s, r]) => r && !meals.some(m => m.plan === s.k));
    if (!add.length) return;
    haptic(15);
    setDay(l => [...l, ...add.map(([s, r]) => entryFor(s, r))]);
    flash(`${add.length} repas cochés`, { icon: "check" });
  };
  // Swapping a meal changes this weekday in the plan (and the grocery list); a logged meal follows
  const swap = (slot, code) => {
    setStore(p => {
      const pl = getPlan(p);
      const npl = { ...pl, week: pl.week.map((w, i) => (i === wd ? { ...w, [slot.k]: code } : w)) };
      const list = p.macros[date] || [];
      const was = list.some(m => m.plan === slot.k);
      const r = recipe(npl, slot.k, code);
      const nl = was ? [...list.filter(m => m.plan !== slot.k), ...(r ? [entryFor(slot, r)] : [])] : list;
      return { ...p, mealPlan: npl, macros: { ...p.macros, [date]: nl } };
    });
    haptic(8);
  };
  const setWater = v => { haptic(8); setStore(p => ({ ...p, water: { ...p.water, [date]: Math.max(0, v) } })); };
  const doneCount = SLOTS.filter(s => meals.some(m => m.plan === s.k)).length;
  const todo = isToday ? tonight(plan, date) : [];

  return (
    <>
      <div className="row between" style={{ marginBottom: 12, background: "var(--card-2)", borderRadius: 14, padding: 4 }}>
        <button className="icon-btn sm" style={{ background: "transparent" }} onClick={() => setDate(addDays(date, -1))} aria-label="Jour précédent"><Icon name="chev-l" size={18} /></button>
        <button onClick={() => setDate(tk)} style={{ textAlign: "center" }}>
          <div style={{ fontWeight: 650, fontSize: 14.5 }}>{dayLabel}</div>
          <div className="caption" style={{ fontSize: 11.5 }}>{parseKey(date).toLocaleDateString("fr-CA", { weekday: "long", day: "numeric", month: "long" })}</div>
        </button>
        <button className="icon-btn sm" style={{ background: "transparent" }} disabled={isToday} onClick={() => setDate(addDays(date, 1))} aria-label="Jour suivant"><Icon name="chev-r" size={18} /></button>
      </div>

      <div className="card" style={{ padding: 18, marginBottom: 10 }}>
        <div className="row gap-16">
          <Ring pct={kcal / Math.max(1, target.k)} size={124} stroke={12} color={left < -target.k * 0.08 ? "var(--warn)" : "var(--accent)"}>
            <span className="big-num" style={{ fontSize: 27 }}>{nf(Math.abs(left))}</span>
            <span className="caption" style={{ fontSize: 11.5 }}>{left >= 0 ? "kcal restantes" : "kcal de plus"}</span>
          </Ring>
          <div className="stack gap-12 flex1">
            {MACROS.map(([k, l, c]) => (
              <div key={k}>
                <div className="row between" style={{ marginBottom: 5 }}>
                  <span style={{ fontSize: 13, fontWeight: 600 }}>{l}</span>
                  <span className="caption num" style={{ fontSize: 12 }}><b style={{ color: "var(--t1)" }}>{r1(tot[k])}</b> / {target[k]} g</span>
                </div>
                <div className="bar"><div style={{ width: `${Math.min(100, tot[k] / Math.max(1, target[k]) * 100)}%`, background: c }} /></div>
              </div>
            ))}
            <div>
              <div className="row between" style={{ marginBottom: 5 }}>
                <span style={{ fontSize: 13, fontWeight: 600 }}>Légumes</span>
                <span className="caption num" style={{ fontSize: 12 }}><b style={{ color: "var(--t1)" }}>{nf(vegEaten, 1)}</b> / {VEG_GOAL} tasses</span>
              </div>
              <div className="bar"><div style={{ width: `${Math.min(100, vegEaten / VEG_GOAL * 100)}%`, background: "var(--good)" }} /></div>
            </div>
          </div>
        </div>
        <div className="divider" style={{ margin: "16px 0 12px" }} />
        <div className="row between caption num">
          <span>Mangé <b style={{ color: "var(--t1)" }}>{nf(kcal)}</b></span>
          <span>Plan <b style={{ color: "var(--t1)" }}>{nf(planned.k)}</b></span>
          <span>Cible <b style={{ color: "var(--t1)" }}>{nf(target.k)}</b></span>
        </div>
      </div>

      <Section title={`Repas du ${DAYS[wd].toLowerCase()}`}>
        <span className="caption num">{doneCount}/{SLOTS.length}</span>
        {doneCount < SLOTS.length && <button className="link" onClick={eatAll}>Tout cocher</button>}
      </Section>
      <div className="list">
        {SLOTS.map(s => {
          const code = plan.week[wd][s.k];
          const r = recipe(plan, s.k, code);
          const m = r ? macros(r.i) : null;
          const done = meals.some(x => x.plan === s.k);
          const openRow = swapOpen === s.k;
          return (
            <Fragment key={s.k}>
              <div className="list-row" style={{ alignItems: "center" }}>
                <button className={"check" + (done ? " on" : "")} onClick={() => toggle(s, r)} disabled={!r} aria-pressed={done} aria-label={`${s.n} mangé`}>
                  <Icon name="check" size={18} stroke={2.6} />
                </button>
                <button className="flex1" style={{ textAlign: "left", minWidth: 0 }} onClick={() => setSwapOpen(openRow ? null : s.k)} aria-expanded={openRow}>
                  <div className="label" style={{ fontSize: 10.5 }}>{s.n}</div>
                  <div className="ellipsis" style={{ fontWeight: 650, marginTop: 1, opacity: done ? 0.55 : 1 }}>{r ? r.n : "Aucun"}</div>
                  {r && <div className="caption mp-items">{Object.keys(r.i).map(id => itemLine(id, r.i[id])).join(" · ")}</div>}
                </button>
                <div style={{ textAlign: "right", flexShrink: 0 }}>
                  <div className="num" style={{ fontWeight: 700 }}>{m ? nf(m.k) : "—"}</div>
                  <div className="caption num" style={{ fontSize: 11.5 }}>{m ? `${nf(m.p)} g P` : ""}</div>
                </div>
              </div>
              {openRow && (
                <div className="list-row" style={{ minHeight: 0, padding: "4px 16px 12px", display: "block" }}>
                  <div className="caption" style={{ marginBottom: 8 }}>Changer pour {DAYS[wd].toLowerCase()} (la liste d'épicerie suit)</div>
                  <div className="row gap-6" style={{ flexWrap: "wrap" }}>
                    {Object.keys(REC[s.k]).map(c => {
                      const rr = recipe(plan, s.k, c);
                      return (
                        <button key={c} className={"chip sm" + (c === code ? " on" : "")} onClick={() => swap(s, c)}>
                          {rr.n} <span className="num" style={{ opacity: 0.6 }}>{nf(macros(rr.i).k)}</span>
                        </button>
                      );
                    })}
                    <button className={"chip sm" + (!code ? " on" : "")} onClick={() => swap(s, "")}>Aucun</button>
                  </div>
                </div>
              )}
            </Fragment>
          );
        })}
      </div>

      <Section title="Extras"><button className="link" onClick={() => open("meal", { date })}>+ Ajouter</button></Section>
      {extras.length === 0 ? (
        <div className="caption" style={{ padding: "0 4px" }}>Un repas hors plan, un resto ? Ajoute-le ici pour garder les totaux justes.</div>
      ) : (
        <div className="list">
          {extras.map(m => (
            <div key={m.id} className="list-row">
              <div className="flex1">
                <div className="ellipsis" style={{ fontWeight: 650 }}>{m.meal}</div>
                <div className="caption num" style={{ fontSize: 12, marginTop: 2 }}>{m.p} g P · {m.c} g G · {m.f} g L</div>
              </div>
              <span className="num" style={{ fontWeight: 700 }}>{kcalOf(m)}</span>
              <button className="icon-btn sm ghost" aria-label="Retirer" onClick={() => undoable("Repas retiré", p => ({ ...p, macros: { ...p.macros, [date]: (p.macros[date] || []).filter(x => x.id !== m.id) } }))}><Icon name="x" size={16} /></button>
            </div>
          ))}
        </div>
      )}

      <div className="card" style={{ padding: 16, marginTop: 14 }}>
        <div className="row between" style={{ marginBottom: 12 }}>
          <div className="row gap-8">
            <span style={{ color: "var(--water)" }}><Icon name="drop" size={20} /></span>
            <span style={{ fontWeight: 650 }}>Eau</span>
            <span className="caption num">{water} / {goal} verres</span>
          </div>
          <div className="row gap-6">
            <button className="icon-btn sm" onClick={() => setWater(water - 1)} aria-label="Retirer un verre"><Icon name="minus" size={15} /></button>
            <button className="icon-btn sm" style={{ background: "var(--water)", color: "#fff" }} onClick={() => setWater(water + 1)} aria-label="Ajouter un verre"><Icon name="plus" size={15} stroke={2.4} /></button>
          </div>
        </div>
        <div className="row" style={{ gap: 5 }}>
          {Array.from({ length: Math.max(goal, water) }).map((_, i) => (
            <button key={i} onClick={() => setWater(i + 1 === water ? i : i + 1)} aria-label={`${i + 1} verres`}
              style={{ flex: 1, height: 30, borderRadius: 8, background: i < water ? "var(--water)" : "var(--card-3)", opacity: i < water && i >= goal ? 0.6 : 1, transition: "background 0.25s" }} />
          ))}
        </div>
        <div className="caption" style={{ marginTop: 10 }}>Avec la créatine et 3 000+ kcal, vise 10–12 verres par jour.</div>
      </div>

      {todo.length > 0 && (
        <>
          <Section title="Ce soir"><button className="link" onClick={() => setSub("prep")}>Prep</button></Section>
          <div className="list">
            {todo.map((t, i) => (
              <div key={i} className="list-row" style={{ alignItems: "flex-start" }}>
                <span className="row-icon"><Icon name={t.icon} size={17} /></span>
                <div className="flex1">
                  <div style={{ fontWeight: 650 }}>{t.t}</div>
                  <div className="caption" style={{ marginTop: 2, lineHeight: 1.45 }}>{t.s}</div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </>
  );
}

// ================= Semaine =================
function WeekTab({ plan, editWeek, target, toU }) {
  const { store } = useApp();
  const tWd = weekdayIndex(todayKey());
  const [openDay, setOpenDay] = useState(tWd);
  const ds = DAYS.map((_, d) => dayMacros(plan, d));
  const av = ds.reduce(addM, { k: 0, p: 0, c: 0, f: 0 });
  const k = av.k / 7, p = av.p / 7;
  const mx = Math.max(target.k * 1.12, ...ds.map(m => m.k)) * 1.08;
  const pc = v => (v / mx) * 100;
  const cls = m => (m.k < target.k * 0.95 ? "lo" : m.k > target.k * 1.05 ? "hi" : "");

  // ETA from the measured rate when it is positive, otherwise the target rate
  const unit = store.settings.unit;
  const W = useMemo(() => [...store.weights].sort((a, b) => a.date.localeCompare(b.date)), [store.weights]);
  const lbF = unit === "kg" ? LB_PER_KG : 1;
  const curLb = W.length ? avg7(W) * lbF : plan.startLb;
  const goalLb = num(store.settings.weightGoal) * lbF || plan.goalLb;
  const rm = weightRate(W);
  const rateLb = rm != null && rm * lbF > 0.05 ? rm * lbF : plan.rateLb;
  const leftLb = goalLb - curLb;
  const weeks = leftLb > 0 ? Math.ceil(leftLb / rateLb) : 0;
  const eta = weeks ? new Date(Date.now() + weeks * 7 * 864e5).toLocaleDateString("fr-CA", { month: "long", year: "numeric" }) : null;

  const tips = [];
  if (k < target.k * 0.97) tips.push(`Ta semaine est à ${nf(target.k - k)} kcal/jour sous ta cible. « Optimiser » choisit les variantes qui la comblent.`);
  if (k > target.k * 1.05) tips.push(`Ta semaine dépasse ta cible de ${nf(k - target.k)} kcal/jour : ça accélère le gain de gras plus que de muscle.`);
  if (p < target.p * 0.95) tips.push(`Protéines : ${nf(p)} g/jour pour ${target.p} g visés. Les collations Œufs ou Jerky et le bol Protéinée en ajoutent.`);
  const vs = DAYS.map((_, d) => dayVeg(plan, d));
  const vAvg = vs.reduce((a, b) => a + b, 0) / 7;
  if (vAvg < VEG_GOAL) tips.push(`Légumes : ${nf(vAvg, 1)} tasse/jour en moyenne. Vise ${VEG_GOAL}+ : fibres, digestion et micronutriments, surtout avec 3 000+ kcal.`);
  const lows = ds.map((m, d) => (m.k < target.k * 0.95 ? DAYS[d].toLowerCase() : null)).filter(Boolean);
  if (lows.length && lows.length < 7) tips.push(`Jours sous la cible : ${lows.join(", ")}.`);

  const setSlot = (d, s, v) => editWeek(`${DAYS[d]} modifié`, pl => pl.week.map((w, i) => (i === d ? { ...w, [s]: v } : w)));

  return (
    <>
      <div className="card hero" style={{ padding: 18, marginBottom: 10 }}>
        <div className="grid-3" style={{ gap: 8 }}>
          <div><div className="big-num" style={{ fontSize: 26 }}>{nf(k)}</div><div className="caption">kcal / jour</div></div>
          <div><div className="big-num" style={{ fontSize: 26 }}>{nf(p)} g</div><div className="caption">protéines / jour</div></div>
          <div><div className="big-num" style={{ fontSize: 26 }}>{weeks ? `~${weeks} sem.` : "Atteint"}</div><div className="caption">{eta ? `vers ${eta}` : "objectif"}</div></div>
        </div>
        <div className="mp-plot" style={{ marginTop: 18 }}>
          <div className="mp-tgt" style={{ bottom: `${pc(target.k)}%` }} />
          {ds.map((m, d) => (
            <button key={d} className="mp-bar" onClick={() => setOpenDay(d)} aria-label={`${DAYS[d]} : ${nf(m.k)} kcal`}>
              <em style={{ bottom: `calc(${pc(m.k)}% + 4px)` }}>{nf(m.k / 1000, 1)}k</em>
              <b className={cls(m) + (d === openDay ? " sel" : "")} style={{ height: `${pc(m.k)}%` }} />
            </button>
          ))}
        </div>
        <div className="mp-days">{DAYS.map((d, i) => <span key={d} style={i === tWd ? { color: "var(--t1)" } : undefined}>{d.slice(0, 3)}</span>)}</div>
        <div className="caption" style={{ marginTop: 10 }}>Pointillé : ta cible de {nf(target.k)} kcal. Jaune : jour sous la cible de plus de 5 %.</div>
      </div>

      <div className="hscroll" style={{ margin: "12px calc(var(--gutter) * -1) 4px" }}>
        <button className="btn primary sm" onClick={() => editWeek("Semaine optimisée pour tes cibles", () => optimizeWeek(plan, target))}><Icon name="sparkle" size={15} /> Optimiser</button>
        <button className="btn sm" onClick={() => editWeek("Semaine variée", pl => pl.week.map(w => { const o = { shake: w.shake }; SLOTS.forEach(s => { if (s.k !== "shake") { const c = Object.keys(REC[s.k]); o[s.k] = c[Math.floor(Math.random() * c.length)]; } }); return o; }))}><Icon name="swap" size={15} /> Varier</button>
        <button className="btn sm" onClick={() => editWeek(`${DAYS[tWd]} copié partout`, pl => pl.week.map(() => ({ ...pl.week[tWd] })))}><Icon name="copy" size={15} /> Copier {DAYS[tWd].toLowerCase()}</button>
        <button className="btn sm" onClick={() => editWeek("Plan de base remis", () => defaultWeek())}><Icon name="history" size={15} /> Plan de base</button>
      </div>

      {tips.length > 0 && (
        <div className="card" style={{ padding: 14, marginTop: 10 }}>
          {tips.map((t, i) => (
            <div key={i} className="row gap-10" style={{ alignItems: "flex-start", marginTop: i ? 10 : 0 }}>
              <span style={{ color: "var(--accent-ink)", marginTop: 1 }}><Icon name="info" size={16} /></span>
              <span className="caption" style={{ lineHeight: 1.5, color: "var(--t1)" }}>{t}</span>
            </div>
          ))}
        </div>
      )}

      <div className="stack gap-8" style={{ marginTop: 14 }}>
        {DAYS.map((dn, d) => {
          const m = ds[d];
          const df = m.k - target.k;
          const pill = Math.abs(df) <= target.k * 0.05 ? "good" : df < 0 ? "warn" : "";
          const isOpen = openDay === d;
          return (
            <div key={d} className="card" style={{ padding: 0, overflow: "hidden" }}>
              <button className="row gap-10" style={{ width: "100%", padding: "14px 16px", textAlign: "left" }} onClick={() => setOpenDay(isOpen ? -1 : d)} aria-expanded={isOpen}>
                <div className="flex1">
                  <div className="row gap-8"><span className="h-card">{dn}</span>{d === tWd && <span className="pill accent">Aujourd'hui</span>}</div>
                  {!isOpen && <div className="caption ellipsis" style={{ marginTop: 2 }}>{SLOTS.map(s => recipe(plan, s.k, plan.week[d][s.k])).filter(Boolean).slice(1).map(r => r.n).join(" · ")}</div>}
                </div>
                <span className={"pill " + pill} style={pill === "" ? { background: "rgba(255,138,101,0.16)", color: "var(--fat)" } : undefined}>{nf(m.k)} kcal</span>
                <Icon name={isOpen ? "chev-u" : "chev-d"} size={16} style={{ color: "var(--t3)" }} />
              </button>
              {isOpen && (
                <div style={{ padding: "0 16px 16px" }}>
                  {SLOTS.map(s => (
                    <label key={s.k} className="mp-sel">
                      <span>{s.n}</span>
                      <select className="field" value={plan.week[d][s.k] || ""} onChange={e => setSlot(d, s.k, e.target.value)}>
                        <option value="">Aucun</option>
                        {Object.keys(REC[s.k]).map(c => { const r = recipe(plan, s.k, c); return <option key={c} value={c}>{r.n} · {nf(macros(r.i).k)} kcal</option>; })}
                      </select>
                    </label>
                  ))}
                  <div className="mp-mm">
                    {MACROS.map(([key, l, c]) => (
                      <Fragment key={key}>
                        <span>{l}</span>
                        <div className="bar"><div style={{ width: `${Math.min(100, m[key] / Math.max(1, target[key]) * 100)}%`, background: c }} /></div>
                        <b className="num">{nf(m[key])} / {target[key]} g</b>
                      </Fragment>
                    ))}
                    <span>Légumes</span>
                    <div className="bar"><div style={{ width: `${Math.min(100, vs[d] / VEG_GOAL * 100)}%`, background: "var(--good)" }} /></div>
                    <b className="num">{nf(vs[d], 1)} / {VEG_GOAL} t.</b>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </>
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
      if (how === "copied") flash("Liste copiée — colle-la dans tes notes", { icon: "copy" });
      setFallback(null);
    } catch (e) {
      if (e && e.name === "AbortError") return;
      setFallback(txt);
    }
  };
  return (
    <>
      <Seg value={plan.wk} onChange={v => setPlan(pl => ({ ...pl, wk: v }))} options={[[1, "1 semaine"], [2, "2 semaines"]]} />
      <div className="row gap-8" style={{ margin: "12px 0", flexWrap: "wrap" }}>
        <button className={"chip" + (plan.hide ? " on" : "")} onClick={() => setPlan(pl => ({ ...pl, hide: !pl.hide }))}>{plan.hide ? "Stock masqué" : "Masquer le stock"}</button>
        {done > 0 && <button className="chip" onClick={() => setPlan(pl => ({ ...pl, chk: {} }))}>Tout décocher</button>}
        <button className="btn primary sm" style={{ marginLeft: "auto" }} onClick={share}><Icon name="share" size={15} /> Partager</button>
      </div>
      {fallback && (
        <textarea className="field" readOnly value={fallback} onFocus={e => e.target.select()} style={{ height: 200, padding: 12, fontSize: 13, lineHeight: 1.4, marginBottom: 12 }} aria-label="Liste à copier" />
      )}
      <div className="card" style={{ padding: 14, marginBottom: 6 }}>
        <div className="row between" style={{ marginBottom: 8 }}>
          <span style={{ fontWeight: 650 }}>{done === all.length && all.length ? "Panier complet" : "Dans le panier"}</span>
          <span className="caption num">{done} / {all.length}</span>
        </div>
        <div className="bar"><div style={{ width: `${all.length ? (done / all.length) * 100 : 0}%`, background: "var(--good)" }} /></div>
        <div className="caption" style={{ marginTop: 10, lineHeight: 1.45 }}>Calculée à partir de ta semaine. Change un repas et la liste se met à jour. « Stock » = ce que tu as d'habitude au garde-manger.</div>
      </div>
      {aisles.length === 0 && <div className="card"><Empty icon="list" title="Liste vide">Ajoute des repas à ta semaine.</Empty></div>}
      {aisles.map(a => (
        <Fragment key={a.a}>
          <Section title={a.name} style={{ margin: "20px 2px 10px" }} />
          <div className="list">
            {a.items.map(i => {
              const on = !!plan.chk[i.id];
              return (
                <button key={i.id} className="list-row tap" style={{ textAlign: "left" }} onClick={() => toggle(i.id)} aria-pressed={on}>
                  <span className={"mp-box" + (on ? " on" : "")}><Icon name="check" size={14} stroke={3} /></span>
                  <div className="flex1" style={{ opacity: on ? 0.45 : 1 }}>
                    <div style={{ fontWeight: 600, textDecoration: on ? "line-through" : "none" }}>
                      {i.name}{i.stock && <span className="pill" style={{ marginLeft: 6, height: 18, fontSize: 10 }}>stock</span>}
                    </div>
                    {i.note && <div className="caption" style={{ fontSize: 12, marginTop: 1 }}>{i.note}</div>}
                  </div>
                  <span className="num" style={{ fontWeight: 650, textAlign: "right", opacity: on ? 0.45 : 1, maxWidth: "45%" }}>{i.qty}</span>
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
  const Steps = ({ children }) => <ol className="mp-steps">{children}</ol>;
  const KV = ({ rows }) => <div className="mp-kv">{rows.map((r, i) => <div key={i}><span>{r[0]}</span><b>{r[1]}</b></div>)}</div>;
  const salmonLate = plan.week[2].diner === "C";
  return (
    <>
      <div className="caption" style={{ margin: "0 2px 12px", lineHeight: 1.5 }}>Deux sessions : dimanche et mercredi soir. Le poulet cuit se garde 3 à 4 jours au frigo, d'où la deuxième.</div>

      <div className="card pad" style={{ marginBottom: 10 }}>
        <div className="row between"><span className="h-card">Dimanche</span><span className="pill accent">~90 min</span></div>
        <Steps>
          {pp.sauceN > 0 && (
            <li><b>Sauce à la viande</b> : {nf(pp.sauceN, 1)} portion{pp.sauceN > 1 ? "s" : ""} cette semaine, donc {pp.sauceR} recette{pp.sauceR > 1 ? "s" : ""} de 5 ({nf(pp.sauceR * 600)} g de bœuf). En la réchauffant, brasse une poignée d'épinards dans chaque portion.
              {pp.freeze.length > 0 && ` Congèle celles de ${pp.freeze.join(", ")}.`}
              {pp.sauceR * 5 - pp.sauceN > 0 && ` ${nf(pp.sauceR * 5 - pp.sauceN, 1)} portion${pp.sauceR * 5 - pp.sauceN > 1 ? "s" : ""} en surplus pour la semaine suivante.`}
            </li>
          )}
          {pp.batchA.count > 0 && <li><b>Dîners lundi à mercredi</b> : {pp.batchA.count} contenant{pp.batchA.count > 1 ? "s" : ""}. Rôtis patates, carottes et brocoli sur la même plaque (425 °F, 25–30 min) pendant que le poulet cuit.<KV rows={pp.batchA.items.map(i => [i.name, i.qty])} /></li>}
          {pp.eggs > 0 && <li><b>Œufs durs</b> : fais-en cuire {pp.eggs}, garde-les dans leur coquille.</li>}
          <li><b>Sachets du bol</b>, étiquetés par jour :<KV rows={pp.bolSachets.length ? pp.bolSachets.map(s => [s.day, s.text]) : [["Aucun", ""]]} /></li>
          <li><b>Sachets de collation</b> :<KV rows={pp.collSachets.length ? pp.collSachets.map(s => [s.day, s.text]) : [["Aucun", ""]]} /></li>
        </Steps>
      </div>

      <div className="card pad" style={{ marginBottom: 10 }}>
        <div className="row between"><span className="h-card">Mercredi soir</span><span className="pill accent">~30 min</span></div>
        <Steps>
          {pp.batchB.count > 0 ? <li><b>Dîners jeudi et vendredi</b> : {pp.batchB.count} contenant{pp.batchB.count > 1 ? "s" : ""}. Légumes au four ou à la vapeur, poivrons crus en lanières.<KV rows={pp.batchB.items.map(i => [i.name, i.qty])} /></li> : <li>Rien à préparer.</li>}
          {pp.thursdaySauce && <li>Sors la portion de sauce de jeudi du congélateur et mets-la au frigo.</li>}
        </Steps>
      </div>

      <div className="card pad" style={{ marginBottom: 10 }}>
        <div className="row between"><span className="h-card">Le jour même</span><span className="pill">15–20 min</span></div>
        <KV rows={pp.sameDay.length ? pp.sameDay.map(s => [s, ""]) : [["Rien", ""]]} />
        <div className="h-card" style={{ marginTop: 18 }}>Chaque soir · 2 min</div>
        <Steps>
          <li>Bol du lendemain dans un pot Mason, le sachet granola-noix à côté pour qu'il reste croquant.</li>
          <li>Sac lunch : bol, dîner, collation, et un ice pack s'il n'y a pas de frigo au bureau.</li>
        </Steps>
      </div>

      <div className="card pad">
        <div className="h-card">Conservation</div>
        <Steps>
          <li>Poulet et riz cuits : 3–4 jours au frigo. Refroidis le riz vite (étalé sur une plaque) avant de le mettre au frigo.</li>
          <li>Sauce à la viande : 4 jours au frigo, 3 mois au congélateur.</li>
          <li>Légumes rôtis : 4 jours au frigo. Le brocoli surgelé passe directement au four, pas besoin de le dégeler.</li>
          {salmonLate && <li><b>Saumon prévu mercredi</b> : cuit, il se garde 2–3 jours. Cuis-le lundi soir, ou congèle cette portion dimanche.</li>}
          <li>Réchauffe jusqu'à ce que ce soit bien chaud au centre (74 °C).</li>
        </Steps>
      </div>
    </>
  );
}

// ================= Recettes =================
function QtyInput({ value, step, onCommit, label }) {
  const [v, setV] = useState(String(value));
  useEffect(() => { setV(String(value)); }, [value]);
  const commit = () => { const n = parseFloat(String(v).replace(",", ".")); if (isFinite(n) && n >= 0) onCommit(n); else setV(String(value)); };
  return <NumInput className="field center" style={{ height: 40, width: 86, fontSize: 15 }} value={v} onChange={setV} onBlur={commit} onKeyDown={e => e.key === "Enter" && e.target.blur()} aria-label={label} step={step} />;
}

function RecipesTab({ plan, setPlan }) {
  const uses = {};
  plan.week.forEach(w => SLOTS.forEach(s => { if (w[s.k]) uses[s.k + w[s.k]] = (uses[s.k + w[s.k]] || 0) + 1; }));
  const setQty = (s, c, id, n) => setPlan(pl => {
    const rec = { ...pl.rec, [s]: { ...(pl.rec[s] || {}), [c]: { ...((pl.rec[s] || {})[c] || {}) } } };
    if (n === REC[s][c][1][id]) delete rec[s][c][id]; else rec[s][c][id] = n;
    return { ...pl, rec };
  });
  const reset = (s, c) => setPlan(pl => { const rec = { ...pl.rec, [s]: { ...(pl.rec[s] || {}) } }; delete rec[s][c]; return { ...pl, rec }; });
  return (
    <>
      <div className="caption" style={{ margin: "0 2px 4px", lineHeight: 1.5 }}>Ajuste les quantités à tes vrais produits : la semaine, l'épicerie et le prep se recalculent. Valeurs nutritives estimées.</div>
      {SLOTS.map(s => (
        <Fragment key={s.k}>
          <Section title={s.n} style={{ margin: "22px 2px 10px" }} />
          <div className="stack gap-8">
            {Object.keys(REC[s.k]).map(c => {
              const r = recipe(plan, s.k, c), m = macros(r.i);
              const ov = plan.rec[s.k] && plan.rec[s.k][c] && Object.keys(plan.rec[s.k][c]).length;
              const n = uses[s.k + c] || 0;
              return (
                <div key={c} className="card" style={{ padding: 14 }}>
                  <div className="row between gap-8" style={{ marginBottom: 6 }}>
                    <div className="flex1">
                      <div className="h-card">{r.n}</div>
                      <div className="caption num" style={{ marginTop: 2 }}>{nf(m.k)} kcal · {nf(m.p)} g P · {nf(m.c)} g G · {nf(m.f)} g L</div>
                    </div>
                    <span className={"pill" + (n ? " accent" : "")}>{n ? `${n}× / sem.` : "pas prévu"}</span>
                  </div>
                  {Object.keys(r.i).map(id => {
                    const g = ING[id];
                    return (
                      <div key={id} className="row gap-8" style={{ padding: "5px 0" }}>
                        <span className="flex1" style={{ fontSize: 14.5 }}>{g.n}</span>
                        <QtyInput value={r.i[id]} step={g.step} label={g.n} onCommit={v => setQty(s.k, c, id, v)} />
                        <span className="caption" style={{ width: 64 }}>{g.u}</span>
                      </div>
                    );
                  })}
                  {ov ? <button className="btn sm ghost" style={{ marginTop: 6, paddingLeft: 0 }} onClick={() => reset(s.k, c)}><Icon name="history" size={14} /> Valeurs d'origine</button> : null}
                </div>
              );
            })}
          </div>
        </Fragment>
      ))}
    </>
  );
}

// ================= Suivi bulk =================
function BulkTab({ plan, setPlan, editWeek, target, toU }) {
  const { store, setStore, open, ask, flash } = useApp();
  const S = store.settings;
  const unit = S.unit;
  const lbF = unit === "kg" ? LB_PER_KG : 1;
  const W = useMemo(() => [...store.weights].sort((a, b) => a.date.localeCompare(b.date)), [store.weights]);
  const tk = todayKey();
  const cur = W.length ? avg7(W) : null;
  const rate = weightRate(W);
  const rateLb = rate != null ? rate * lbF : null;
  const startU = toU(plan.startLb);
  const goalU = num(S.weightGoal) || toU(plan.goalLb);
  const curU = cur != null ? cur : startU;
  const prog = goalU !== startU ? Math.max(0, Math.min(1, (curU - startU) / (goalU - startU))) : 0;
  const since = plan.startDate ? daysBetween(plan.startDate, tk) : 0;
  const ad = adherence(store, plan, 7);
  const ds = DAYS.map((_, d) => dayMacros(plan, d));
  const avgK = ds.reduce((a, m) => a + m.k, 0) / 7;
  const avgP = ds.reduce((a, m) => a + m.p, 0) / 7;
  const gPerLb = avgP / Math.max(1, curU * lbF);
  const allShakePlus = plan.week.every(w => w.shake === "B");
  const anyShakePlus = plan.week.some(w => w.shake === "B");
  const leftLb = (goalU - curU) * lbF;
  const useRate = rateLb != null && rateLb > 0.05 ? rateLb : plan.rateLb;
  const weeks = leftLb > 0 ? Math.ceil(leftLb / useRate) : 0;

  // ---- Coach ----
  let reco;
  const btn = (label, fn) => <button className="btn primary sm" style={{ marginTop: 12 }} onClick={fn}>{label}</button>;
  if (!W.length) reco = { t: "Pèse-toi pour démarrer", s: "3 à 4 pesées par semaine, le matin à jeun, après la toilette. Seule la tendance compte." };
  else if (rate == null) reco = { t: "Encore quelques pesées", s: "Il faut au moins 4 pesées étalées sur 7 jours ou plus pour mesurer ton rythme." };
  else if (since < 14) reco = { t: `${rate >= 0 ? "+" : ""}${nf(rate, 2)} ${unit}/sem. pour l'instant`, s: `Plan commencé il y a ${since} jour${since > 1 ? "s" : ""}. Attends 2 semaines complètes avant d'ajuster : au début, c'est surtout de l'eau et du glycogène (la créatine en ajoute aussi).` };
  else if (rateLb < 0.25) {
    if (ad.loggedDays >= 4 && ad.pct < 0.85) reco = { t: "Mange tout le plan d'abord", s: `Tu as coché ${nf(ad.pct * 100)} % des repas prévus cette semaine. Avant d'ajouter des calories, vise 90 % et plus pendant 2 semaines.` };
    else if (!allShakePlus) reco = { t: "Sous +0,25 lb/semaine : ajoute 200 kcal", s: "Le plus simple, c'est le Shake+ (250 ml de lait et une c. à soupe de beurre d'arachide de plus). Rien à cuisiner.", action: btn("Passer au Shake+ toute la semaine", () => editWeek("Shake+ toute la semaine", pl => pl.week.map(w => ({ ...w, shake: "B" })))) };
    else reco = { t: "Toujours sous +0,25 lb/semaine", s: "Le Shake+ est déjà partout. Monte ta cible de 200 kcal (50 g de glucides), puis « Optimiser » dans Semaine.", action: btn("Cible +200 kcal", () => { setStore(p => ({ ...p, macroTargets: { ...p.macroTargets, c: p.macroTargets.c + 50 } })); flash("Cible +200 kcal", { icon: "check" }); }) };
  } else if (rateLb > 1 && since >= 28) {
    reco = anyShakePlus
      ? { t: "Plus de 1 lb/semaine : enlève 200 kcal", s: "Au-delà, c'est surtout du gras. Reviens au shake de base.", action: btn("Shake de base toute la semaine", () => editWeek("Shake de base partout", pl => pl.week.map(w => ({ ...w, shake: "A" })))) }
      : { t: "Plus de 1 lb/semaine : enlève 200 kcal", s: "Par exemple la granola du bol et 10 g de noix à la collation (ajuste-les dans Recettes)." };
  } else if (rateLb > 1) reco = { t: `+${nf(rateLb, 2)} lb/sem.`, s: "Rapide, mais normal le premier mois. On réévalue après 4 semaines." };
  else reco = { t: "Dans la cible. Ne change rien.", s: `+${nf(rateLb, 2)} lb/semaine : le bon rythme pour prendre surtout du muscle.` };

  const bars = ad.days.map(x => ({ label: DAYS[weekdayIndex(x.d)][0], value: x.k, top: x.k ? nf(x.k / 1000, 1) : "" }));

  return (
    <>
      <div className="card hero" style={{ padding: 18, marginBottom: 10 }}>
        <div className="row between" style={{ alignItems: "flex-start" }}>
          <div>
            <div className="label">{cur != null ? "Moyenne 7 jours" : "Départ"}</div>
            <div className="row" style={{ alignItems: "baseline", gap: 6, marginTop: 6 }}>
              <span className="big-num" style={{ fontSize: 44 }}>{nf(curU, 1)}</span>
              <span className="caption" style={{ fontWeight: 600, fontSize: 15 }}>{unit}</span>
            </div>
          </div>
          {rateLb != null && <span className={"pill " + (rateLb >= 0.25 && rateLb <= 1 ? "good" : "warn")}><Icon name={rate < 0 ? "down" : "up"} size={11} stroke={2.6} /> {rate >= 0 ? "+" : ""}{nf(rate, 2)} / sem.</span>}
        </div>
        <div className="bar" style={{ marginTop: 16, height: 8 }}><div style={{ width: `${prog * 100}%` }} /></div>
        <div className="row between caption num" style={{ marginTop: 6 }}>
          <span>{nf(startU, 1)}</span>
          <span>{weeks ? `~${weeks} sem. · ${new Date(Date.now() + weeks * 7 * 864e5).toLocaleDateString("fr-CA", { month: "short", year: "numeric" })}` : "Objectif atteint"}</span>
          <span>{nf(goalU, 1)} {unit}</span>
        </div>
        <button className="btn primary lg block" style={{ marginTop: 14 }} onClick={() => open("weight")}><Icon name="plus" size={18} stroke={2.2} /> Pesée du matin</button>
      </div>

      <div className="card" style={{ padding: 16, marginBottom: 10 }}>
        <div className="row gap-10" style={{ alignItems: "flex-start" }}>
          <span className="row-icon" style={{ background: "var(--accent-soft)", color: "var(--accent-ink)" }}><Icon name="sparkle" size={18} /></span>
          <div className="flex1">
            <div style={{ fontWeight: 650 }}>{reco.t}</div>
            <div className="caption" style={{ marginTop: 3, lineHeight: 1.5 }}>{reco.s}</div>
            {reco.action}
          </div>
        </div>
      </div>

      <div className="grid-3" style={{ marginBottom: 10 }}>
        <div className="card flat" style={{ padding: 14 }}>
          <div className="label">Suivi du plan</div>
          <div className="big-num" style={{ fontSize: 24, marginTop: 8 }}>{ad.loggedDays ? `${nf(ad.pct * 100)} %` : "—"}</div>
          <div className="caption" style={{ fontSize: 11.5, marginTop: 4 }}>repas cochés, 7 j</div>
        </div>
        <div className="card flat" style={{ padding: 14 }}>
          <div className="label">Protéines</div>
          <div className="big-num" style={{ fontSize: 24, marginTop: 8, color: gPerLb < 0.8 ? "var(--warn)" : undefined }}>{nf(gPerLb, 2)}</div>
          <div className="caption" style={{ fontSize: 11.5, marginTop: 4 }}>g par lb (vise 0,8–1)</div>
        </div>
        <div className="card flat" style={{ padding: 14 }}>
          <div className="label">Plan</div>
          <div className="big-num" style={{ fontSize: 24, marginTop: 8 }}>{nf(avgK / 1000, 2)}k</div>
          <div className="caption" style={{ fontSize: 11.5, marginTop: 4 }}>kcal / jour moy.</div>
        </div>
      </div>

      <Section title="Mangé, 7 derniers jours"><span className="caption num">{ad.avgKcal != null ? `moy. ${nf(ad.avgKcal)} kcal` : ""}</span></Section>
      <div className="card" style={{ padding: 16 }}>
        {ad.loggedDays ? <Bars data={bars} height={120} goal={target.k} highlightLast={false} /> : <Empty icon="fuel" title="Rien de coché encore">Coche tes repas dans « Aujourd'hui » : le coach compare ce que tu manges à ta prise de poids.</Empty>}
      </div>

      <Section title="Objectifs" />
      <div className="list">
        <div className="list-row">
          <span className="flex1" style={{ fontWeight: 600 }}>Poids de départ</span>
          <QtyInput value={Math.round(startU * 10) / 10} label="Poids de départ" onCommit={n => n > 0 && setPlan(pl => ({ ...pl, startLb: n * lbF }))} />
          <span className="caption" style={{ width: 34 }}>{unit}</span>
        </div>
        <div className="list-row">
          <span className="flex1" style={{ fontWeight: 600 }}>Objectif</span>
          <QtyInput value={Math.round(goalU * 10) / 10} label="Poids visé" onCommit={n => n > 0 && setStore(p => ({ ...p, settings: { ...p.settings, weightGoal: String(n) } }))} />
          <span className="caption" style={{ width: 34 }}>{unit}</span>
        </div>
        <div className="list-row">
          <span className="flex1" style={{ fontWeight: 600 }}>Rythme visé<div className="caption" style={{ fontWeight: 400 }}>{unit === "kg" ? "0,25–0,35 kg" : "0,5–0,75 lb"}/sem. = surtout du muscle</div></span>
          <QtyInput value={Math.round(toU(plan.rateLb) * 100) / 100} label="Rythme visé" onCommit={n => n > 0 && setPlan(pl => ({ ...pl, rateLb: n * lbF }))} />
          <span className="caption" style={{ width: 34 }}>{unit}/sem</span>
        </div>
        <div className="list-row">
          <div className="flex1">
            <div style={{ fontWeight: 600 }}>Cibles par jour</div>
            <div className="caption num">{nf(target.k)} kcal · {target.p} g P · {target.c} g G · {target.f} g L</div>
          </div>
          <button className="btn sm" onClick={() => open("targets")}>Modifier</button>
        </div>
        {(target.p !== BULK_TARGETS.p || target.c !== BULK_TARGETS.c || target.f !== BULK_TARGETS.f) && (
          <button className="list-row tap" style={{ textAlign: "left" }} onClick={() => { setStore(p => ({ ...p, macroTargets: { ...BULK_TARGETS } })); flash("Cibles du bulk appliquées", { icon: "check" }); }}>
            <span className="flex1 link">Remettre les cibles du bulk ({nf(kcalOf(BULK_TARGETS))} kcal)</span>
          </button>
        )}
      </div>

      <button className="btn ghost block" style={{ marginTop: 18, color: "var(--bad)" }} onClick={async () => {
        const ok = await ask({ title: "Réinitialiser le meal plan ?", message: "La semaine, les recettes modifiées et les cases de l'épicerie reviennent au plan de base. Tes pesées et repas cochés restent.", confirm: "Réinitialiser", danger: true, icon: "history" });
        if (ok) { setStore(p => ({ ...p, mealPlan: { ...freshPlan(), startDate: getPlan(p).startDate || todayKey(), tgtAsked: true } })); flash("Meal plan réinitialisé", { icon: "history" }); }
      }}>Réinitialiser le meal plan</button>
    </>
  );
}
