/* Hard Luck — flagged no-clear-run / soft-ride runners PWA. No dependencies. */
(() => {
  "use strict";

  const $ = (sel) => document.querySelector(sel);
  const els = {
    app: $("#app"),
    dateInput: $("#dateInput"),
    prevDate: $("#prevDate"),
    nextDate: $("#nextDate"),
    dateTabs: $("#dateTabs"),
    refresh: $("#refreshBtn"),
  };
  const state = { index: null, date: null, day: null, viewDay: null, filter: "all", loading: false };
  const BANK_KEY = "hardluck.bankOverrides.v1";
  let bankMem = {};
  const round2 = (v) => Math.round((Number(v) + Number.EPSILON) * 100) / 100;
  function loadBankOverrides() {
    try {
      const raw = localStorage.getItem(BANK_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch (_) { return { ...bankMem }; }
  }
  function saveBankOverrides(all) {
    bankMem = all;
    try { localStorage.setItem(BANK_KEY, JSON.stringify(all)); } catch (_) {}
  }
  function itemOutcome(r) {
    const pos = Number(r && r.result_pos || 0);
    const st = String(r && r.result_status || "").trim().toUpperCase();
    if (pos > 0) return "settled";
    if (!st) return "pending";
    if (["NR", "VOID", "NOBET", "ABANDONED"].includes(st)) return "void";
    return "settled";
  }
  function calcCustomDay(raw, amount) {
    const open = round2(amount);
    const unit = round2(open * 0.01);
    let staked = 0, returned = 0, profit = 0, pending = 0, settled = 0;
    let wins = 0, places = 0, losses = 0;
    const races = (raw.races || []).map((race) => ({
      ...race,
      flagged: (race.flagged || []).map((r) => {
        const q = { ...r };
        const out = itemOutcome(r);
        if (out === "void") return q;
        q.stake = unit;
        staked = round2(staked + unit);
        if (out === "pending") {
          q.pp_return = null;
          q.pnl = null;
          pending += 1;
          return q;
        }
        const pos = Number(r.result_pos || 0);
        const ret = round2(unit * (Number(r.pp_mult) || 0));
        const pnl = round2(ret - unit);
        q.pp_return = ret;
        q.pnl = pnl;
        returned = round2(returned + ret);
        profit = round2(profit + pnl);
        settled += 1;
        if (pos === 1) wins += 1;
        else if (pos === 2 || pos === 3) places += 1;
        else losses += 1;
        return q;
      }),
    }));
    const now = round2(open + profit);
    const bank = {
      ...(raw.bank || {}),
      open, now, pl: profit, stake: unit, staked, returned, pending,
      settled, wins, places, losses, custom: true,
    };
    return { ...raw, bank, races, _custom: true };
  }
  const rawDayCache = new Map();
  async function fetchDayRaw(d) {
    if (state.day && state.date === d && state.day.date === d) return state.day;
    if (rawDayCache.has(d)) return rawDayCache.get(d);
    try {
      const raw = await fetchJSON(`data/${d}.json`);
      rawDayCache.set(d, raw);
      return raw;
    } catch (_) { return null; }
  }
  async function buildLedgerView(rawSelected) {
    if (!rawSelected) return rawSelected;
    const selDate = rawSelected.date;
    const allOv = loadBankOverrides();
    const amountFor = (d) => {
      const rec = allOv[d];
      return rec && Number(rec.amount) > 0 ? Number(rec.amount) : null;
    };
    const ovDates = Object.keys(allOv).filter((d) => amountFor(d) !== null).sort();
    const baseOverallSel = round2(Number(rawSelected.bank && rawSelected.bank.now || 0) - Number(rawSelected.bank && rawSelected.bank.start_amt || 10));
    if (!ovDates.length || selDate < ovDates[0]) {
      const base = rawSelected._custom ? (() => { const { _custom, ...clean } = rawSelected; return clean; })() : rawSelected;
      return { ...base, _overall_profit: baseOverallSel };
    }
    const firstOv = ovDates[0];
    const dates = datesAsc().filter((d) => d >= firstOv && d <= selDate);
    let prevClose = null, deltaProfit = 0, viewSel = null;
    for (const d of dates) {
      const raw = d === selDate ? rawSelected : await fetchDayRaw(d);
      if (!raw) continue;
      const baseProfit = round2(Number(raw.bank && raw.bank.pl || 0));
      const own = amountFor(d);
      const open = own !== null ? own : (prevClose !== null ? prevClose : Number(raw.bank && raw.bank.open || 0));
      const dayView = calcCustomDay(raw, open);
      dayView._hasOverride = own !== null;
      if (own !== null) dayView.bank.custom = true;
      else if (prevClose !== null) { dayView.bank.custom = false; dayView.bank.rolled = true; }
      prevClose = round2(dayView.bank.now);
      deltaProfit = round2(deltaProfit + (Number(dayView.bank.pl) - baseProfit));
      if (d === selDate) viewSel = dayView;
    }
    if (!viewSel) return { ...rawSelected, _overall_profit: baseOverallSel };
    viewSel._overall_profit = round2(baseOverallSel + deltaProfit);
    return viewSel;
  }

  const esc = (v) =>
    String(v ?? "").replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[c]));

  function parseISO(iso) {
    const [y, m, d] = String(iso || "").split("-").map(Number);
    if (!y || !m || !d) return null;
    return new Date(Date.UTC(y, m - 1, d));
  }
  function longDate(iso) {
    const dt = parseISO(iso);
    if (!dt) return iso || "";
    return dt.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  }
  function shortDate(iso) {
    const dt = parseISO(iso);
    if (!dt) return iso || "";
    return dt.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  }
  function tabDate(iso) {
    const dt = parseISO(iso);
    if (!dt) return iso || "";
    return dt.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
  }
  function todayISO() {
    const d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function ordinal(n) {
    n = Number(n);
    if (!n) return "";
    if (n % 100 >= 11 && n % 100 <= 13) return n + "th";
    return n + ({ 1: "st", 2: "nd", 3: "rd" }[n % 10] || "th");
  }
  function fmtScore(n) {
    const v = Number(n) || 0;
    if (v === 0) return "0";
    return (v > 0 ? "+" : "−") + Math.abs(v).toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
  }
  function money(v) {
    const n = Number(v) || 0;
    return (n < 0 ? "−" : "") + "£" + Math.abs(n).toFixed(2);
  }
  function resultBadge(r) {
    const pos = r && r.result_pos != null ? Number(r.result_pos) : NaN;
    if (Number.isFinite(pos) && pos > 0) {
      const cls = pos === 1 ? "r1" : pos === 2 ? "r2" : pos === 3 ? "r3" : "rx";
      return `<span class="resbox ${cls}" title="Finishing position">${esc(ordinal(pos))}</span>`;
    }
    const st = ((r && r.result_status) || "").trim();
    if (st) {
      const cls = st === "NR" ? "st nr" : "st";
      return `<span class="resbox ${cls}" title="${st === "NR" ? "Non-runner" : "Result status"}">${esc(st)}</span>`;
    }
    return `<span class="resbox pending" title="Result not in yet">–</span>`;
  }

  async function fetchJSON(path) {
    const bust = path + (path.includes("?") ? "&" : "?") + "t=" + Date.now();
    const res = await fetch(bust, { cache: "no-store" });
    if (!res.ok) throw new Error("HTTP " + res.status);
    return res.json();
  }
  async function loadIndex(force) {
    if (state.index && !force) return state.index;
    state.index = await fetchJSON("data/index.json");
    return state.index;
  }
  const datesAsc = () => [...((state.index && state.index.dates) || [])].sort();
  const datesDesc = () => datesAsc().reverse();
  function defaultDate() {
    const dates = datesAsc();
    const today = todayISO();
    if (dates.includes(today)) return today;
    return (state.index && state.index.latest) || dates[dates.length - 1] || today;
  }
  function toast(msg) {
    const old = document.querySelector(".toast");
    if (old) old.remove();
    const t = document.createElement("div");
    t.className = "toast";
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 2600);
  }

  function flagLabel(kind) {
    return kind === "hard_luck" ? "Hard luck" : kind === "soft_ride" ? "Soft ride" : "Start trouble";
  }
  function flagPill(f) {
    return `<span class="flag-pill ${esc(f.kind)}">${esc(flagLabel(f.kind))}: ${esc(f.label)} <b>${fmtScore(f.points)}</b></span>`;
  }

  function videoBox(v) {
    if (!v) return `<div class="video-pending">Video review pending — comment-based flag only</div>`;
    const trend = (v.late_trend || "").replace(/_/g, " ");
    const trouble = (v.trouble || "").replace(/_/g, " ");
    const bits = [trend, trouble].filter(Boolean).map(esc).join(" · ");
    return `<div class="video-box">
      <div class="v-head">
        <span class="v-badge">Video reviewed</span>
        <span class="v-trend">${bits}</span>
        <span class="v-conf">${esc(v.confidence || "")}${v.confidence ? " confidence" : ""}</span>
      </div>
      ${v.notes ? `<p class="v-notes">${esc(v.notes)}</p>` : ""}
    </div>`;
  }

  function ppDetail(r) {
    const pos = r && r.result_pos != null ? Number(r.result_pos) : NaN;
    const mult = r && r.pp_mult != null ? Number(r.pp_mult) : null;
    const bits = [];
    if (Number.isFinite(pos) && pos > 0) bits.push(ordinal(pos));
    if (mult != null) bits.push(mult.toFixed(2).replace(/0+$/, "").replace(/\.$/, "") + "× stake");
    return bits.join(" · ");
  }

  function renderRunnerCard(r) {
    const oddsVal = r.odds_used || r.forecast_price || "";
    const odds = oddsVal
      ? `<span class="odds" title="${esc((r.odds_source || "Card") + " odds")}">${esc(oddsVal)}</span>`
      : "";
    const stake = r.stake != null
      ? `<span class="stake" title="Stake = 1% of the day's opening bank · single Position Payout stake">${money(r.stake)}</span>`
      : "";
    const pp = ppDetail(r);
    const pnl = r.pnl != null
      ? `<span class="pnl ${r.pnl > 0 ? "up" : r.pnl < 0 ? "dn" : ""}" title="${esc(pp ? "Position Payout · " + pp + " · profit/loss" : "Settled profit/loss")}">${r.pnl > 0 ? "+" : ""}${money(r.pnl)}</span>`
      : "";
    const ret = r.pp_return != null && r.pp_return > 0
      ? `<span class="ret ${r.pp_return > (r.stake || 0) ? "up" : ""}" title="${esc("Position Payout paid" + (pp ? " · " + pp : ""))}">↩ ${money(r.pp_return)}</span>`
      : "";
    const flags = (r.flags || []).map(flagPill).join("");
    const metaBits = [];
    if (r.trainer) metaBits.push(`Trainer ${esc(r.trainer)}`);
    if (r.jockey) metaBits.push(`Jockey ${esc(r.jockey)}`);
    if (r.weight) metaBits.push(`${esc(r.weight)}`);
    if (r.or != null) metaBits.push(`OR ${esc(r.or)}`);
    if (r.tier) metaBits.push(`<span class="tier">${esc(r.tier)} ${fmtScore(r.score)}</span>`);
    else if (r.score) metaBits.push(`Score ${fmtScore(r.score)}`);
    const pr = r.prev_run || {};
    let last = "";
    if (pr.date || pr.comment) {
      const bits = [];
      if (pr.position) {
        let b = `${ordinal(pr.position)}${pr.field_size ? " of " + esc(pr.field_size) : ""}`;
        if (pr.beaten) b += `, beaten ${esc(pr.beaten)}`;
        if (pr.sp) b += ` · SP ${esc(pr.sp)}`;
        bits.push(esc(b));
      }
      if (pr.course) bits.push(`${esc(pr.course)}${pr.distance ? " " + esc(pr.distance) : ""}`);
      if (pr.date) bits.push(esc(shortDate(pr.date)));
      last = `<div class="h-last">
        <span class="lbl">Last run</span><span class="prev-line">${bits.join(" · ")}</span>
        ${pr.comment ? `<span class="comment">“${esc(pr.comment)}”</span>` : ""}
      </div>`;
    }
    return `
<div class="hcard">
  <div class="h-top">
    <span class="h-num">${esc(r.number)}</span>
    <span class="h-name">${esc(r.name)}</span>
    ${odds}
    ${stake}
    ${resultBadge(r)}
    ${ret}
    ${pnl}
  </div>
  <div class="flag-row">${flags}</div>
  ${videoBox(r.video_review)}
  <div class="h-meta">${metaBits.join(" · ")}</div>
  ${last}
</div>`;
  }

  function renderRaces(day) {
    const races = [];
    for (const race of day.races || []) {
      const flagged = (race.flagged || []).filter((r) => r.hard_luck);
      if (!flagged.length) continue;
      races.push({ ...race, flagged });
    }
    if (!races.length) {
      return `<div class="empty"><h2>No hard-luck runners</h2><p>Nothing video-confirmed for ${esc(shortDate(day.date))}.</p></div>`;
    }
    return races.map((race) => {
      const meta = [race.class != null ? `Cl${race.class}` : "", race.distance].filter(Boolean).join(" · ");
      return `
<section class="race">
  <div class="race-head">
    <span class="race-time">${esc(race.time)}</span>
    <span class="race-meet">${esc(race.meeting)}</span>
    <span class="race-meta">${esc(meta)}</span>
  </div>
  ${race.title ? `<div class="race-title">${esc(race.title)}</div>` : ""}
  ${race.flagged.map(renderRunnerCard).join("")}
</section>`;
    }).join("");
  }

  function renderBank(day) {
    const b = day && day.bank;
    if (!b) return "";
    const pl = Number(b.pl) || 0;
    const cls = pl > 0 ? "up" : pl < 0 ? "dn" : "";
    const overall = Number(day._overall_profit);
    const overallCls = overall > 0 ? "up" : overall < 0 ? "dn" : "";
    const chip = (txt) => `<span class="bank-chip">${txt}</span>`;
    const record = `${b.wins || 0}W · ${b.places || 0}P · ${b.losses || 0}L`;
    return `
<section class="bankcard" aria-label="Rolling bank">
  <div class="bank-head">
    <div>
      <div class="bank-label">${b.custom ? "My bank" : (b.rolled ? "Rolled my bank" : "Bank")} · 1% of opening bank per horse · Bet365 Position Payout</div>
      <div class="bank-amount"><span>${money(b.open)}</span><i>→</i><b>${money(b.now)}</b></div>
    </div>
    <span class="bank-pl ${cls}">${pl >= 0 ? "+" : ""}${money(pl)} ${state.date === todayISO() ? "today" : "day"}</span>
  </div>
  <div class="bank-set">
    <label for="bankInput">Bank for this day £</label>
    <input id="bankInput" type="number" inputmode="decimal" step="0.01" min="0.01" value="${Number(b.open).toFixed(2)}" aria-label="My bank for this day">
    <button type="button" id="bankApply" class="bank-btn">Set</button>
    ${day._hasOverride ? `<button type="button" id="bankReset" class="bank-btn ghost">App bank</button>` : ""}
  </div>
  <div class="bank-note">${b.custom
    ? "My bank saved on this device for this date — 1% per horse, stakes and PP returns recalculated; it rolls into the next day."
    : (b.rolled
      ? "Rolled forward from your previous custom bank — enter a new bank to reset this day."
      : "Using the app bank — enter your own bank to set this day on this device (1% per horse recalculated).")}</div>
  <div class="bank-chips">
    ${chip(`1% = <b>${money(b.stake ?? (b.open / 100))}</b> a horse`)}
    ${chip(`single stake · 2nd 40% · 3rd 20%`)}
    ${chip(`staked ${money(b.staked || 0)}`)}
    ${chip(`<b>${record}</b>`)}
    ${b.pending ? chip(`${b.pending} pending`) : ""}
    ${Number.isFinite(overall) ? chip(`overall P/L <b class="${overallCls}">${overall > 0 ? "+" : overall < 0 ? "−" : ""}${money(Math.abs(overall))}</b>`) : ""}
    ${chip(`since ${esc(b.start || "")} · started ${money(b.start_amt || 0)}`)}
  </div>
</section>`;
  }

  function renderContent(day) {
    if (!day) return "";
    return renderRaces(day);
  }

  function renderDateTabs() {
    const dates = datesDesc();
    els.dateTabs.innerHTML = dates.map((d) => {
      const label = d === todayISO() ? "Today" : tabDate(d);
      return `<button type="button" class="day-tab ${d === state.date ? "on" : ""}" data-date="${esc(d)}">${esc(label)}</button>`;
    }).join("");
  }

  function renderEmptyDate(date) {
    const dates = datesAsc();
    const earliest = dates[0] || "";
    els.app.innerHTML = `
<div class="summary"><div class="day-title">${esc(longDate(date))}</div></div>
<div class="empty"><h2>No data for ${esc(shortDate(date))}</h2>
<p>${earliest ? `Reports are available from ${esc(shortDate(earliest))}.` : "No reports yet."}</p></div>`;
  }

  function updateNav() {
    const dates = datesAsc();
    const idx = dates.indexOf(state.date);
    els.dateInput.value = state.date || "";
    if (dates.length) {
      els.dateInput.min = dates[0];
      els.dateInput.max = dates[dates.length - 1];
    }
    els.prevDate.disabled = idx <= 0;
    els.nextDate.disabled = idx < 0 || idx >= dates.length - 1;
  }

  function render() {
    updateNav();
    renderDateTabs();
    const day = state.viewDay || state.day;
    if (!day) {
      renderEmptyDate(state.date || todayISO());
      return;
    }
    const c = day.counts || {};
    els.app.innerHTML = `
<section class="summary">
  <div class="day-title">${esc(longDate(day.date))}</div>
  <div class="chips">
    <span class="chip amber"><b>${esc(c.hard_luck || c.flagged || 0)}</b> hard luck</span>
    <span class="chip"><b>${esc(c.races || 0)}</b> race${c.races === 1 ? "" : "s"}</span>
    <span class="chip"><b>${esc(c.video_reviewed || 0)}</b> video reviewed</span>
  </div>
</section>
${renderBank(day)}
${renderContent(day)}`;
  }

  async function selectDate(date) {
    state.date = date;
    state.day = null;
    state.viewDay = null;
    updateNav();
    renderDateTabs();
    const dates = datesAsc();
    if (!dates.includes(date)) {
      renderEmptyDate(date);
      return;
    }
    els.app.innerHTML = `<div class="loading"><div class="spinner"></div><p>Loading ${esc(shortDate(date))}…</p></div>`;
    try {
      state.day = await fetchJSON(`data/${date}.json`);
      state.viewDay = await buildLedgerView(state.day);
    } catch (err) {
      els.app.innerHTML = `<div class="empty"><h2>Could not load</h2><p>No data for ${esc(shortDate(date))} yet.</p></div>`;
      return;
    }
    render();
  }

  async function init() {
    els.app.innerHTML = `<div class="loading"><div class="spinner"></div><p>Loading Hard Luck…</p></div>`;
    try {
      await loadIndex(true);
    } catch (err) {
      els.app.innerHTML = `<div class="empty"><h2>Could not load Hard Luck</h2><p>Check your connection and try again.</p></div>`;
      return;
    }
    state.date = defaultDate();
    await selectDate(state.date);
  }

  function bind() {
    els.prevDate.addEventListener("click", () => {
      const dates = datesAsc();
      const i = dates.indexOf(state.date);
      if (i > 0) selectDate(dates[i - 1]);
    });
    els.nextDate.addEventListener("click", () => {
      const dates = datesAsc();
      const i = dates.indexOf(state.date);
      if (i >= 0 && i < dates.length - 1) selectDate(dates[i + 1]);
    });
    els.dateInput.addEventListener("change", () => {
      if (els.dateInput.value) selectDate(els.dateInput.value);
    });
    els.dateTabs.addEventListener("click", (ev) => {
      const btn = ev.target.closest("[data-date]");
      if (btn) selectDate(btn.getAttribute("data-date"));
    });
    els.app.addEventListener("click", async (ev) => {
      const bankBtn = ev.target.closest("#bankApply, #bankReset");
      if (bankBtn) {
        if (bankBtn.id === "bankReset") {
          const all = loadBankOverrides();
          delete all[state.date];
          saveBankOverrides(all);
          const y = window.scrollY;
          state.viewDay = await buildLedgerView(state.day);
          render();
          window.scrollTo(0, y);
          toast("Using app bank for " + state.date);
          return;
        }
        const inp = $("#bankInput");
        const val = parseFloat(inp ? inp.value : "");
        if (!Number.isFinite(val) || val <= 0) {
          toast("Enter a bank amount above £0");
          if (inp) inp.focus();
          return;
        }
        const raw = state.day;
        if (!raw) return;
        const all = loadBankOverrides();
        all[raw.date] = { date: raw.date, amount: round2(val) };
        saveBankOverrides(all);
        rawDayCache.set(raw.date, raw);
        const y = window.scrollY;
        state.viewDay = await buildLedgerView(raw);
        render();
        window.scrollTo(0, y);
        toast("Bank set to " + money(val));
        return;
      }
      const btn = ev.target.closest("[data-filter]");
      if (btn) {
        state.filter = btn.getAttribute("data-filter");
        render();
      }
    });
    els.app.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" && ev.target && ev.target.id === "bankInput") {
        ev.preventDefault();
        const b = $("#bankApply");
        if (b) b.click();
      }
    });
    els.refresh.addEventListener("click", async () => {
      els.refresh.disabled = true;
      els.refresh.textContent = "…";
      try {
        await loadIndex(true);
        await selectDate(state.date || defaultDate());
        toast("Up to date");
      } catch (err) {
        toast("Could not refresh");
      } finally {
        els.refresh.disabled = false;
        els.refresh.textContent = "⟳";
      }
    });
  }

  if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(() => {});
  bind();
  init();
})();
