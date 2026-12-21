// Minimal stand-in for the dashboard runtime: loads the two data files,
// computes the derived tables and redraws every marked element.
(function () {
  const src = {}, calcs = {}, memo = {}, draws = [];
  const files = { premier_tour: 'data/premier_tour.json', second_tour: 'data/second_tour.json' };
  let failedLoad = false;
  function data(id) {
    if (id in files) {
      if (src[id]) return { status: 'ok', data: src[id] };
      return { status: failedLoad ? 'error' : 'loading', data: [] };
    }
    const c = calcs[id];
    if (!c) return { status: 'missing', data: [] };
    if (memo[id]) return memo[id];
    const ins = c.inputs.map(data);
    const bad = ins.find((d) => d.status !== 'ok');
    if (bad) return { status: bad.status, data: [] };
    const out = { status: 'ok', data: c.fn(...ins.map((d) => d.data)) };
    memo[id] = out;
    return out;
  }
  function run(name) {
    for (const [n, fn] of draws) {
      if (name && n !== name) continue;
      document.querySelectorAll('[data-draw="' + n + '"]').forEach((el) => {
        try { fn(el); } catch (e) { console.error(n, e); }
      });
    }
  }
  window.dash = {
    data,
    calc(id, spec) { calcs[id] = spec; },
    draw(name, fn) { if (fn) draws.push([name, fn]); else run(name); },
    onData() {}
  };
  Promise.all(Object.entries(files).map(([id, url]) =>
    fetch(url, { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error(url); return r.json(); }).then((j) => { src[id] = j.rows; })
  )).catch((e) => { console.error(e); failedLoad = true; }).then(() => run());
  let w = window.innerWidth;
  window.addEventListener('resize', () => { if (window.innerWidth !== w) { w = window.innerWidth; run(); } });
  document.addEventListener('DOMContentLoaded', () => run());
})();

