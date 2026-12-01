//! ═══════════════════════════════════════════════════════════════════════════
//! /glance — A BÖNGÉSZŐ OLDALA
//! ═══════════════════════════════════════════════════════════════════════════
//! Ez a függvény NEM modulként fut: a `lib/glance.ts` a forrását
//! (`glanceClient.toString()`) egy soron belüli `<script>`-be teszi, a lap
//! legvégére. A böngésző az első kirajzolás ELŐTT, szinkron futtatja le — így
//! a csoportbontás-döntés már az első képkockán érvényes, és nincs villanás,
//! nincs elrendezés-ugrás.
//*
//! EZÉRT SEMMIT NEM HIVATKOZHAT KÍVÜLRŐL. Se importot (a típus kivétel, az a
//! fordításkor eltűnik), se modulszintű állandót: a szöveggé alakított
//! függvény magában áll. Minden, amit a szerver tud, a `#gd` JSON-ban jön.
//*
//! AMIT CSINÁL, ugyanaz, mint az `/orarend` telefonos nézete egyetlen napra:
//!   • a `localStorage` csoportbontás-döntéseiből kiválasztja a látható órákat
//!     (ugyanaz a kulcs és ugyanaz a szabály, mint a `resolveDay`-ben);
//!   • a látható órákból blokkot fűz (dupla óra, szünetsávval), sávokra osztja
//!     az egy időben futókat, és kirajzolja a kártyákat;
//!   • a „most" sávot, a piros időjelet és a lezajlott órák halványítását;
//!   • az összevonás gombját, a választót és a visszavonást.
//! ═══════════════════════════════════════════════════════════════════════════

import type { GlanceData } from "./glance";