(function () {
  const FIX = ['Le Pen', 'Mélenchon', 'Lisnard', 'Glucksmann', 'Philippe', 'Retailleau', 'Attal', 'Zemmour'];
  const WINDOW_DAYS = 30, SIGMA_DAYS = 10, DUEL_DAYS = 60, DAY = 864e5;
  const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  const MOIS_LONG = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  window.PT = {
    FIX,
    // candidates who withdrew: left out of every average and duel
    RETIRES: new Set(['Tondelier']),
    state: { periode: 6, sel: new Set(FIX), tout: { 1: false, 2: false } },
    PARTI: { 'Arthaud': 'LO', 'Poutou': 'NPA', 'Mélenchon': 'LFI', 'Roussel': 'PCF', 'Tondelier': 'LE', 'Glucksmann': 'PP', 'Hollande': 'PS', 'Faure': 'PS', 'Royal': 'PS', 'Guedj': 'PS', 'Maurel': 'GRS', 'Ruffin': 'NFP', 'Attal': 'RE', 'Darmanin': 'RE', 'Le Maire': 'RE', 'Lecornu': 'RE', 'Philippe': 'HOR', 'Bayrou': 'MoDem', 'Villepin': 'DVD', 'Lisnard': 'DVD', 'Retailleau': 'LR', 'Wauquiez': 'LR', 'Bertrand': 'DVD', 'Dupont-Aignan': 'DLF', 'Le Pen': 'RN', 'Bardella': 'RN', 'Zemmour': 'REC', 'Knafo': 'REC', 'Riner': 'DIV', 'Polony': 'DIV', 'Asselineau': 'DIV', 'Lagarde': 'DIV', 'Bouamrane': 'DIV' },
    COULEURS: { LO: '#bb0000', NPA: '#bb0000', PCF: '#dd0000', LFI: '#cc2443', NFP: '#e4032e', PS: '#FF8080', GRS: '#ffc0c0', PP: '#ffc0c0', LE: '#00c000', MoDem: '#ff9900', RE: '#ffeb00', HOR: '#0001B8', LR: '#0066CC', DVD: '#adc1fd', DLF: '#0082C4', RN: '#0D378A', REC: '#404040', DIV: '#eeeeee' },
    color(c) { return PT.COULEURS[PT.PARTI[c]] || 'var(--cds-chart-muted)'; },
    DASHED: new Set(['Philippe', 'Villepin']),
    dash(c) { return PT.DASHED.has(c) ? '7 4' : null; },
    paintSwatch(sw, c) {
      if (PT.DASHED.has(c)) { sw.style.background = 'transparent'; sw.style.border = '2px dotted ' + PT.color(c); sw.style.boxSizing = 'border-box'; }
      else sw.style.background = PT.color(c);
    },
    edge(c) { const h = PT.COULEURS[PT.PARTI[c]]; if (!h) return 'none'; const k = d3.rgb(h); return (0.2126 * k.r + 0.7152 * k.g + 0.0722 * k.b) / 255 > 0.62 ? 'rgba(0,0,0,.45)' : 'none'; },
    pct(v) { return v == null || isNaN(v) ? '–' : (+v).toFixed(1).replace('.', ','); },
    signed(v) { return v == null || isNaN(v) ? '–' : (v > 0 ? '+' : v < 0 ? '−' : '±') + Math.abs(v).toFixed(1).replace('.', ','); },
    day(s) { const d = new Date(s + 'T00:00:00Z'); return d.getUTCDate() + ' ' + MOIS[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); },
    dayLong(s) { const d = new Date(s + 'T00:00:00Z'); const j = d.getUTCDate(); return (j === 1 ? '1er' : j) + ' ' + MOIS_LONG[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); },
    monthTick(d) { return MOIS[d.getUTCMonth()] + (d.getUTCMonth() === 0 ? ' ' + d.getUTCFullYear() : ''); }
  };

  const iso = (t) => new Date(t).toISOString().slice(0, 10);
  const ms = (s) => Date.parse(String(s) + 'T00:00:00Z');

  function averageAt(polls, t, days, sigma) {
    const win = polls.filter((p) => p.t <= t && p.t > t - days * DAY);
    if (!win.length) return null;
    const perInst = d3.rollup(win, (v) => v.length, (p) => p.inst);
    let sw = 0, sx = 0, sn = 0;
    for (const p of win) {
      const dt = (t - p.t) / DAY;
      const w = Math.sqrt(p.n) * Math.exp(-0.5 * (dt / sigma) ** 2) / perInst.get(p.inst);
      sw += w; sx += w * p.score; sn += p.n;
    }
    const avg = sx / sw, nbar = sn / win.length, pr = avg / 100;
    return { avg, moe: 196 * Math.sqrt(pr * (1 - pr) / nbar), k: win.length, last: d3.max(win, (p) => p.t) };
  }

  function pollsByCandidate(rows) {
    const g = d3.rollups(rows, (v) => ({ id: +v[0].sondage, inst: v[0].institut, t: ms(v[0].fin_terrain), n: +v[0].echantillon, score: d3.mean(v, (r) => +r.score) }), (r) => r.candidat, (r) => r.sondage);
    return new Map(g.map(([c, ps]) => [c, ps.map((x) => x[1])]));
  }

  dash.calc('moyenne1', {
    inputs: ['premier_tour'],
    fn: (premier_tour) => {
      if (!premier_tour.length) return [];
      const byCand = pollsByCandidate(premier_tour.filter((r) => !PT.RETIRES.has(r.candidat)));
      const times = premier_tour.map((r) => ms(r.fin_terrain));
      const t0 = d3.min(times), t1 = d3.max(times);
      const grid = [];
      for (let t = t1; t >= t0; t -= 7 * DAY) grid.unshift(t);
      const out = [];
      for (const [cand, polls] of byCand) {
        for (const t of grid) {
          const a = averageAt(polls, t, WINDOW_DAYS, SIGMA_DAYS);
          if (!a) continue;
          out.push({ date: iso(t), candidat: cand, moyenne: Math.round(a.avg * 10) / 10, bas: Math.round((a.avg - a.moe) * 10) / 10, haut: Math.round((a.avg + a.moe) * 10) / 10, sondages: a.k, dernier_test: iso(a.last) });
        }
      }
      return out;
    }
  });

  dash.calc('dernier1', {
    inputs: ['moyenne1'],
    fn: (moyenne1) => {
      if (!moyenne1.length) return [];
      const last = d3.max(moyenne1, (r) => r.date);
      const recent = (r) => Date.parse(last) - Date.parse(r.dernier_test) <= 14 * DAY;
      const before = iso(Date.parse(last) - 28 * DAY);
      const old = new Map(moyenne1.filter((r) => r.date === before).map((r) => [r.candidat, r.moyenne]));
      return moyenne1.filter((r) => r.date === last && r.moyenne >= 0.5 && r.sondages >= 3 && recent(r))
        .map((r) => ({ ...r, il_y_a_4_semaines: old.has(r.candidat) ? old.get(r.candidat) : null, ecart: old.has(r.candidat) ? Math.round((r.moyenne - old.get(r.candidat)) * 10) / 10 : null }))
        .sort((a, b) => b.moyenne - a.moyenne);
    }
  });

  dash.calc('mouvements', {
    inputs: ['dernier1'],
    fn: (dernier1) => {
      const v = dernier1.filter((r) => r.ecart != null);
      if (!v.length) return [];
      const up = v.reduce((a, b) => (b.ecart > a.ecart ? b : a));
      const down = v.reduce((a, b) => (b.ecart < a.ecart ? b : a));
      return [{ sens: 'hausse', candidat: up.candidat, ecart: up.ecart }, { sens: 'baisse', candidat: down.candidat, ecart: down.ecart }];
    }
  });

  dash.calc('duels', {
    inputs: ['second_tour'],
    fn: (second_tour) => {
      if (!second_tour.length) return [];
      const t1 = d3.max(second_tour, (r) => ms(r.fin_terrain));
      const avgA = (v) => {
        if (!v.length) return null;
        const perInst = d3.rollup(v, (x) => x.length, (r) => r.institut);
        let sw = 0, sa = 0;
        for (const r of v) { const w = Math.sqrt(+r.echantillon) / perInst.get(r.institut); sw += w; sa += w * +r.score_a; }
        return sa / sw;
      };
      const inWin = (r, end) => ms(r.fin_terrain) <= end && ms(r.fin_terrain) > end - DUEL_DAYS * DAY;
      const recent = second_tour.filter((r) => inWin(r, t1) && !PT.RETIRES.has(r.candidat_a) && !PT.RETIRES.has(r.candidat_b));
      return d3.rollups(recent, (v) => {
        const a = Math.round(avgA(v) * 10) / 10;
        const moe = 196 * Math.sqrt((a / 100) * (1 - a / 100) / d3.mean(v, (r) => +r.echantillon));
        const r1 = (x) => Math.round(x * 10) / 10;
        const prevA = avgA(second_tour.filter((r) => r.duel === v[0].duel && inWin(r, t1 - 28 * DAY)));
        return { duel: v[0].duel, candidat_a: v[0].candidat_a, candidat_b: v[0].candidat_b, score_a: a, score_b: r1(100 - a), bas_a: r1(a - moe), haut_a: r1(a + moe), bas_b: r1(100 - a - moe), haut_b: r1(100 - a + moe), ecart_a: prevA == null ? null : Math.round((a - prevA) * 10) / 10, sondages: v.length, dernier: d3.max(v, (r) => r.fin_terrain) };
      }, (r) => r.duel).map((x) => x[1]).sort((x, y) => y.sondages - x.sondages || Math.abs(y.score_a - 50) - Math.abs(x.score_a - 50));
    }
  });

  dash.calc('derniers', {
    inputs: ['premier_tour'],
    fn: (premier_tour) => {
      const polls = d3.groups(premier_tour, (r) => r.sondage).map(([id, v]) => {
        const row = { sondage: String(id), institut: v[0].institut, fin_terrain: v[0].fin_terrain, echantillon: +v[0].echantillon, hypotheses: new Set(v.map((r) => r.hypothese)).size };
        for (const c of FIX) { const s = v.filter((r) => r.candidat === c); row[c] = s.length ? Math.round(d3.mean(s, (r) => +r.score) * 10) / 10 : null; }
        return row;
      });
      return polls.sort((a, b) => d3.descending(a.fin_terrain, b.fin_terrain) || +b.sondage - +a.sondage);
    }
  });

  dash.calc('detail1', {
    inputs: ['premier_tour'],
    fn: (premier_tour) => d3.rollups(premier_tour, (v) => ({ sondage: String(v[0].sondage), candidat: v[0].candidat, moyenne: Math.round(d3.mean(v, (r) => +r.score) * 10) / 10 }), (r) => r.sondage, (r) => r.candidat)
      .flatMap(([, cs]) => cs.map((x) => x[1]))
  });

  dash.calc('liste2', {
    inputs: ['second_tour'],
    fn: (second_tour) => second_tour
      .map((r) => ({ cle: r.institut + '|' + r.fin_terrain + '|' + r.duel, institut: r.institut, fin_terrain: r.fin_terrain, echantillon: +r.echantillon, duel: r.duel, candidat_a: r.candidat_a, score_a: +r.score_a, candidat_b: r.candidat_b, score_b: +r.score_b }))
      .sort((a, b) => d3.descending(a.fin_terrain, b.fin_terrain) || d3.ascending(a.institut, b.institut) || d3.ascending(a.duel, b.duel))
  });

  document.querySelectorAll('.pt-more').forEach((box) => {
    const k = box.dataset.liste;
    box.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
      PT.state.tout[k] = b.dataset.voir === 'tout';
      box.querySelectorAll('button').forEach((x) => { x.hidden = (x.dataset.voir === 'tout') === PT.state.tout[k]; });
      dash.draw(k === '1' ? 'table' : 'table2');
    }));
  });

  document.querySelectorAll('#pt-periode').forEach((sel) => {
    sel.addEventListener('change', () => { PT.state.periode = +sel.value; dash.draw('evo'); });
  });
})();

(function () {
  const word = (name, field, i, fmt, src = 'dernier1') => dash.draw(name, (el) => {
    const d = dash.data(src);
    if (d.status !== 'loading') el.classList.remove('dash-skeleton');
    el.textContent = d.status === 'ok' && d.data[i] ? fmt(d.data[i][field]) : '—';
  });
  word('n1', 'candidat', 0, String); word('n2', 'candidat', 1, String); word('n3', 'candidat', 2, String);
  word('s1', 'moyenne', 0, PT.pct); word('s2', 'moyenne', 1, PT.pct); word('s3', 'moyenne', 2, PT.pct);
  [1, 2, 3].forEach((k) => { word('l' + k, 'bas', k - 1, PT.pct); word('h' + k, 'haut', k - 1, PT.pct); });
  word('mh', 'candidat', 0, String, 'mouvements'); word('eh', 'ecart', 0, PT.signed, 'mouvements');
  word('mb', 'candidat', 1, String, 'mouvements'); word('eb', 'ecart', 1, PT.signed, 'mouvements');
  dash.draw('asof', (el) => {
    const d = dash.data('premier_tour');
    if (d.status !== 'loading') el.classList.remove('dash-skeleton');
    el.textContent = d.status === 'ok' && d.data.length ? PT.dayLong(d3.max(d.data, (r) => r.fin_terrain)) : '—';
  });

  dash.draw('lastpoll', (el) => {
    const a = dash.data('premier_tour'), b = dash.data('second_tour');
    if (a.status !== 'loading' && b.status !== 'loading') el.classList.remove('dash-skeleton');
    const rows = [...(a.status === 'ok' ? a.data : []), ...(b.status === 'ok' ? b.data : [])].filter((r) => r.fin_terrain);
    if (!rows.length) { el.textContent = '—'; return; }
    const last = rows.reduce((x, y) => (y.fin_terrain > x.fin_terrain ? y : x));
    el.textContent = last.institut + ', ' + PT.dayLong(last.fin_terrain);
  });

  function failed(el, d, what) {
    el.classList.remove('dash-skeleton');
    const p = document.createElement('p'); p.className = 'pt-err';
    p.textContent = d.status === 'error' ? 'Impossible de charger ' + what + '.' : '—';
    el.replaceChildren(p);
  }

  dash.draw('tiles', (el) => {
    const d = dash.data('dernier1'), h = dash.data('moyenne1');
    if (d.status !== 'ok') { if (d.status !== 'loading') failed(el, d, 'les scores'); return; }
    el.classList.remove('dash-skeleton');
    const top = d.data.slice(0, 6);
    const mk = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
    const tiles = top.map((r, i) => {
      const t = mk('div', 'pt-tile');
      t.style.borderTop = (PT.DASHED.has(r.candidat) ? '3px dashed ' : '3px solid ') + PT.color(r.candidat);
      const name = mk('div', 'pt-tile-name');
      name.append(mk('span', 'pt-tile-rank', (i + 1) + '.'), mk('span', null, r.candidat));
      const num = mk('div', 'pt-tile-num');
      num.append(mk('span', null, PT.pct(r.moyenne)), ' %');
      const range = mk('div', 'pt-duel-foot', 'entre ' + PT.pct(r.bas) + ' et ' + PT.pct(r.haut) + ' %');
      const delta = mk('div', 'pt-tile-delta');
      if (r.ecart == null) delta.append(mk('small', null, 'Nouveau sur 4 semaines'));
      else {
        const arrow = r.ecart > 0.2 ? '▲ ' : r.ecart < -0.2 ? '▼ ' : '► ';
        delta.append(arrow, mk('span', null, PT.signed(r.ecart)), ' pt ', mk('small', null, 'en 4 semaines'));
      }
      t.append(name, num, range, delta);
      return t;
    });
    el.replaceChildren(...tiles);
    if (h.status !== 'ok') return;
    const last = d3.max(h.data, (r) => r.date), from = new Date(Date.parse(last) - 91 * 864e5).toISOString().slice(0, 10);
    tiles.forEach((t, i) => {
      const c = top[i].candidat;
      const pts = h.data.filter((r) => r.candidat === c && r.date >= from).sort((a, b) => d3.ascending(a.date, b.date));
      if (pts.length < 2) return;
      const W = t.clientWidth - 24 || 120, H = 36;
      const x = d3.scaleUtc().domain([new Date(from), new Date(last)]).range([0, W]);
      const y = d3.scaleLinear().domain(d3.extent(pts, (r) => r.moyenne)).nice().range([H - 3, 3]);
      const svg = d3.create('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('preserveAspectRatio', 'none').attr('role', 'img').attr('aria-label', `Tendance de ${c} sur 3 mois`);
      if (PT.edge(c) !== 'none') svg.append('path').attr('d', d3.line().x((r) => x(new Date(r.date))).y((r) => y(r.moyenne))(pts)).style('fill', 'none').style('stroke', PT.edge(c)).style('stroke-width', 4).attr('vector-effect', 'non-scaling-stroke');
      svg.append('path').attr('d', d3.line().x((r) => x(new Date(r.date))).y((r) => y(r.moyenne))(pts))
        .style('fill', 'none').style('stroke', PT.color(c)).style('stroke-width', 2).style('stroke-linejoin', 'round').style('stroke-dasharray', PT.dash(c)).attr('vector-effect', 'non-scaling-stroke');
      const e = pts[pts.length - 1];
      svg.append('circle').attr('cx', x(new Date(e.date))).attr('cy', y(e.moyenne)).attr('r', 3).style('fill', PT.color(c));
      t.append(svg.node());
    });
  });

  dash.draw('bars', (el) => {
    const d = dash.data('dernier1');
    if (d.status !== 'ok') { if (d.status !== 'loading') failed(el, d, 'les moyennes'); return; }
    el.classList.remove('dash-skeleton');
    const rows = d.data, W = el.clientWidth || 400, rowH = 38;
    const svg = d3.create('svg').attr('role', 'img').attr('aria-label', 'Moyenne actuelle des intentions de vote au premier tour, par candidat');
    el.replaceChildren(svg.node());
    const names = svg.append('g').selectAll('text').data(rows).join('text').attr('class', 'pt-name').text((r) => r.candidat);
    const left = (d3.max(names.nodes(), (n) => n.getComputedTextLength()) || 80) + 10;
    const right = 112, H = rows.length * rowH + 22;
    svg.attr('viewBox', `0 0 ${W} ${H}`).attr('height', H);
    const x = d3.scaleLinear().domain([0, Math.max(40, d3.max(rows, (r) => r.haut))]).range([left, W - right]);
    const y = (i) => i * rowH + 4;
    svg.insert('g', ':first-child').attr('class', 'pt-gridline').attr('transform', `translate(0,${H - 18})`)
      .call(d3.axisBottom(x).ticks(Math.max(2, Math.floor((W - left - right) / 70))).tickSize(-(H - 18)).tickFormat((v) => v + ' %'))
      .call((g) => g.selectAll('text').attr('class', '').style('fill', 'var(--cds-text-secondary)'));
    names.attr('x', left - 8).attr('y', (r, i) => y(i) + 13).attr('text-anchor', 'end');
    const g = svg.append('g').selectAll('g').data(rows).join('g').attr('transform', (r, i) => `translate(0,${y(i)})`);
    g.append('rect').attr('x', left).attr('y', 3).attr('height', 14).attr('rx', 3).attr('width', (r) => Math.max(1, x(r.moyenne) - left)).style('fill', (r) => PT.color(r.candidat)).style('stroke', (r) => PT.edge(r.candidat));
    g.append('line').attr('x1', (r) => x(Math.max(0, r.bas))).attr('x2', (r) => x(r.haut)).attr('y1', 10).attr('y2', 10).style('stroke', 'var(--color-fg)').style('stroke-width', 1.5).style('opacity', .55);
    g.append('text').attr('class', 'pt-val').attr('x', (r) => x(r.haut) + 6).attr('y', 14).text((r) => PT.pct(r.moyenne) + ' %');
    g.append('text').attr('class', 'pt-delta').attr('x', left).attr('y', 29).text((r) => 'entre ' + PT.pct(r.bas) + ' et ' + PT.pct(r.haut) + ' %');
    svg.append('text').attr('class', 'pt-delta').attr('x', W).attr('y', 0).attr('text-anchor', 'end').text('4 sem.');
    g.append('text').attr('class', 'pt-delta').attr('x', W).attr('y', 14).attr('text-anchor', 'end').text((r) => (r.ecart == null ? 'nouveau' : PT.signed(r.ecart) + ' pt'));
  });

  dash.draw('duels', (el) => {
    const d = dash.data('duels');
    if (d.status !== 'ok') { if (d.status !== 'loading') failed(el, d, 'les duels'); return; }
    el.classList.remove('dash-skeleton');
    const cards = d.data.map((r) => {
      const c = document.createElement('div'); c.className = 'pt-duel';
      const top = document.createElement('div'); top.className = 'pt-duel-top';
      const a = document.createElement('span'), b = document.createElement('span');
      const ab = document.createElement('b'); ab.textContent = r.candidat_a; a.append(ab, ' ' + PT.pct(r.score_a) + ' %');
      const bb = document.createElement('b'); bb.textContent = r.candidat_b; b.append(PT.pct(r.score_b) + ' % ', bb);
      top.append(a, b);
      const split = document.createElement('div'); split.className = 'pt-split pt-mid';
      split.setAttribute('role', 'img'); split.setAttribute('aria-label', `${r.candidat_a} ${PT.pct(r.score_a)} %, ${r.candidat_b} ${PT.pct(r.score_b)} %`);
      const sa = document.createElement('div'), sb = document.createElement('div');
      sa.style.width = r.score_a + '%'; sa.style.background = PT.color(r.candidat_a);
      sb.style.flex = '1'; sb.style.background = PT.color(r.candidat_b);
      split.append(sa, sb);
      const foot = document.createElement('div'); foot.className = 'pt-duel-foot';
      foot.textContent = `${r.sondages} sondage${r.sondages > 1 ? 's' : ''} · dernier le ${PT.day(r.dernier)}`;
      const delta = document.createElement('div'); delta.className = 'pt-duel-delta';
      delta.textContent = r.ecart_a == null ? 'Pas de point de comparaison il y a 4 semaines' : `${r.candidat_a} ${PT.signed(r.ecart_a)} pt en 4 semaines`;
      const range = document.createElement('div'); range.className = 'pt-duel-delta';
      range.textContent = `${r.candidat_a} : entre ${PT.pct(r.bas_a)} et ${PT.pct(r.haut_a)} % · ${r.candidat_b} : entre ${PT.pct(r.bas_b)} et ${PT.pct(r.haut_b)} %`;
      c.append(top, split, range, delta, foot);
      return c;
    });
    el.replaceChildren(...cards);
  });

  dash.draw('chips', (el) => {
    const d = dash.data('dernier1');
    if (d.status !== 'ok') { el.replaceChildren(); return; }
    const btns = d.data.map((r) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'pt-chip';
      b.setAttribute('aria-pressed', PT.state.sel.has(r.candidat) ? 'true' : 'false');
      const sw = document.createElement('span'); sw.className = 'pt-sw'; PT.paintSwatch(sw, r.candidat);
      b.append(sw, r.candidat);
      b.addEventListener('click', () => {
        const s = PT.state.sel; s.has(r.candidat) ? s.delete(r.candidat) : s.add(r.candidat);
        b.setAttribute('aria-pressed', s.has(r.candidat) ? 'true' : 'false');
        dash.draw('evo');
      });
      return b;
    });
    el.replaceChildren(...btns);
  });

  dash.draw('evo', (el) => {
    const d = dash.data('moyenne1');
    if (d.status !== 'ok') { if (d.status !== 'loading') failed(el, d, "l'évolution"); return; }
    el.classList.remove('dash-skeleton');
    const pd = (s) => new Date(s + 'T00:00:00Z');
    const tMax = d3.max(d.data, (r) => pd(r.date));
    const months = PT.state.periode;
    const tMin = months ? d3.utcMonth.offset(tMax, -months) : d3.min(d.data, (r) => pd(r.date));
    const rows = d.data.filter((r) => PT.state.sel.has(r.candidat) && pd(r.date) >= tMin);
    const raw = dash.data('premier_tour');
    const dots = raw.status === 'ok' ? d3.rollups(raw.data.filter((r) => PT.state.sel.has(r.candidat) && pd(r.fin_terrain) >= tMin), (v) => ({ c: v[0].candidat, date: v[0].fin_terrain, s: d3.mean(v, (r) => +r.score) }), (r) => r.sondage + '|' + r.candidat).map((x) => x[1]) : [];
    const W = el.clientWidth || 600, H = 420, m = { t: 10, r: 84, b: 26, l: 36 };
    const svg = d3.create('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H).attr('role', 'img').attr('aria-label', 'Évolution de la moyenne des intentions de vote au premier tour, par candidat');
    const tip = document.createElement('div'); tip.className = 'pt-tip'; tip.hidden = true;
    el.replaceChildren(svg.node(), tip);
    if (!rows.length) { svg.append('text').attr('x', W / 2).attr('y', H / 2).attr('text-anchor', 'middle').text('Aucun candidat sélectionné'); return; }
    const x = d3.scaleUtc().domain([tMin, tMax]).range([m.l, W - m.r]);
    const y = d3.scaleLinear().domain([0, Math.max(10, d3.max(rows, (r) => r.haut), d3.max(dots, (p) => p.s) || 0)]).nice().range([H - m.b, m.t]);
    svg.append('g').attr('class', 'pt-gridline').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickSize(-(W - m.l - m.r)).tickFormat((v) => v + ' %'));
    svg.append('g').attr('class', 'pt-axis').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(Math.max(2, Math.floor((W - m.l - m.r) / 80))).tickFormat(PT.monthTick));
    const series = d3.groups(rows, (r) => r.candidat).map(([c, v]) => ({ c, v: v.sort((a, b) => d3.ascending(a.date, b.date)) }));
    const segs = (v) => { const out = [[]]; v.forEach((r, i) => { if (i && pd(r.date) - pd(v[i - 1].date) > 21 * 864e5) out.push([]); out[out.length - 1].push(r); }); return out; };
    const area = d3.area().x((r) => x(pd(r.date))).y0((r) => y(Math.max(0, r.bas))).y1((r) => y(r.haut));
    const line = d3.line().x((r) => x(pd(r.date))).y((r) => y(r.moyenne));
    svg.append('g').selectAll('circle').data(dots).join('circle').attr('cx', (p) => x(pd(p.date))).attr('cy', (p) => y(p.s)).attr('r', 2.5)
      .style('fill', (p) => PT.color(p.c)).style('fill-opacity', .45).style('stroke', (p) => PT.edge(p.c)).style('stroke-width', .5);
    const g = svg.append('g');
    for (const s of series) {
      for (const sg of segs(s.v)) {
        if (PT.edge(s.c) !== 'none') g.append('path').attr('d', line(sg)).style('fill', 'none').style('stroke', PT.edge(s.c)).style('stroke-width', 4).style('stroke-linejoin', 'round');
        g.append('path').attr('d', area(sg)).style('fill', PT.color(s.c)).style('fill-opacity', .12);
        g.append('path').attr('d', line(sg)).style('fill', 'none').style('stroke', PT.color(s.c)).style('stroke-width', PT.dash(s.c) ? 2.5 : 2).style('stroke-linejoin', 'round').style('stroke-dasharray', PT.dash(s.c));
      }
    }
    const ends = series.map((s) => ({ c: s.c, r: s.v[s.v.length - 1] })).filter((e) => pd(e.r.date).getTime() === tMax.getTime()).sort((a, b) => b.r.moyenne - a.r.moyenne);
    let prev = -Infinity;
    ends.forEach((e) => { e.y = Math.max(y(e.r.moyenne), prev + 13); prev = e.y; });
    svg.append('g').selectAll('text').data(ends).join('text').attr('class', 'pt-name').attr('x', W - m.r + 6).attr('y', (e) => e.y + 4).text((e) => e.c + ' ' + PT.pct(e.r.moyenne));
    const dates = Array.from(new Set(rows.map((r) => r.date))).sort();
    const cross = svg.append('line').attr('y1', m.t).attr('y2', H - m.b).style('stroke', 'var(--cds-chart-reference)').style('display', 'none');
    const byDate = d3.group(rows, (r) => r.date);
    svg.append('rect').attr('x', m.l).attr('y', 0).attr('width', W - m.l - m.r).attr('height', H).style('fill', 'transparent')
      .on('pointermove', (ev) => {
        const [px] = d3.pointer(ev);
        const t = x.invert(px);
        const i = d3.bisectCenter(dates.map((s) => pd(s)), t);
        const ds = dates[Math.max(0, Math.min(dates.length - 1, i))];
        const xx = x(pd(ds));
        cross.attr('x1', xx).attr('x2', xx).style('display', null);
        const list = (byDate.get(ds) || []).slice().sort((a, b) => b.moyenne - a.moyenne);
        const head = document.createElement('div'); head.className = 'pt-tip-h'; head.textContent = 'Semaine du ' + PT.day(ds);
        tip.replaceChildren(head, ...list.map((r) => {
          const row = document.createElement('div'); row.className = 'pt-tip-row';
          const l = document.createElement('span'); const sw = document.createElement('span'); sw.className = 'pt-sw'; PT.paintSwatch(sw, r.candidat);
          l.append(sw, r.candidat);
          const v = document.createElement('span'); v.textContent = PT.pct(r.moyenne) + ' % (' + PT.pct(r.bas) + ' – ' + PT.pct(r.haut) + ')';
          row.append(l, v); return row;
        }));
        tip.hidden = false;
        const tw = tip.offsetWidth;
        tip.style.left = Math.max(0, Math.min(W - tw, xx + 12 + tw > W ? xx - tw - 12 : xx + 12)) + 'px';
        tip.style.top = '8px';
      })
      .on('pointerleave', () => { tip.hidden = true; cross.style('display', 'none'); });
  });

  dash.draw('table', (el) => {
    const d = dash.data('derniers');
    if (d.status !== 'ok') { el.replaceChildren(); return; }
    const list = PT.state.tout[1] ? d.data : d.data.slice(0, 15);
    el.replaceChildren(...list.map((r) => {
      const tr = document.createElement('tr');
      tr.className = 'pt-row-link'; tr.tabIndex = 0; tr.title = 'Voir le détail des hypothèses';
      tr.addEventListener('click', () => PT.openPoll(r.sondage));
      tr.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); PT.openPoll(r.sondage); } });
      const cells = [r.institut, PT.day(r.fin_terrain), r.echantillon.toLocaleString('fr-FR'), r.hypotheses, ...PT.FIX.map((c) => PT.pct(r[c]))];
      cells.forEach((v) => { const td = document.createElement('td'); td.textContent = v; tr.append(td); });
      return tr;
    }));
  });

  // Poll detail "page": every hypothesis of one first-round poll
  PT.openPoll = (id) => {
    PT.state.poll = String(id);
    document.querySelectorAll('#vue-principale').forEach((e) => { e.hidden = true; });
    document.querySelectorAll('#detail-sondage').forEach((e) => { e.hidden = false; e.scrollIntoView({ block: 'start' }); });
    dash.draw('detail');
    history.replaceState(null, '', '#sondage-' + id);
  };
  PT.closePoll = () => {
    document.querySelectorAll('#detail-sondage').forEach((e) => { e.hidden = true; });
    document.querySelectorAll('#vue-principale').forEach((e) => { e.hidden = false; });
    document.querySelectorAll('#derniers-sondages').forEach((e) => e.scrollIntoView({ block: 'start' }));
    history.replaceState(null, '', location.pathname);
  };
  document.querySelectorAll('#detail-sondage [data-retour]').forEach((b) => b.addEventListener('click', PT.closePoll));

  dash.draw('detail', (el) => {
    const d = dash.data('premier_tour'), m = dash.data('detail1');
    const v = d.status === 'ok' && PT.state.poll ? d.data.filter((r) => String(r.sondage) === PT.state.poll) : [];
    if (!v.length) { el.textContent = '—'; return; }
    const mk = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
    const id = PT.state.poll;
    const hyps = Array.from(new Set(v.map((r) => +r.hypothese))).sort((a, b) => a - b);
    const means = new Map((m.status === 'ok' ? m.data : []).filter((r) => r.sondage === id).map((r) => [r.candidat, r.moyenne]));
    const cands = d3.groups(v, (r) => r.candidat).map(([c, rs]) => ({ c, by: new Map(rs.map((r) => [+r.hypothese, r])), m: means.get(c) }))
      .sort((a, b) => (b.m ?? -1) - (a.m ?? -1));
    const h = mk('h2', null, v[0].institut + ', sondage terminé le ' + PT.dayLong(v[0].fin_terrain));
    const info = mk('p', 'pt-sub', 'Échantillon : ' + (+v[0].echantillon).toLocaleString('fr-FR') + ' personnes · ' + hyps.length + ' hypothèse' + (hyps.length > 1 ? 's' : '') + ' testée' + (hyps.length > 1 ? 's' : ''));
    const table = mk('table', 'pt-table pt-table-detail');
    const hr = mk('tr');
    // hovering, focusing or tapping a hypothesis shows who was tested in it
    const note = mk('p', 'pt-sub pt-hyp-note', 'Survolez ou touchez une hypothèse pour voir les candidats testés.');
    const who = (k) => v.filter((r) => +r.hypothese === k).sort((a, b) => b.score - a.score).map((r) => r.candidat);
    const hth = hyps.map((k) => {
      const names = who(k), txt = 'Hypothèse ' + k + ' (' + names.length + ' candidats) : ' + names.join(', ');
      const th = mk('th', 'pt-hyp', 'Hypothèse ' + k); th.title = txt; th.tabIndex = 0;
      const show = () => { note.textContent = txt; };
      th.addEventListener('mouseenter', show); th.addEventListener('focus', show); th.addEventListener('click', show);
      return th;
    });
    hr.append(mk('th', null, 'Candidat'), ...hth, mk('th', null, 'Moyenne'));
    const thead = mk('thead'); thead.append(hr);
    const tbody = mk('tbody');
    for (const x of cands) {
      const tr = mk('tr');
      const name = mk('td'); const sw = mk('span', 'pt-sw'); PT.paintSwatch(sw, x.c); name.append(sw, x.c);
      tr.append(name);
      for (const k of hyps) { const r = x.by.get(k); tr.append(mk('td', null, r ? PT.pct(r.score) : '–')); }
      tr.append(mk('td', null, PT.pct(x.m)));
      tbody.append(tr);
    }
    table.append(thead, tbody);
    const wrap = mk('div', 'pt-tablewrap'); wrap.append(table);
    el.replaceChildren(h, info, note, wrap);
  });

  // Second-round polls table
  dash.draw('table2', (el) => {
    const d = dash.data('liste2');
    if (d.status !== 'ok') { el.replaceChildren(); return; }
    const list = PT.state.tout[2] ? d.data : d.data.slice(0, 15);
    el.replaceChildren(...list.map((r) => {
      const tr = document.createElement('tr');
      const cells = [r.institut, PT.day(r.fin_terrain), r.echantillon.toLocaleString('fr-FR'), r.duel, r.candidat_a + ' ' + PT.pct(r.score_a) + ' %', r.candidat_b + ' ' + PT.pct(r.score_b) + ' %'];
      cells.forEach((v) => { const td = document.createElement('td'); td.textContent = v; tr.append(td); });
      return tr;
    }));
  });
})();