export function glanceClient(): void {
  const doc = document;
  const dataEl = doc.getElementById("gd");
  const grid = doc.getElementById("grid");
  const col = doc.getElementById("col");
  const gut = doc.getElementById("gut");
  const rail = doc.getElementById("rail");
  const dlg = doc.getElementById("dlg") as HTMLDialogElement | null;
  if (!dataEl || !rail) return;
  const D = JSON.parse(dataEl.textContent || "{}") as GlanceData;

  const PREFS = "orarend:merge-prefs:v1";
  const SEP = "+";
  const GAP = 25;
  const FULL = 2;
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Budapest",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  const clock = () => {
    const p: Record<string, string> = {};
    for (const x of fmt.formatToParts(new Date())) p[x.type] = x.value;
    const sec = +p.hour * 3600 + +p.minute * 60 + +p.second;
    return {
      key: `${p.year}-${p.month}-${p.day}`,
      sec,
      min: Math.floor(sec / 60),
    };
  };
  const pad = (n: number) => (n < 10 ? "0" : "") + n;
  const lab = (m: number) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
  const range = (a: number, b: number) => `${lab(a)}–${lab(b)}`;
  const esc = (s: string) =>
    String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const split = (k: string) => (k ? k.split(SEP).filter(Boolean) : []);
  const icon = (paths: string, size: number) =>
    `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
  const MERGE =
    '<path d="m8 6 4-4 4 4"/><path d="M12 2v10.3a4 4 0 0 1-1.172 2.872L4 22"/><path d="m20 22-5-5"/>';
  const UNDO =
    '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11"/>';

  //! A NAP ELLENŐRZÉSE. Ha a CDN éjfél után még a tegnapi lapot adta, a mai
  //! dátummal egyszer újrakérjük — az egy másik gyorsítótár-kulcs. Ugyanarra
  //! a dátumra kétszer nem ugrunk, tehát nincs körbeirányítás.
  const first = clock();
  if (first.key !== D.date) {
    const u = new URL(location.href);
    if (u.searchParams.get("d") !== first.key) {
      u.searchParams.set("d", first.key);
      location.replace(u.href);
      return;
    }
  }

  //* ─── A DÖNTÉSEK: ugyanaz a tároló, mint az `/orarend`-é ──────────────────
  type Pref = { clusterKey: string; chosen: string };
  const readAll = (): Record<string, unknown> => {
    try {
      const raw = localStorage.getItem(PREFS);
      const o = raw ? JSON.parse(raw) : {};
      return o && typeof o === "object" ? o : {};
    } catch {
      return {};
    }
  };
  const load = (): Pref[] => {
    const list = readAll()[D.store];
    return Array.isArray(list)
      ? list.filter(
          (p) =>
            p &&
            typeof p.clusterKey === "string" &&
            typeof p.chosen === "string",
        )
      : [];
  };
  let prefs = load();
  const save = () => {
    try {
      const all = readAll();
      if (prefs.length) all[D.store] = prefs;
      else delete all[D.store];
      localStorage.setItem(PREFS, JSON.stringify(all));
    } catch {}
  };
  const idOf = (i: number) => D.ids[i].id;

  type Run = {
    i: number;
    s: number;
    e: number;
    rooms: string[];
    moved: boolean;
    count: number;
    breaks: [number, number][];
    hidden: number[];
  };
  type Ghost = { s: number; e: number; hidden: number[] };
  type Item = {
    s: number;
    e: number;
    lane: number;
    lanes: number;
    run?: Run;
    ghost?: Ghost;
  };

  //! ─── A FELOLDÁS — a `resolveDay` szabálya, betűre ─────────────────────────
  //! Egy átfedő csoportban az látszik, amit a diák ERRE a csoportra választott;
  //! ha nincs (érvényes) választás, akkor minden, amit egy korábbi döntése nem
  //! némított el. Ha semmi nem marad, a sáv „rejtett óra" helyőrzőt kap.
  const resolve = () => {
    const byKey = new Map(prefs.map((p) => [p.clusterKey, p.chosen]));
    const sup = new Set<string>();
    for (const p of prefs) {
      const kept = new Set(split(p.chosen));
      for (const id of split(p.clusterKey)) if (!kept.has(id)) sup.add(id);
    }
    const vis = D.cl.map((c) => {
      const ids = c.ids.map(idOf);
      const ch = split(byKey.get(c.key) || "");
      const shown =
        ch.length && ch.every((id) => ids.includes(id))
          ? ch
          : ids.filter((id) => !sup.has(id));
      return {
        shown: new Set(shown),
        chosen: ch.length > 0 && ch.every((id) => ids.includes(id)),
        hidden: c.ids.filter((i) => !shown.includes(idOf(i))),
      };
    });

    const hiddenBy = new Map<number, Set<number>>();
    const ghosts: Ghost[] = [];
    D.cl.forEach((c, ci) => {
      const r = vis[ci];
      if (r.shown.size === 0) {
        ghosts.push({ s: c.s, e: c.e, hidden: r.hidden });
        return;
      }
      if (!r.hidden.length) return;
      for (const i of c.ids) {
        if (!r.shown.has(idOf(i))) continue;
        const set = hiddenBy.get(i) || new Set<number>();
        for (const h of r.hidden) set.add(h);
        hiddenBy.set(i, set);
      }
    });

    //* A blokkok: azonosságonként, legfeljebb 25 perces szünettel fűzve.
    const byId = new Map<number, (typeof D.les)[number][]>();
    for (const l of D.les) {
      if (!vis[l[5]].shown.has(idOf(l[0]))) continue;
      const list = byId.get(l[0]) || [];
      list.push(l);
      byId.set(l[0], list);
    }
    const runs: Run[] = [];
    for (const [i, list] of byId) {
      list.sort((a, b) => a[1] - b[1]);
      let chain: (typeof D.les)[number][] = [];
      const flush = () => {
        if (!chain.length) return;
        const s = chain[0][1];
        const e = chain[chain.length - 1][2];
        const cover = D.periods.filter((p) => p[0] < e && p[1] > s);
        const spans = (
          cover.length
            ? cover.map((p) => [Math.max(p[0], s), Math.min(p[1], e)])
            : chain.map((l) => [l[1], l[2]])
        ).sort((a, b) => a[0] - b[0]);
        const breaks: [number, number][] = [];
        let cur = s;
        for (const sp of spans) {
          if (sp[0] > cur && sp[0] - cur >= 1) breaks.push([cur, sp[0]]);
          cur = Math.max(cur, sp[1]);
        }
        runs.push({
          i,
          s,
          e,
          rooms: [...new Set(chain.map((l) => l[3]).filter(Boolean))],
          moved: chain.some((l) => l[4] === 1),
          count: cover.length || chain.length,
          breaks,
          hidden: [...(hiddenBy.get(i) || [])],
        });
        chain = [];
      };
      for (const l of list) {
        const prev = chain[chain.length - 1];
        if (prev && l[1] - prev[2] > GAP) flush();
        if (prev && chain.length && l[1] < chain[chain.length - 1][2]) continue;
        chain.push(l);
      }
      flush();
    }
    runs.sort((a, b) => a.s - b.s || a.e - b.e);

    //* Nyitott ütközés: nincs rá választás, és egynél több ága látszik.
    const open = D.cf.filter((cf) =>
      D.cl.some(
        (c, ci) =>
          c.key === cf.key && !vis[ci].chosen && vis[ci].shown.size > 1,
      ),
    );
    return { runs, ghosts, open };
  };

  //! ─── A SÁVOK — a rács `layoutDay`-e ───────────────────────────────────────
  //! A bontott óra a SAJÁT felét kapja (A bal, B jobb), az összevont blokk a
  //! teljes szélességet; ahol ez nem dönthető el, egyszerű sávkiosztás.
  const sideOf = (it: Item): number | null => {
    if (it.run) return it.run.hidden.length ? FULL : D.ids[it.run.i].half;
    if (it.ghost) {
      const halves = it.ghost.hidden.map((i) => D.ids[i].half);
      return halves.length && halves.every((h) => h === halves[0])
        ? halves[0]
        : null;
    }
    return null;
  };
  const layout = (runs: Run[], ghosts: Ghost[]): Item[] => {
    const items: Item[] = [
      ...runs.map((r) => ({ s: r.s, e: r.e, lane: 0, lanes: 1, run: r })),
      ...ghosts.map((g) => ({ s: g.s, e: g.e, lane: 0, lanes: 1, ghost: g })),
    ].sort((a, b) => a.s - b.s || a.e - b.e);
    let cluster: Item[] = [];
    let end = -1;
    const flush = () => {
      if (!cluster.length) return;
      const sides = cluster.map(sideOf);
      let bySide = sides.every((x) => x !== null);
      for (let a = 0; bySide && a < cluster.length; a++) {
        for (let b = a + 1; b < cluster.length; b++) {
          const x = cluster[a];
          const y = cluster[b];
          if (!(x.s < y.e && y.s < x.e)) continue;
          if (sides[a] === sides[b] || sides[a] === FULL || sides[b] === FULL) {
            bySide = false;
            break;
          }
        }
      }
      if (bySide) {
        cluster.forEach((it, k) => {
          it.lane = sides[k] === FULL ? 0 : (sides[k] as number);
          it.lanes = sides[k] === FULL ? 1 : 2;
        });
      } else {
        const ends: number[] = [];
        for (const it of cluster) {
          let lane = ends.findIndex((x) => x <= it.s);
          if (lane === -1) {
            lane = ends.length;
            ends.push(it.e);
          } else ends[lane] = it.e;
          it.lane = lane;
        }
        for (const it of cluster) it.lanes = ends.length;
      }
      cluster = [];
    };
    for (const it of items) {
      if (cluster.length && it.s >= end) flush();
      cluster.push(it);
      end = Math.max(end, it.e);
    }
    flush();
    return items;
  };

  //* ─── A LÉPTÉK: a nap kiférjen a képernyőre, de 1,05 px/perc alá ne menjen
  let ppm = 1.5;
  const fit = () => {
    if (!grid) return;
    const top = grid.getBoundingClientRect().top + window.scrollY;
    const probe = doc.getElementById("svh");
    const vh = probe?.clientHeight || window.innerHeight;
    const span = D.end - D.start;
    ppm = span > 0 ? Math.max(Math.max(vh - top, 220) / span, 1.05) : 1.5;
    grid.style.setProperty("--ppm", `${ppm}px`);
  };

  //* ─── A „MOST" — a `nowState` szabálya ────────────────────────────────────
  const stateOf = (runs: Run[], n: number) => {
    if (!runs.length) return { phase: "empty" as const };
    const running = runs
      .filter((r) => r.s <= n && n < r.e)
      .sort((a, b) => b.e - a.e)[0];
    if (running) {
      return {
        phase: "lesson" as const,
        item: running,
        from: running.s,
        to: running.e,
      };
    }
    const next = runs.find((r) => r.s > n);
    if (next) {
      const ended = runs.filter((r) => r.e <= n);
      if (ended.length) {
        return {
          phase: "break" as const,
          item: next,
          from: Math.max(...ended.map((r) => r.e)),
          to: next.s,
        };
      }
      return {
        phase: "before" as const,
        item: next,
        from: next.s - 60,
        to: next.s,
      };
    }
    return { phase: "done" as const };
  };
  const countdown = (sec: number) => {
    const s = Math.max(0, Math.ceil(sec));
    if (s >= 3600) {
      return {
        v: `${Math.floor(s / 3600)} ó ${Math.floor((s % 3600) / 60)} p`,
        u: "",
      };
    }
    if (s >= 600) return { v: String(Math.ceil(s / 60)), u: "perc" };
    return { v: `${Math.floor(s / 60)}:${pad(s % 60)}`, u: "" };
  };

  let model = resolve();

  //! A SÁV CSAK AKKOR ÉPÜL ÚJRA, HA MÁS LETT A TARTALMA. Másodpercenként csak
  //! a számláló és a haladás-csík változik; ha az egészet újraírnánk, a piros
  //! pötty lüktetése minden másodpercben elölről indulna.
  let railKey = "";
  const renderRail = () => {
    const c = clock();
    const st = stateOf(model.runs, c.min);
    if (st.phase === "empty" || st.phase === "done") {
      const key = st.phase;
      if (key === railKey) return;
      railKey = key;
      const text =
        st.phase === "done"
          ? "Ma nincs több órád."
          : D.teaching === false || D.noDay
            ? "Ma nincs tanítás."
            : "Mára nincs órád.";
      rail.innerHTML = `${st.phase === "done" ? '<span class="bdg">Mára vége</span>' : ""}<p class="rq">${esc(text)}</p>`;
      return;
    }
    const meta = D.ids[st.item.i];
    const left = countdown(st.to * 60 - c.sec);
    const cv = `${left.v}${left.u ? `<span>${left.u}</span>` : ""}`;
    const frac = Math.min(
      1,
      Math.max(0, (c.sec / 60 - st.from) / Math.max(1, st.to - st.from)),
    );
    const key = `${st.phase}|${st.item.i}|${st.item.s}|${st.item.e}|${st.item.rooms.join()}`;
    if (key === railKey) {
      const v = rail.querySelector(".cv");
      const bar = rail.querySelector(".drain") as HTMLElement | null;
      if (v) v.innerHTML = cv;
      if (bar) bar.style.transform = `scaleX(${frac})`;
      return;
    }
    railKey = key;
    const live = st.phase !== "before";
    const badge =
      st.phase === "lesson" ? "Most" : st.phase === "break" ? "Szünet" : "Ma";
    const info = [st.item.rooms.join(" · "), meta.ts || meta.t].filter(Boolean);
    rail.innerHTML =
      `<span class="bdg${live ? " live" : ""}">${live ? '<span class="ping"><i></i><b></b></span>' : ""}${badge}</span>` +
      `<p class="rp"><span class="rt"><span class="dot a" style="${meta.a}"></span><span>${esc(meta.full)}</span></span>` +
      `<span class="rm"><time>${range(st.item.s, st.item.e)}</time>${info.length ? ` · ${esc(info.join(" · "))}` : ""}</span></p>` +
      `<div class="cd"><div class="cv">${cv}</div><div class="cl">${st.phase === "lesson" ? "van hátra" : "múlva kezdődik"}</div></div>` +
      `<i class="drain a" style="${meta.a};transform:scaleX(${frac})"></i>`;
  };

  let lastMin = -1;
  const render = () => {
    renderRail();
    if (!grid || !col || !gut) return;
    const c = clock();
    lastMin = c.min;
    const n = c.min;
    const items = layout(model.runs, model.ghosts);
    let html = "";
    for (const it of items) {
      const pos = `--s:${it.s};--d:${it.e - it.s};--l:${it.lane};--n:${it.lanes}`;
      if (it.ghost) {
        const g = it.ghost;
        const one = g.hidden.length === 1;
        const tiny = (g.e - g.s) * ppm - 3 < 30;
        html += `<button type="button" class="ghost" style="${pos}" data-ghost="${g.hidden.join(",")}" data-s="${g.s}" data-e="${g.e}">${icon(MERGE, 12)}${tiny ? "" : `<span>${one ? "rejtett óra" : `${g.hidden.length} rejtett óra`}</span>`}</button>`;
        continue;
      }
      const r = it.run as Run;
      const m = D.ids[r.i];
      const h = Math.max((r.e - r.s) * ppm - 3, 18);
      const dens = h >= 56 ? "full" : h >= 34 ? "time" : "tight";
      const past = r.e <= n;
      const on = r.s <= n && n < r.e;
      const chip = r.rooms.length
        ? `<span class="room${r.rooms.length > 1 ? " mv" : ""}">${esc(r.rooms.join("→"))}</span>`
        : "";
      const badge = r.hidden.length
        ? `<button type="button" class="mb" data-merged="${r.i}" aria-label="${r.hidden.length} elrejtett ütköző óra — mutasd">${icon(MERGE, 10)}${r.hidden.length + 1}</button>`
        : "";
      const brk = r.breaks
        .map(
          (b) =>
            `<i class="brk a" style="${m.a};top:${(b[0] - r.s) * ppm - 1.5}px;height:${Math.max((b[1] - b[0]) * ppm, 4)}px"></i>`,
        )
        .join("");
      const title = [
        m.full,
        m.g ? `${m.g} csoport` : "",
        range(r.s, r.e),
        r.count > 1 ? `${r.count} egymást követő óra` : "",
        m.t,
        r.rooms.join(" · "),
      ]
        .filter(Boolean)
        .join(" — ");
      html +=
        `<div class="card a${past ? " past" : ""}${on ? " on" : ""}" style="${pos};${m.a}" title="${esc(title)}">${brk}<div class="in">` +
        `<div class="r1"><span class="t">${esc(m.sub)}</span>${chip}${dens === "tight" ? `<time class="tt">${lab(r.s)}</time>` : ""}${badge}</div>` +
        (dens !== "tight"
          ? `<time class="tm">${range(r.s, r.e)}${r.count > 1 ? `<span>×${r.count}</span>` : ""}</time>`
          : "") +
        (dens === "full" && m.ts
          ? `<div class="cp">${esc(m.ts)}${r.moved ? " · <b>áthelyezve</b>" : ""}</div>`
          : "") +
        `</div></div>`;
    }
    for (const cf of model.open) {
      html += `<button type="button" class="merge" style="--s:${cf.s};--d:${cf.e - cf.s}" data-cf="${esc(cf.key)}" aria-label="${cf.ch.length} lehetőség ${range(cf.s, cf.e)} között — válaszd ki, melyik órára jársz">${icon(MERGE, 14)}</button>`;
    }
    const showNow = !D.noDay && n >= D.start && n <= D.end;
    if (showNow) {
      html += `<div class="nowl" style="--s:${n}"><span><i></i><b></b></span><em></em></div>`;
    }
    col.innerHTML = html;
    const tag = doc.getElementById("nowt");
    const ruler = doc.getElementById("ruler");
    if (tag) {
      tag.hidden = !showNow;
      tag.style.setProperty("--s", String(n));
      tag.textContent = lab(n);
    }
    if (ruler) {
      ruler.hidden = !showNow;
      ruler.style.setProperty("--s", String(n));
    }
  };

  //* ─── A VÁLASZTÓ ÉS A VISSZAVONÁS — natív `<dialog>`-ban ──────────────────
  const option = (i: number, s: number, e: number, room: string) => {
    const m = D.ids[i];
    return `<span class="opt"><span class="dot a" style="${m.a}"></span><span><span class="on1"><b>${esc(m.full)}</b>${m.g ? `<em>${esc(m.g)}</em>` : ""}</span><span class="on2">${range(s, e)}${room ? ` · <b>${esc(room)}</b>` : ""}${m.t ? ` · ${esc(m.t)}` : ""}</span></span></span>`;
  };
  const spanOf = (i: number, s: number, e: number) => {
    const ls = D.les.filter((l) => l[0] === i && l[1] < e && s < l[2]);
    if (!ls.length) return { s, e, room: "" };
    return {
      s: Math.min(...ls.map((l) => l[1])),
      e: Math.max(...ls.map((l) => l[2])),
      room: [...new Set(ls.map((l) => l[3]).filter(Boolean))].join(" · "),
    };
  };
  const optionFor = (i: number, s: number, e: number) => {
    const x = spanOf(i, s, e);
    return option(i, x.s, x.e, x.room);
  };
  const show = (html: string) => {
    if (!dlg) return;
    dlg.innerHTML = html;
    if (typeof dlg.showModal === "function") dlg.showModal();
    else dlg.setAttribute("open", "");
  };
  const close = () => {
    if (!dlg) return;
    if (typeof dlg.close === "function") dlg.close();
    else dlg.removeAttribute("open");
  };
  //* Visszavonás: minden döntés, ami ezek közül bármelyiket elrejti, megy.
  const undo = (ids: string[]) => {
    const want = new Set(ids);
    prefs = prefs.filter((p) => {
      const kept = new Set(split(p.chosen));
      return !split(p.clusterKey).some((id) => !kept.has(id) && want.has(id));
    });
  };
  const commit = () => {
    save();
    model = resolve();
    render();
  };
  let pending: (() => void)[] = [];

  doc.addEventListener("click", (ev) => {
    const target = ev.target as HTMLElement;
    if (dlg && target === dlg) {
      close();
      return;
    }
    const el = target.closest(
      "[data-cf],[data-merged],[data-ghost],[data-pick],[data-act]",
    ) as HTMLElement | null;
    if (!el) return;
    const ds = el.dataset;
    if (ds.cf !== undefined) {
      const cf = D.cf.find((x) => x.key === ds.cf);
      if (!cf) return;
      pending = cf.ch.map((choice) => () => {
        prefs = [
          { clusterKey: cf.key, chosen: choice.map(idOf).sort().join(SEP) },
          ...prefs.filter((p) => p.clusterKey !== cf.key),
        ];
      });
      show(
        `<p class="dh">Melyik órára jársz?</p><p class="ds">${esc(D.dayName)}, ${range(cf.s, cf.e)} — ${cf.ids.length} óra ütközik.</p><div class="dl">` +
          cf.ch
            .map(
              (choice, k) =>
                `<button type="button" class="choice" data-pick="${k}">${choice
                  .map((i) => optionFor(i, cf.s, cf.e))
                  .join('<span class="and"><i></i>és</span>')}</button>`,
            )
            .join("") +
          `</div><p class="ds">A választásod minden hétre érvényes marad, és bármikor visszavonhatod.</p>`,
      );
      return;
    }
    if (ds.merged !== undefined || ds.ghost !== undefined) {
      const ghost = ds.ghost !== undefined;
      let hidden: number[];
      let s: number;
      let e: number;
      if (ghost) {
        hidden = (ds.ghost || "").split(",").map(Number);
        s = Number(ds.s);
        e = Number(ds.e);
      } else {
        const run = model.runs.find((r) => r.i === Number(ds.merged));
        if (!run) return;
        hidden = run.hidden;
        s = run.s;
        e = run.e;
      }
      const one = hidden.length === 1;
      pending = [() => undo(hidden.map(idOf))];
      show(
        `<p class="dh">${ghost ? (one ? "Elrejtett óra" : "Rejtett sáv") : "Összevont sáv"}</p><p class="ds">${
          ghost
            ? `${range(s, e)} — ${one ? "ezt az órát elrejtetted, mert nem a te csoportodé." : "erre a sávra egyik órára sem jársz a korábbi döntéseid szerint."}`
            : one
              ? "Ez az óra van elrejtve, mert a másikra jársz:"
              : "Ezek az órák vannak elrejtve, mert egy másikra jársz:"
        }</p><div class="dl">${hidden.map((i) => `<div class="hid">${optionFor(i, s, e)}</div>`).join("")}</div>` +
          `<button type="button" class="undo" data-pick="0">${icon(UNDO, 14)}${ghost ? (one ? "Óra visszahozása" : "Órák visszahozása") : "Összevonás visszavonása"}</button>`,
      );
      return;
    }
    if (ds.pick !== undefined) {
      const act = pending[Number(ds.pick)];
      pending = [];
      close();
      if (act) {
        act();
        commit();
      }
    }
  });

  fit();
  render();

  //* Másodpercenként csak a sáv számlálója frissül; percváltáskor a rács is.
  setInterval(() => {
    const c = clock();
    if (c.key !== D.date) {
      location.reload();
      return;
    }
    if (c.min !== lastMin) render();
    else renderRail();
  }, 1000);
  //* Másik fülön vagy másik eszközről hozott döntés: azonnal itt is.
  window.addEventListener("storage", (ev) => {
    if (ev.key !== PREFS) return;
    prefs = load();
    model = resolve();
    render();
  });
  window.addEventListener("resize", () => {
    fit();
    render();
  });
}
